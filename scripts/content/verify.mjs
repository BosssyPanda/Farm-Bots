#!/usr/bin/env node
// content:verify (M1 step 5a; AGENTS.md §5.3 rules R1 and R4; blueprint S4-Q5 and S4-Q6 as the step 5a brief
// amends them): runs every objective's programs through its hidden cases.
// - One JVM (the content tool, engine/tools; scripts/content/tool.mjs) runs all objectives, seeds batched: the
//   solution passes 50 seeds, each twice with byte-identical verdicts, and every seed's cases take at most 1 s
//   (S4-Q5 read literally, fix round 1: the slowest seed decides; the median is reported); the starter and every
//   fake fail their named check (or the Gate refuses them with their gate:<code>) and the variants pass, on the
//   same 50 seeds.
// - A second JVM, with another host locale and time zone, reruns every compiled program on the first 3 seeds
//   (--jvm-seeds, at least 1): its verdict bytes must equal the first JVM's.
// - A third JVM (the tool's keys mode, U3 and U4) runs each selected Watch, Predict and Fill step's programs once on
//   its field and writes the answer keys to content/islands/<island>/step-keys.lock.json (scripts/content/keys.mjs).
// - A whole-repo run must take 5 minutes or less; it reports its time and what the step's 33 objectives would take.
// It replaces v1's engine:verify for the ported objectives; engine:verify still checks the v1 solutions.
//
// Usage: npm run content:verify [-- --objective <id>]... [-- --island <id>]... [-- --seeds N] [-- --other-seeds N] [-- --jvm-seeds N]
// Exit 0 with no problem; 1 with problems ("content:verify: <objective> [<program>]: <problem>"); 2 when the
// options are wrong or the tool cannot run (one stderr line).

import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { keyPlanStep, keysFrom, writeKeyLocks } from "./keys.mjs";
import { CONTENT_PASS, contentPass, loadContent } from "./lib.mjs";
import { selectBrowserSteps, selectSteps } from "./lint.mjs";
import { sqlIslands, sqlVerify, writeKeys } from "./sql.mjs";
import { writeStartFields } from "./start-fields.mjs";
import { buildPlan, parseArgs, prepareTool, renderProblem, runTool, selectObjectives, toolFailure, writePlan } from "./tool.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const NAME = "content:verify";
/** R4's 50 seeds for the reference, and the same 50 for the starter, variants and fakes; 3 of them in the second JVM. */
export const DEFAULT_SEEDS = { seeds: 50, otherSeeds: 50, jvmSeeds: 3 };
/** The second JVM's host settings: a locale whose case mapping differs (Turkish dotless i) and an odd time zone. */
export const SECOND_JVM_ARGS = ["-Duser.language=tr", "-Duser.country=TR", "-Duser.timezone=Asia/Kathmandu"];
/** The step 5a brief: a whole-repo run takes 5 minutes or less on this machine. */
export const BUDGET_MILLIS = 5 * 60 * 1000;
/** The objectives step 5 ports (AGENTS.md §8): the run time is projected to all of them. */
export const STEP_OBJECTIVES = 33;
const MILLIS_PER_SECOND = 1000;

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

function seconds(millis) {
  return (millis / MILLIS_PER_SECOND).toFixed(1);
}

/** Problems where the two JVMs' verdict records differ, or where one JVM has a record the other lacks. */
export function compareVerdicts(first, second) {
  const key = (record) => `${record.objective}\u0000${record.program}\u0000${record.seed}`;
  const bytes = (record) => `${record.status} ${record.verdict}`;
  const where = (record) => `${record.objective} ${record.program}`;
  const theirs = new Map(second.map((record) => [key(record), record]));
  const ours = new Set(first.map(key));
  const problems = [];
  for (const record of first) {
    const other = theirs.get(key(record));
    if (!other) problems.push(`${where(record)}: seed ${record.seed} has a verdict in the first JVM only`);
    else if (bytes(record) !== bytes(other)) {
      problems.push(`${where(record)}: seed ${record.seed} gives different verdict bytes in a second JVM: ${bytes(record)} then ${bytes(other)}`);
    }
  }
  for (const record of second) {
    if (!ours.has(key(record))) problems.push(`${where(record)}: seed ${record.seed} has a verdict in the second JVM only`);
  }
  return problems;
}

/** The time a run of all STEP_OBJECTIVES objectives would take: the fixed part plus the per-objective part scaled up. */
export function projectMillis({ fixedMillis, objectiveMillis, objectives }) {
  if (objectives === 0) return fixedMillis;
  return fixedMillis + (objectiveMillis / objectives) * STEP_OBJECTIVES;
}

