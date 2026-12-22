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
// Lesson steps (backend item U2, docs/design/u2-step-runs.md): the schema and the marker rules run in loadContent
// (the content breaks its schema, as for objectives); stepStyleProblems adds the counts and the content rules below
// (hints, goal words, scaffold size, the edit itself, bugLines). Steps are checked in both passes; they run no JVM.
//
// Usage: npm run content:lint [-- --objective <id>]... [-- --island <id>]...
// Exit 0 with no problem; 1 with problems, each printed as "content:lint: <objective> [<program>]: <problem>";
// 2 when the options are wrong or the tool cannot run (one stderr line).

import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CONTENT_PASS, GATE_PREFIX, HINT_BLANK, REQUIRED_FAKES, contentPass, loadContent } from "./lib.mjs";
import {
  HINTS_BY_KIND,
  MAX_GOAL_WORDS,
  MAX_PAYLOAD_BYTES,
  MAX_SCAFFOLD_LINES,
  MAX_HINT_WORDS,
  MAX_TITLE_CHARS,
  MAX_WRITE_LINES,
  bugLinesOf,
  codeLines,
  isCommentOrBlank,
  isSingleToken,
  stepEnginePayload,
} from "./steps.mjs";
import { browserCrossProblems, browserStepStyleProblems, keyProblems } from "./browser-steps.mjs";
import { sqlIslands, sqlLintProblems } from "./sql.mjs";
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

function words(text) {
  return text.trim().split(/\s+/).filter((word) => word.length > 0).length;
}

function lineTotal(files) {
  return files.reduce((total, file) => total + file.text.replace(/\n$/, "").split("\n").length, 0);
}

/**
 * The content rules a server-run step breaks, as messages. Tweak: its token is one Java token and the reference's is
 * another. Write: the placeholder is comments only and the reference fits maxLines (comment-only and blank lines do
 * not count). Fix: bugLines are 1 to 3 lines and equal the real line diff of scaffold and reference, in the one file.
 */
export function stepStyleProblems(step) {
  const { spec } = step;
  const problems = [];
  const hints = HINTS_BY_KIND[step.kind];
  if (spec.hints.length !== hints) problems.push(`has ${plural(spec.hints.length, "hint")}; a ${step.kind} step has exactly ${hints}`);
  problems.push(...hintBlankProblems(spec.hints));
  spec.hints.forEach((hint, index) => {
    if (words(hint) > MAX_HINT_WORDS) problems.push(`hint ${index + 1} is ${words(hint)} words; the limit is ${MAX_HINT_WORDS}`);
  });
  if (spec.title.length > MAX_TITLE_CHARS) problems.push(`the title is ${spec.title.length} characters; the limit is ${MAX_TITLE_CHARS}`);
  if (words(spec.goal) > MAX_GOAL_WORDS) problems.push(`the goal is ${words(spec.goal)} words; the limit is ${MAX_GOAL_WORDS} (a step screen holds at most ${MAX_GOAL_WORDS} words of Bossy text)`);
  if (spec.symptom && words(spec.symptom) > MAX_GOAL_WORDS) problems.push(`the symptom is ${words(spec.symptom)} words; the limit is ${MAX_GOAL_WORDS}`);
  const lines = lineTotal(step.scaffold.files);
  if (lines > MAX_SCAFFOLD_LINES) problems.push(`the scaffold is ${lines} lines; the limit is ${MAX_SCAFFOLD_LINES}`);
  const bytes = Buffer.byteLength(JSON.stringify(stepEnginePayload(step)), "utf8");
  if (bytes > MAX_PAYLOAD_BYTES) problems.push(`the step's engine payload is ${bytes} bytes; the limit is ${MAX_PAYLOAD_BYTES}`);
  if (step.kind === "tweak") {
    const given = step.scaffold.region.given;
    const answer = step.reference.region.given;
    if (!isSingleToken(given)) problems.push(`the highlighted token "${given}" is not one Java token (a name, a number or one sign)`);
    if (!isSingleToken(answer)) problems.push(`the reference's token "${answer}" is not one Java token`);
    for (const [who, token] of [["the highlighted token", given], ["the reference's token", answer]]) {
      if (/^-?0\d/.test(token.trim())) problems.push(`${who} "${token}" has a leading zero (010 is octal 8): write the number plainly`);
      if (/^-?\d+(\.\d+)?[LlDd]$/.test(token.trim())) problems.push(`${who} "${token}" has a type suffix: write the number plainly, no L`);
    }
    if (given.trim() === answer.trim()) problems.push("the reference's token equals the given one, so the step is already solved");
    for (const variant of step.variants) {
      if (!isSingleToken(variant.region.given)) problems.push(`variant ${variant.name}: "${variant.region.given}" is not one Java token`);
    }
  } else if (step.kind === "write") {
    const cap = spec.maxLines ?? MAX_WRITE_LINES;
    const given = step.scaffold.region.given;
    if (given.trim() === "" || !given.split("\n").every(isCommentOrBlank)) problems.push("the marked placeholder must be comment lines only, so the step starts unsolved");
    const edits = [["the reference", step.reference.region.given], ...step.variants.map((variant) => [`variant ${variant.name}`, variant.region.given])];
    for (const [who, edit] of edits) {
      const count = codeLines(edit).length;
      if (count < 1 || count > cap) problems.push(`${who} has ${count} code lines in its edit; a write step takes 1 to ${cap} (comment-only and blank lines do not count)`);
    }
  } else {
    if (step.scaffold.files.length !== 1) problems.push("a fix step has one file: bugLines are that file's line numbers");
    else {
      const scaffold = step.scaffold.files[0].text;
      const reference = step.reference.files[0].text;
      if (scaffold === reference) problems.push("the reference equals the scaffold, so the step has no bug");
      const wanted = bugLinesOf(scaffold, reference);
      const have = spec.bugLines;
      if (have.length < 1 || have.length > 3) problems.push(`bugLines lists ${have.length} lines; a fix step plants one bug on 1 to 3 lines`);
      if (JSON.stringify(have) !== JSON.stringify(wanted)) problems.push(`bugLines is [${have.join(", ")}], but the scaffold differs from the reference on lines [${wanted.join(", ")}]`);
    }
  }
  return problems;
}

