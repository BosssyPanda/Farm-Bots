// The answer keys of the Watch, Predict and Fill steps (backend items U3 and U4, engine half; docs/content/steps.md
// "Answer keys"). content:verify runs every program of the selected browser steps once in the engine (the content
// tool's keys mode, engine/tools/farmbots/tools/KeyMaker.java); this module builds what runs, turns the tool's
// browser-run records into keys and problems, and writes content/islands/<island>/step-keys.lock.json. The engine reads
// the finished runs; nothing here traces a program by hand.

import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BLANK, KEYS_LOCK_FILE, KEYS_VERSION } from "./browser-steps.mjs";
import { watchPath } from "./path.mjs";
import { DEFAULT_TICK_LIMIT, harnessIdOf } from "./steps.mjs";

/** What a run that did not end well did, for the problem lines. */
const ENDINGS = {
  compile_error: "does not compile",
  gate_error: "uses Java the step does not unlock",
  runtime_error: "stops with a runtime error",
  out_of_ticks: "runs out of ticks",
  time_limit: "runs past its time limit",
  memory_limit: "runs out of memory",
};

function ending(run) {
  const what = ENDINGS[run.status] ?? `ends with status ${run.status}`;
  return run.message ? `${what} (${run.message})` : what;
}

function filesOf(step, forms = null) {
  let next = 0;
  return step.program.files.map((file) => ({ name: file.name, content: forms === null ? file.text : file.text.replaceAll(BLANK, () => forms[next++]) }));
}

/**
 * The programs a step runs, each {name, files, blank, form, role}: a Watch's or a Predict's program as written ("program");
 * for a Fill, the canonical program, every blank at its first accepted form ("canonical"), then for each blank each
 * other accepted form and each wrong form, the other blanks at their first form. blank is 1-based, null for the first two.
 */
export function keyPrograms(step) {
  if (step.kind !== "fill") return [{ name: "program", files: filesOf(step), blank: null, form: null, role: "program" }];
  const canonical = step.spec.blanks.map((blank) => blank.accepted[0]);
  const programs = [{ name: "canonical", files: filesOf(step, canonical), blank: null, form: null, role: "canonical" }];
  step.spec.blanks.forEach((blank, index) => {
    const forms = (form) => canonical.map((first, at) => (at === index ? form : first));
    blank.accepted.slice(1).forEach((form, at) => {
      programs.push({ name: `blank-${index + 1}-accepted-${at + 2}`, files: filesOf(step, forms(form)), blank: index + 1, form, role: "accepted" });
    });
    (blank.wrong ?? []).forEach((wrong, at) => {
      programs.push({ name: `blank-${index + 1}-wrong-${at + 1}`, files: filesOf(step, forms(wrong.form)), blank: index + 1, form: wrong.form, role: "wrong" });
    });
  });
  return programs;
}

/** A step as the keys plan holds it (KeyPlan.java): what the engine needs to run its programs on its field. */
export function keyPlanStep(step) {
  return {
    id: step.id,
    harnessId: harnessIdOf(step.id),
    wrapper: step.spec.wrapper,
    features: step.featuresUnlocked,
    call: step.spec.call ?? { run: true },
    tickLimit: step.spec.tickLimit ?? DEFAULT_TICK_LIMIT,
    field: step.spec.field,
    programs: keyPrograms(step).map(({ name, files }) => ({ name, files })),
    // A Watch also needs every line its program runs, not only the lines of its actions (path.mjs).
    ...(step.kind === "watch" ? { trace: true } : {}),
  };
}

/** Objects with their keys in order, so two values compare by their JSON text. */
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value !== null && typeof value === "object") {
    return Object.fromEntries(Object.keys(value).sort().map((key) => [key, canonical(value[key])]));
  }
  return value;
}