/** Verifies the selected objectives; resolves to {exitCode, problems, millis}. Throws when the tool cannot run. */
export async function verify({ root = ROOT, objectives = [], islands = [], pass = CONTENT_PASS, env = process.env, log = console.log, ...counts } = {}) {
  contentPass(pass);
  const started = performance.now();
  // Checked before anything is read. --jvm-seeds 0 would compare no verdicts and skip the second JVM silently (fix round 1).
  const seeds = { ...DEFAULT_SEEDS, ...counts };
  if (!(seeds.otherSeeds >= 1 && seeds.otherSeeds <= seeds.seeds && seeds.jvmSeeds >= 1 && seeds.jvmSeeds <= seeds.otherSeeds)) {
    throw new Error(`the seed counts need 1 <= --other-seeds <= --seeds and 1 <= --jvm-seeds <= --other-seeds (defaults ${JSON.stringify(DEFAULT_SEEDS)})`);
  }
  const content = loadContent(root);
  if (content.errors.length > 0) {
    for (const error of content.errors) log(`${NAME}: ${error}`);
    log(`${NAME}: the content breaks its schema: ${plural(content.errors.length, "problem")}`);
    return { exitCode: 1, problems: content.errors, millis: 0 };
  }
  const selected = selectObjectives(content, { objectives, islands });
  const steps = selectSteps(content, { objectives, islands });
  // The Watch, Predict and Fill steps the options select: their programs run once each in the tool's keys mode.
  const browser = selectBrowserSteps(content, { objectives, islands });
  const tool = prepareTool({ root, env });
  const planFile = join(root, "build", "content-tool", "plan-verify.json");
  writePlan(planFile, { ...buildPlan(selected, seeds, pass, steps), browserSteps: browser.map(keyPlanStep) });

  const problems = [];
  const report = (problem) => {
    if (!problems.includes(problem)) {
      problems.push(problem);
      log(`${NAME}: ${problem}`);
    }
  };
  const onRecord = (record) => {
    if (record.kind === "problem") report(renderProblem(record));
    if (record.kind === "timing") {
      log(`${NAME}: ${record.objective}: reference median ${record.medianMillis} ms per seed (slowest ${record.maxMillis} ms) over ${record.seeds} seeds`);
    }
  };
  const first = await runTool(tool, "verify", planFile, { onRecord });
  const firstFailure = toolFailure(first);
  if (firstFailure) throw new Error(firstFailure);
  // The second JVM repeats the compile problems the first one reported; report() prints each problem once.
  const second = await runTool(tool, "verdicts", planFile, { jvmArgs: SECOND_JVM_ARGS, onRecord: (record) => record.kind === "problem" && onRecord(record) });
  const secondFailure = toolFailure(second);
  if (secondFailure) throw new Error(`second JVM: ${secondFailure}`);
  const verdicts = (result) => result.records.filter((record) => record.kind === "verdict");
  const mismatches = compareVerdicts(verdicts(first), verdicts(second));
  if (mismatches.length === 0) log(`${NAME}: ${plural(verdicts(first).length, "verdict")} match between 2 JVMs`);
  mismatches.forEach(report);
  // What stands on the field of each challenge's shown test, for the screens (scripts/content/start-fields.mjs).
  for (const rel of writeStartFields(root, content, first.records)) log(`${NAME}: wrote ${rel}`);
  if (browser.length > 0) {
    // The answer keys (U3 and U4, engine half): each browser step's programs once, then step-keys.lock.json per island.
    const keysRun = await runTool(tool, "keys", planFile, { onRecord });
    const keysFailure = toolFailure(keysRun);
    if (keysFailure) throw new Error(`keys run: ${keysFailure}`);
    const made = keysFrom(browser, keysRun.records);
    made.problems.forEach(report);
    for (const rel of writeKeyLocks(root, content, browser, made.keys)) log(`${NAME}: wrote ${rel}`);
    log(`${NAME}: ${plural(made.keys.size, "answer key")} for ${plural(browser.length, "browser step")} (keys run ${seconds(keysRun.millis)} s)`);
  }

  if (objectives.length === 0 && islands.length === 0) {
    // SQL concepts: their references run in sql.js, and their answer keys go to sql-keys.lock.json.
    for (const island of sqlIslands(root)) {
      const sql = await sqlVerify(root, island);
      sql.problems.forEach((problem) => report(`sql: ${problem}`));
      if (sql.problems.length === 0 && sql.keys !== null && writeKeys(root, island, sql.keys)) log(`${NAME}: wrote content/islands/${island}/sql-keys.lock.json`);
      sql.notes.forEach((note) => log(`${NAME}: sql: ${island}: ${note}`));
    }
  }

  const millis = performance.now() - started;
  log(`${NAME}: ${plural(selected.length, "objective")}${steps.length > 0 ? ` and ${plural(steps.length, "step")}` : ""} in ${seconds(millis)} s (engine build and tool compile ${seconds(tool.millis)} s, `
    + `first JVM ${seconds(first.millis)} s, second JVM ${seconds(second.millis)} s)`);
  if (objectives.length === 0 && islands.length === 0) {
    const projected = projectMillis({ fixedMillis: tool.millis, objectiveMillis: first.millis + second.millis, objectives: selected.length });
    log(`${NAME}: at this rate the step's ${STEP_OBJECTIVES} objectives take about ${seconds(projected)} s (budget ${seconds(BUDGET_MILLIS)} s)`);
    if (millis > BUDGET_MILLIS) report(`the run took ${seconds(millis)} s, over the ${seconds(BUDGET_MILLIS)} s budget`);
  }
  log(`${NAME}: ${plural(selected.length, "objective")}${steps.length > 0 ? `, ${plural(steps.length, "step")}` : ""}`
    + `${browser.length > 0 ? `, ${plural(browser.length, "browser step")}` : ""}, ${plural(problems.length, "problem")}`);
  return { exitCode: problems.length === 0 ? 0 : 1, problems, millis };
}

// process.exitCode rather than process.exit(): on macOS a pipe's writes are asynchronous, and exit() can cut them off.
async function main(argv) {
  try {
    const result = await verify(parseArgs(argv, DEFAULT_SEEDS));
    process.exitCode = result.exitCode;
  } catch (error) {
    console.error(`${NAME}: ${error.message}`);
    process.exitCode = 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