/** The steps the options select: all, those of the --island options, and those whose gate challenge --objective names. */
export function selectSteps(content, { objectives = [], islands = [] } = {}) {
  if (objectives.length === 0 && islands.length === 0) return content.steps;
  return content.steps.filter((step) => objectives.includes(step.gate) || islands.includes(step.island));
}

/** The browser-checked steps (watch, predict, fill) the options select, as selectSteps selects the server-run ones. */
export function selectBrowserSteps(content, { objectives = [], islands = [] } = {}) {
  if (objectives.length === 0 && islands.length === 0) return content.browserSteps;
  return content.browserSteps.filter((step) => objectives.includes(step.gate) || islands.includes(step.island));
}

/**
 * Lints the selected objectives in a content pass; resolves to {exitCode, problems}. Throws when the tool cannot run.
 * Lint refuses a listed browser step with no folder (the whole walk must exist: requireBrowserSteps, default true here;
 * content:gen still tolerates it so a concept can be built up). requireKeys overrides BROWSER_KEYS_REQUIRED.
 */
export async function lint({ root = ROOT, objectives = [], islands = [], pass = CONTENT_PASS, env = process.env, log = console.log, requireBrowserSteps = true, requireKeys } = {}) {
  contentPass(pass);
  const content = loadContent(root, { requireBrowserSteps });
  if (content.errors.length > 0) {
    for (const error of content.errors) log(`${NAME}: ${error}`);
    log(`${NAME}: the content breaks its schema: ${plural(content.errors.length, "problem")}`);
    return { exitCode: 1, problems: content.errors };
  }
  const selected = selectObjectives(content, { objectives, islands });
  const problems = selected.flatMap((objective) => styleProblems(objective, pass).map((message) => `${objective.id}: ${message}`));
  const steps = selectSteps(content, { objectives, islands });
  const stepProblems = steps.flatMap((step) => stepStyleProblems(step).map((message) => `${step.id}: ${message}`));
  const browser = selectBrowserSteps(content, { objectives, islands });
  const browserProblems = browser.flatMap((step) => browserStepStyleProblems(step).map((message) => `${step.id}: ${message}`));
  if (objectives.length === 0 && islands.length === 0) {
    // Across-step and answer-key checks need the whole repo: a selection would see half of an island.
    browserProblems.push(...browserCrossProblems(browser), ...keyProblems(content, { requireKeys }));
  }
  if (objectives.length === 0 && islands.length === 0) {
    // SQL content (scripts/content/sql.mjs) has no JVM step: the whole repo's SQL is checked with the rest.
    browserProblems.push(...sqlIslands(root).flatMap((island) => sqlLintProblems(root, island).map((message) => `sql: ${message}`)));
  }
  const tool = prepareTool({ root, env });
  const planFile = join(root, "build", "content-tool", "plan-lint.json");
  writePlan(planFile, buildPlan(selected, LINT_SEEDS, pass, steps));
  const result = await runTool(tool, "lint", planFile);
  const failure = toolFailure(result);
  if (failure) throw new Error(failure);
  for (const record of result.records) {
    if (record.kind === "problem") problems.push(renderProblem(record));
  }
  for (const problem of problems) log(`${NAME}: ${problem}`);
  for (const problem of stepProblems) log(`${NAME}: ${problem}`);
  for (const problem of browserProblems) log(`${NAME}: ${problem}`);
  if (content.steps.length > 0) log(`${NAME}: ${plural(steps.length, "step")}, ${plural(stepProblems.length, "problem")}`);
  if (content.browserSteps.length > 0 || content.pendingBrowserSteps.length > 0) {
    const pending = content.pendingBrowserSteps.length > 0 ? `, ${plural(content.pendingBrowserSteps.length, "listed step")} not written yet` : "";
    log(`${NAME}: ${plural(browser.length, "browser step")}, ${plural(browserProblems.length, "problem")}${pending}`);
  }
  problems.push(...stepProblems, ...browserProblems);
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
