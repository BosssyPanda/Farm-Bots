#!/usr/bin/env node
// content:lint (M1 step 5a; AGENTS.md §5.8; docs/content/STYLE.md): the measurable rules for objectives, checked
// without running a hidden case.
// Content passes (user ruling 2026-12-08, breadth-first): lint runs CONTENT_PASS (lib.mjs), "first" now. The
// rules marked "deep pass" wait for the deeper pass.
// - Node: the schema (scripts/content/lib.mjs) and STYLE's counts: caseCount 20 to 40 (the engine itself accepts
//   10 to 40), exactly 3 hints, and every blank in a hint exactly 8 underscores (HINT_BLANK). Deep pass: at least
//   2 fakes, and a requiresNestedLoop or requiresRecursion rule ships the fakes lib.mjs's REQUIRED_FAKES names,
//   each failing a check (not gate:<code>).
// - The content tool (engine/tools, in a JVM; scripts/content/tool.mjs): each starter's and fake's expected check
//   exists; deep pass: every check but completes is the expected failure of the starter or a fake; every
//   program passes its objective's Gate (IB-style Java only) unless it expects gate:<code>, which the Gate must
//   then give; deferred item (a), every forbidsSymbol resolves; deferred item (b), no allowlisted member open
//   under an objective's unlocked features returns a type whose feature is still locked there.
//
// Usage: npm run content:lint [-- --objective <id>]... [-- --island <id>]...
// Exit 0 with no problem; 1 with problems, each printed as "content:lint: <objective> [<program>]: <problem>";
// 2 when the options are wrong or the tool cannot run (one stderr line).

import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CONTENT_PASS, GATE_PREFIX, HINT_BLANK, REQUIRED_FAKES, contentPass, loadContent } from "./lib.mjs";
import { buildPlan, parseArgs, prepareTool, renderProblem, runTool, selectObjectives, toolFailure, writePlan } from "./tool.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const NAME = "content:lint";
/**
 * STYLE.md's counts for an objective: R2's 20-40 cases; 3 hints (look at, approach, skeleton); fakes by content
 * pass, none required in the first pass and 2 or more in the deep pass (user ruling 2026-12-08).
 */
export const STYLE = { minCases: 20, maxCases: 40, hints: 3, minFakes: { first: 0, deep: 2 } };
// lint runs no case, but a plan names its seed counts.
const LINT_SEEDS = { seeds: 1, otherSeeds: 1, jvmSeeds: 0 };

function plural(count, word) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

const WORD_CHAR = /[A-Za-z0-9]/;

/** The lengths of a text's blanks: its runs of underscores, but for a lone one inside a word, such as MAX_VALUE's. */
function blankLengths(text) {
  const lengths = [];
  for (const match of text.matchAll(/_+/g)) {
    const before = text[match.index - 1] ?? "";
    const after = text[match.index + match[0].length] ?? "";
    if (match[0].length > 1 || !WORD_CHAR.test(before) || !WORD_CHAR.test(after)) lengths.push(match[0].length);
  }
  return lengths;
}

/** One message per blank in the hints that is not exactly HINT_BLANK: a blank's length must not hint at the answer. */
export function hintBlankProblems(hints) {
  const problems = [];
  hints.forEach((hint, index) => {
    for (const length of blankLengths(hint)) {
      if (length !== HINT_BLANK.length) {
        problems.push(`hint ${index + 1} has a blank of ${plural(length, "underscore")}; every blank is exactly ${HINT_BLANK.length} `
          + `(${HINT_BLANK}), so its length gives nothing away`);
      }
    }
  });
  return problems;
}

/** The fakes the objective's structure rules need (REQUIRED_FAKES) that it lacks, or that expect the Gate to refuse them. */
function requiredFakeProblems(spec) {
  const problems = [];
  const needed = new Set();
  for (const kind of new Set(spec.structureRules.map((rule) => rule.kind))) {
    const required = REQUIRED_FAKES[kind] ?? [];
    required.forEach((name) => needed.add(name));
    const missing = required.filter((name) => !spec.fakes.some((fake) => fake.name === name));
    if (missing.length > 0) problems.push(`has a ${kind} rule, so it needs the fakes ${required.join(" and ")}; it lacks ${missing.join(" and ")}`);
  }
  for (const fake of spec.fakes) {
    if (needed.has(fake.name) && fake.fails.startsWith(GATE_PREFIX)) {
      problems.push(`fake ${fake.name} expects ${fake.fails}, but it must fail a check on the hidden cases: the Gate cannot see code that never runs`);
    }
  }
  return problems;
}

/**
 * The STYLE rules an objective breaks in a content pass, as messages: the counts and the hint blanks in both
 * passes; the fake floor and the required fakes in the deep pass only.
 */
export function styleProblems(objective, pass) {
  contentPass(pass);
  const { spec } = objective;
  const problems = [];
  if (spec.caseCount < STYLE.minCases || spec.caseCount > STYLE.maxCases) {
    problems.push(`caseCount is ${spec.caseCount}; STYLE wants ${STYLE.minCases} to ${STYLE.maxCases} hidden cases`);
  }
  if (spec.hints.length !== STYLE.hints) {
    problems.push(`has ${plural(spec.hints.length, "hint")}; STYLE wants exactly ${STYLE.hints} (look at, approach, skeleton)`);
  }
  const minFakes = STYLE.minFakes[pass];
  if (spec.fakes.length < minFakes) problems.push(`has ${plural(spec.fakes.length, "fake")}; STYLE wants at least ${minFakes} in the ${pass} pass`);
  if (pass === "deep") problems.push(...requiredFakeProblems(spec));
  problems.push(...hintBlankProblems(spec.hints));
  return problems;
}

/** Lints the selected objectives in a content pass; resolves to {exitCode, problems}. Throws when the tool cannot run. */
export async function lint({ root = ROOT, objectives = [], islands = [], pass = CONTENT_PASS, env = process.env, log = console.log } = {}) {
  contentPass(pass);
  const content = loadContent(root);
  if (content.errors.length > 0) {
    for (const error of content.errors) log(`${NAME}: ${error}`);
    log(`${NAME}: the content breaks its schema: ${plural(content.errors.length, "problem")}`);
    return { exitCode: 1, problems: content.errors };
  }
  const selected = selectObjectives(content, { objectives, islands });
  const problems = selected.flatMap((objective) => styleProblems(objective, pass).map((message) => `${objective.id}: ${message}`));
  const tool = prepareTool({ root, env });
  const planFile = join(root, "build", "content-tool", "plan-lint.json");
  writePlan(planFile, buildPlan(selected, LINT_SEEDS, pass));
  const result = await runTool(tool, "lint", planFile);
  const failure = toolFailure(result);
  if (failure) throw new Error(failure);
  for (const record of result.records) {
    if (record.kind === "problem") problems.push(renderProblem(record));
  }
  for (const problem of problems) log(`${NAME}: ${problem}`);
  log(`${NAME}: ${plural(selected.length, "objective")}, ${plural(problems.length, "problem")}`);
  return { exitCode: problems.length === 0 ? 0 : 1, problems };
}

// process.exitCode rather than process.exit(): on macOS a pipe's writes are asynchronous, and exit() can cut them off.
async function main(argv) {
  try {
    const result = await lint(parseArgs(argv));
    process.exitCode = result.exitCode;
  } catch (error) {
    console.error(`${NAME}: ${error.message}`);
    process.exitCode = 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