const same = (a, b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

function show(value) {
  if (value !== null && typeof value === "object" && Number.isInteger(value.x) && Number.isInteger(value.y)) return `(${value.x}, ${value.y})`;
  return JSON.stringify(value);
}

/** The value a returned literal shows ("8", "true", "\"abc\""): JSON reads the three kinds a measure allows. */
function literal(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** What the measure reads from the run's end state: {value} or {problem}. */
export function measure(spec, end) {
  switch (spec.kind) {
    case "tile-with": {
      const tiles = end.tiles.filter((tile) => tile.crop === spec.crop);
      if (tiles.length !== 1) return { problem: `the field ends with ${tiles.length} ${spec.crop} tiles; a tile-with measure needs exactly 1` };
      return { value: { x: tiles[0].x, y: tiles[0].y } };
    }
    case "crop-at":
      return { value: end.tiles.find((tile) => tile.x === spec.x && tile.y === spec.y)?.crop ?? "NONE" };
    case "position":
      return { value: { x: end.x, y: end.y } };
    case "planted-count":
      return { value: end.tiles.length };
    case "ticks":
      return { value: end.tick };
    case "watch":
      if (!Object.hasOwn(end.watches, spec.name)) return { problem: `its program never gives drone.watch a value for "${spec.name}"` };
      return { value: end.watches[spec.name] };
    case "file-lines": {
      const text = end.files?.[spec.name];
      if (text === undefined) return { problem: `the folder has no file ${spec.name} when the run ends` };
      return { value: text === "" ? 0 : text.replace(/\n$/, "").split("\n").length };
    }
    case "returns":
      if (end.returned === null) return { problem: "its method returns no value" };
      return { value: literal(end.returned) };
    default:
      return { problem: `the measure "${spec.kind}" is not supported` };
  }
}

/** The run and the line of each frame, or a problem when the run cannot be replayed whole. */
function replay(step, run) {
  const shown = run.envelope.run;
  if (!shown || !Array.isArray(shown.frames) || !Array.isArray(run.lines) || shown.frames.length !== run.lines.length) {
    return { problem: `${step.id}: its run is too long to replay whole; shorten the program` };
  }
  return { run: shown, lines: run.lines };
}

function predictKey(step, main, base) {
  const { question } = step.spec;
  const answer = measure(question.measure, main.end);
  if (answer.problem) return { problems: [`${step.id}: ${answer.problem}`] };
  if (question.form === "grid") {
    const listed = (question.slips ?? []).find((slip) => slip.x === answer.value.x && slip.y === answer.value.y);
    if (listed) return { problems: [`${step.id}: the engine's answer is ${show(answer.value)}, but question.slips gives that tile a slip; the right tile has none`] };
    return { key: { tile: answer.value, ...base } };
  }
  const index = question.choices.findIndex((choice) => same(choice.value, answer.value));
  if (index < 0) return { problems: [`${step.id}: the engine's answer is ${show(answer.value)}; no choice claims it`] };
  if (question.choices[index].slip !== undefined) {
    return { problems: [`${step.id}: the engine's answer is ${show(answer.value)}, choice ${index + 1}, but that choice has a slip; the right choice has none`] };
  }
  return { key: { choice: index, ...base } };
}

/** Whether two runs end the same way: both ran to their end with one end state, output and operation count. */
function sameEnding(a, b) {
  return a.status === "ok" && b.status === "ok" && same(a.end, b.end) && a.envelope.run.stdout === b.envelope.run.stdout
    && same(a.envelope.run.ops ?? null, b.envelope.run.ops ?? null);
}

function fillProblems(step, programs, runOf, main) {
  const problems = [];
  const first = (blank) => step.spec.blanks[blank - 1].accepted[0];
  for (const program of programs) {
    if (program.role !== "accepted" && program.role !== "wrong") continue;
    const run = runOf(program.name);
    if (!run) continue;
    if (program.role === "accepted" && !sameEnding(main, run)) {
      const how = run.status === "ok" ? `ends differently from the program with "${first(program.blank)}"` : ending(run);
      problems.push(`${step.id}: blank ${program.blank} accepts "${program.form}", but the program with it ${how}`);
    }
    if (program.role === "wrong" && sameEnding(main, run)) {
      problems.push(`${step.id}: blank ${program.blank} lists "${program.form}" as wrong, but the program with it ends exactly as with "${first(program.blank)}"`);
    }
  }
  return problems;
}

/**
 * One step's key from its runs: {key} or {problems}. runs maps a program name to its browser-run record. Every key has
 * the run to replay ("run", as an envelope's run) and the editor line of each of its frames ("lines"); a Predict adds
 * the index of the right choice ("choice") or the right tile ("tile").
 */
export function stepKey(step, runs) {
  const programs = keyPrograms(step);
  const runOf = (name) => runs.get(name);
  const missing = programs.filter((program) => !runOf(program.name)).map((program) => program.name);
  if (missing.length > 0) return { problems: [`${step.id}: the engine reported no run for ${missing.join(", ")}`] };
  const main = runOf(programs[0].name);
  if (main.status !== "ok") return { problems: [`${step.id}: its ${step.kind === "fill" ? "program with each blank's first form" : "program"} ${ending(main)}`] };
  const shown = replay(step, main);
  if (shown.problem) return { problems: [shown.problem] };
  const base = { run: shown.run, lines: shown.lines };
  if (step.kind === "watch") {
    if (shown.lines.length < 2) {
      return { problems: [`${step.id}: its program takes no action; a watch step needs at least 1 action to show (a move, plant, harvest or scan)`] };
    }
    const path = watchPath(main.trace, shown.run, programs[0].files);
    return { key: path === null ? base : { ...base, path } };
  }
  if (step.kind === "predict") return predictKey(step, main, base);
  const problems = fillProblems(step, programs, runOf, main);
  return problems.length > 0 ? { problems } : { key: base };
}

/** The keys of the steps from the tool's records: {keys: Map(id, key), problems}. */
export function keysFrom(steps, records) {
  const byStep = new Map();
  for (const record of records) {
    if (record.kind !== "browser-run") continue;
    if (!byStep.has(record.step)) byStep.set(record.step, new Map());
    byStep.get(record.step).set(record.program, record);
  }
  const keys = new Map();
  const problems = [];
  for (const step of steps) {
    const result = stepKey(step, byStep.get(step.id) ?? new Map());
    if (result.key) keys.set(step.id, result.key);
    else problems.push(...result.problems);
  }
  return { keys, problems };
}

/** A lock file's text: one line per step, sorted by id, so a change shows as the lines of the steps it touched. */
export function lockText(entries) {
  const ids = Object.keys(entries).sort();
  const lines = ids.map((id, index) => `    ${JSON.stringify(id)}: ${JSON.stringify(entries[id])}${index < ids.length - 1 ? "," : ""}`);
  return `{\n  "keysVersion": ${KEYS_VERSION},\n  "steps": {${ids.length === 0 ? "}" : `\n${lines.join("\n")}\n  }`}\n}\n`;
}

/**
 * Writes each island's lock: the new key of every step that ran and got one; a step that ran without a key loses its
 * entry; a step that did not run this time (a narrowed run) keeps the entry it had. Returns the paths it changed.
 */
export function writeKeyLocks(root, content, ran, keys) {
  const changed = [];
  const ranIds = new Set(ran.map((step) => step.id));
  for (const island of content.islands) {
    const steps = content.browserSteps.filter((step) => step.island === island.id);
    if (!steps.some((step) => ranIds.has(step.id))) continue;
    const before = content.keyLocks[island.id]?.steps ?? {};
    const entries = {};
    for (const step of steps) {
      if (keys.has(step.id)) entries[step.id] = { contentHash: step.contentHash, key: keys.get(step.id) };
      else if (!ranIds.has(step.id) && before[step.id] !== undefined) entries[step.id] = before[step.id];
    }
    const rel = `content/islands/${island.id}/${KEYS_LOCK_FILE}`;
    const text = lockText(entries);
    let old = null;
    try {
      old = readFileSync(join(root, rel), "utf8");
    } catch {
      old = null;
    }
    if (old !== text) {
      writeFileSync(join(root, rel), text);
      changed.push(rel);
    }
  }
  return changed;
}
