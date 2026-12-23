// Lesson-step content (backend item U2, stage 1; docs/design/u2-step-runs.md): the schema of step.json and
// concept.json, the edit-marker rules, and the loader that content:gen and content:lint share. Pure Node, no JDK.
//
// Layout, per island: content/islands/<island>/concepts/<code>/concept.json lists the concept's step walk, and
// content/islands/<island>/concepts/<code>/steps/<kind>/ holds a server-run step (tweak, fix or write):
//   step.json, scaffold/<File>.java (with edit markers), reference/<File>.java (the author's full answer),
//   variants/<name>/<File>.java (other correct answers) and fakes/<name>/<File>.java (wrong answers), the last two
//   optional. Watch, Predict and Fill steps (items U3 and U4) are listed in concept.json but have no body here.
//
// Edit markers are Java comments, so authors can compile a scaffold as it stands:
//   tweak: one inline pair  /*<edit>*/token/*</edit>*/  on one line
//   write: one pair of marker lines  //<edit>  and  //</edit>  with the placeholder comment lines between
//   fix:   none (the whole program is editable)
// The player text is the file with its markers removed; the region records where the edit goes.
//
// Nothing here throws for bad content: every problem goes to `errors`, prefixed with the file it concerns.
// The vocabulary of `cases` is cut to what Home Farm's server steps need (lead decision 2026-12-13, D4); every
// other key is refused with "not supported yet", never ignored.

import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

export const STEP_KINDS = ["watch", "predict", "tweak", "fill", "fix", "write"];
/** The kinds that run on the server in drill mode (U2); the others are checked in the browser (U3, U4). */
export const SERVER_KINDS = ["tweak", "fix", "write"];
/** The step walks of brief v2 section 3.1: 5 steps, 6 steps (Fix before Write) or 4 steps (no Tweak). */
const BASE_WALKS = [
  ["watch", "predict", "tweak", "fill", "write"],
  ["watch", "predict", "tweak", "fill", "fix", "write"],
  ["watch", "predict", "fill", "write"],
];
/** The 2nd acted-out example (watch-2) sits right before Fill; a concept without it stays valid (islands get theirs one by one). */
export const SECOND_EXAMPLE_KEY = "watch-2";
/** The 3 walks, then the same 3 with watch-2 right before fill: 6 allowed walks. */
export const CONCEPT_WALKS = [
  ...BASE_WALKS,
  ...BASE_WALKS.map((walk) => walk.flatMap((key) => (key === "fill" ? [SECOND_EXAMPLE_KEY, key] : [key]))),
];
export const MAX_SCAFFOLD_LINES = 25;
export const MAX_PAYLOAD_BYTES = 16 * 1024;
export const MAX_WRITE_LINES = 3;
export const MAX_GOAL_WORDS = 40;
export const MAX_HINT_WORDS = 40;
export const MAX_TITLE_CHARS = 30;
export const DEFAULT_TICK_LIMIT = 600;
export const MAX_FIELD_WIDTH = 16;
export const MAX_FIELD_HEIGHT = 12;
export const MAX_MOISTURE = 100;
export const FAKE_FAILS = ["matches-goal", "compile", "too-long", "gate"];
export const HINTS_BY_KIND = { tweak: 1, fix: 3, write: 3 };
/** The step id a drill request carries (the run API and the engine check the same pattern). */
export const STEP_RUN_ID_PATTERN = /^[A-Za-z0-9._-]{1,64}\/[a-z]+(-[0-9]+)?$/;

export const OPEN_INLINE = "/*<edit>*/";
export const CLOSE_INLINE = "/*</edit>*/";
export const OPEN_LINE = "//<edit>";
export const CLOSE_LINE = "//</edit>";

const IB_CODE = /^[AB][1-4]\.\d\.\d+$/;
const PLAYER_FILE = /^[A-Z]\w{0,40}\.java$/;
export const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const FEATURE_ID = /^java\.[a-z]+$/;
export const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const STRATEGY_FILE = "Strategy.java";

const STEP_KEYS = ["id", "kind", "concept", "title", "wrapper", "goal", "symptom", "hints", "bugLines", "features", "maxLines", "compare", "cases", "fakes"];
const STEP_REQUIRED = ["id", "kind", "concept", "title", "wrapper", "goal", "hints", "cases"];
const NOT_SUPPORTED_TOP = ["judgesThrows"];
const COMPARE_KEYS = ["ops", "position", "ticks"];
const NOT_SUPPORTED_COMPARE = ["calls"];
const OPS_MODES = ["equal", "atMost", "ignore"];
const CASES_KEYS = ["call", "plot", "tickLimit", "pinned"];
const PLOT_KEYS = ["width", "height", "crops", "moisture", "moistureReadings", "files"];
export const NOT_SUPPORTED_PLOT = ["prices", "cropNames", "grid", "shelf", "ledger"];
const CROPS_KEYS = ["density", "kinds", "ripe"];
const READINGS_KEYS = ["length", "min", "max"];
const CALL_KEYS = ["run", "method", "params", "returns", "args"];
/** Parameter types a step's method may take; every other type is refused as "not supported yet". */
export const ARG_KINDS = ["int", "boolean", "String", "int[]", "int[][]"];
export const NOT_SUPPORTED_ARG_KINDS = ["long", "double", "String[]", "Shelf", "Ledger", "Farm", "Drone"];
/** The return types the harness reads without calling player code (Harness.RETURN_TYPES). */
export const RETURN_TYPES = ["void", "int", "long", "boolean", "double", "String", "int[]", "String[]", "int[][]"];
const PINNED_INDEXES = ["1", "2"];

export function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

export function isText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

export function isInt(value) {
  return Number.isInteger(value);
}

/** Names in dir (dotfiles skipped), sorted; [] when dir is missing. */
export function entries(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

export function readJson(root, rel, errors) {
  let text;
  try {
    text = readFileSync(join(root, rel), "utf8");
  } catch (error) {
    errors.push(`${rel}: cannot be read (${error.code ?? error.message})`);
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    errors.push(`${rel}: not valid JSON (${error.message})`);
    return undefined;
  }
}

/** The step key's kind: "tweak" for "tweak" and for "tweak-2". */
export function kindOfKey(key) {
  return key.replace(/-\d+$/, "");
}

/** "B2.3.1" and "tweak" give "B2.3.1/tweak". */
export function stepIdOf(concept, key) {
  return `${concept}/${key}`;
}

/** The id the harness knows a step by: lowercase words joined by hyphens (Limits.OBJECTIVE_ID_PATTERN). */
export function harnessIdOf(stepId) {
  return stepId.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

/**
 * Whether text (trimmed) is exactly one token a Tweak may hold: a name, a number (a minus, spaces allowed, may stand before it) or one
 * sign, which is any one run of sign characters such as =>, = or |. A run that starts a comment is more than a sign. Mirrors
 * Splice.isSingleToken in the engine.
 */
export function isSingleToken(text) {
  const token = text.trim();
  return /^((-\s*)?\d+(\.\d+)?[LlDd]?|[A-Za-z_$][\w$]*|[+\-*/%<>!=|&^~]+)$/.test(token) && !token.includes("//") && !token.includes("/*");
}

/** Whether a source line holds no code: blank or comment-only. */
export function isCommentOrBlank(line) {
  const text = line.trim();
  return text === "" || text.startsWith("//") || text.startsWith("/*") || text.startsWith("*");
}

/** The lines of text that hold code, for a Write edit's line cap (a lone { or } does not count; mirrors Splice.codeLines). */
export function codeLines(text) {
  return text.split("\n").filter((line) => !isCommentOrBlank(line) && !/^[\s{}]*$/.test(line));
}

// ---------------------------------------------------------------------------------------------------
// Markers
// ---------------------------------------------------------------------------------------------------

function countOf(text, needle) {
  let count = 0;
  for (let at = text.indexOf(needle); at >= 0; at = text.indexOf(needle, at + needle.length)) count++;
  return count;
}

/**
 * One file with its markers: for a tweak or write step, the region (null when the file has no marker); for a fix
 * step no marker is allowed. Returns {text, region} where text is the player text, region is null or
 * {kind: "token" | "lines", prefix, given, suffix, line | firstLine/lastLine, column?, length?}. Problems go to errors.
 */
export function parseMarked(kind, raw, rel, errors) {
  const source = raw.replace(/\r\n/g, "\n");
  const inline = countOf(source, OPEN_INLINE) + countOf(source, CLOSE_INLINE);
  const lineMarkers = source.split("\n").filter((line) => line.trim() === OPEN_LINE || line.trim() === CLOSE_LINE).length;
  if (kind === "fix") {
    if (inline > 0 || lineMarkers > 0 || source.includes("<edit>")) errors.push(`${rel}: a fix step has no edit markers: the whole program is editable`);
    return { text: source, region: null };
  }
  if (kind === "tweak") {
    if (lineMarkers > 0) errors.push(`${rel}: a tweak step marks its token inline, ${OPEN_INLINE}token${CLOSE_INLINE}, not with marker lines`);
    if (inline === 0) return { text: source, region: null };
    if (countOf(source, OPEN_INLINE) !== 1 || countOf(source, CLOSE_INLINE) !== 1) {
      errors.push(`${rel}: a tweak step has exactly one ${OPEN_INLINE} and one ${CLOSE_INLINE}`);
      return { text: source, region: null };
    }
    const open = source.indexOf(OPEN_INLINE);
    const close = source.indexOf(CLOSE_INLINE);
    const given = source.slice(open + OPEN_INLINE.length, close);
    if (close < open || given.includes("\n")) {
      errors.push(`${rel}: the tweak marker pair must open before it closes, on one line`);
      return { text: source, region: null };
    }
    const prefix = source.slice(0, open);
    const suffix = source.slice(close + CLOSE_INLINE.length);
    const before = prefix.split("\n");
    return {
      text: prefix + given + suffix,
      region: { kind: "token", prefix, given, suffix, line: before.length, column: before[before.length - 1].length, length: given.length },
    };
  }
  // write
  if (inline > 0) errors.push(`${rel}: a write step marks its lines with ${OPEN_LINE} and ${CLOSE_LINE} on their own lines, not inline`);
  if (lineMarkers === 0) return { text: source, region: null };
  const lines = source.split("\n");
  const opens = lines.flatMap((line, index) => (line.trim() === OPEN_LINE ? [index] : []));
  const closes = lines.flatMap((line, index) => (line.trim() === CLOSE_LINE ? [index] : []));
  if (opens.length !== 1 || closes.length !== 1 || closes[0] <= opens[0] + 1) {
    errors.push(`${rel}: a write step has one ${OPEN_LINE} line, then at least one line, then one ${CLOSE_LINE} line`);
    return { text: source, region: null };
  }
  const offsets = [];
  let at = 0;
  for (const line of lines) {
    offsets.push(at);
    at += line.length + 1;
  }
  const offset = (index) => (index < lines.length ? Math.min(offsets[index], source.length) : source.length);
  const prefix = source.slice(0, offset(opens[0]));
  const given = source.slice(offset(opens[0] + 1), offset(closes[0]));
  const suffix = source.slice(offset(closes[0] + 1));
  return {
    text: prefix + given + suffix,
    region: { kind: "lines", prefix, given, suffix, firstLine: opens[0] + 1, lastLine: closes[0] - 1 },
  };
}

// ---------------------------------------------------------------------------------------------------
// Line diff for bugLines
// ---------------------------------------------------------------------------------------------------

/**
 * The scaffold's line numbers (1-based) that the reference changes or removes, by a longest-common-subsequence diff;
 * a pure insertion is reported on the scaffold line that follows it (the last line when it comes at the end).
 */
export function bugLinesOf(scaffold, reference) {
  const a = scaffold.replace(/\n$/, "").split("\n");
  const b = reference.replace(/\n$/, "").split("\n");
  const table = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? table[i + 1][j + 1] + 1 : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const lines = new Set();
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      i++;
      j++;
    } else if (j < b.length && (i === a.length || table[i][j + 1] >= table[i + 1][j])) {
      // reference line j is an insertion before scaffold line i
      lines.add(Math.min(i + 1, a.length));
      j++;
    } else {
      lines.add(i + 1);
      i++;
    }
  }
  return [...lines].sort((x, y) => x - y);
}

// ---------------------------------------------------------------------------------------------------
// step.json
// ---------------------------------------------------------------------------------------------------

export function unsupported(rel, what) {
  return `${rel}: ${what} is not supported yet`;
}

export function checkKeys(value, allowed, notSupported, rel, where, errors) {
  for (const key of Object.keys(value)) {
    if (allowed.includes(key)) continue;
    errors.push(notSupported.includes(key) ? unsupported(rel, `"${where}${key}"`) : `${rel}: unknown key "${where}${key}"`);
  }
}

/** A whole number or an ordered [min, max] pair of whole numbers within [lo, hi]. */
export function checkRange(value, lo, hi, rel, name, errors) {
  const pair = Array.isArray(value) ? value : [value, value];
  if (pair.length !== 2 || !pair.every(isInt) || pair[0] > pair[1] || pair[0] < lo || pair[1] > hi) {
    errors.push(`${rel}: ${name} must be a whole number or a [min, max] pair within ${lo} to ${hi}`);
  }
}

function checkUnit(value, rel, name, errors) {
  if (typeof value !== "number" || !(value >= 0 && value <= 1)) errors.push(`${rel}: ${name} must be a number from 0 to 1`);
}

function checkPlot(plot, rel, where, errors, crops, { whole }) {
  if (!isObject(plot)) {
    errors.push(`${rel}: ${where} must be an object`);
    return;
  }
  checkKeys(plot, PLOT_KEYS, NOT_SUPPORTED_PLOT, rel, `${where}.`, errors);
  if (whole) {
    for (const key of ["width", "height"]) {
      if (plot[key] === undefined) errors.push(`${rel}: ${where}.${key} is required`);
    }
  }
  if (plot.width !== undefined) checkRange(plot.width, 1, MAX_FIELD_WIDTH, rel, `${where}.width`, errors);
  if (plot.height !== undefined) checkRange(plot.height, 1, MAX_FIELD_HEIGHT, rel, `${where}.height`, errors);
  if (plot.crops !== undefined) {
    const spec = plot.crops;
    if (!isObject(spec)) {
      errors.push(`${rel}: ${where}.crops must be an object {density, kinds, ripe}`);
    } else {
      checkKeys(spec, CROPS_KEYS, [], rel, `${where}.crops.`, errors);
      checkUnit(spec.density, rel, `${where}.crops.density`, errors);
      checkUnit(spec.ripe, rel, `${where}.crops.ripe`, errors);
      if (!Array.isArray(spec.kinds) || spec.kinds.length === 0 || !spec.kinds.every((kind) => crops.has(kind))) {
        errors.push(`${rel}: ${where}.crops.kinds must list crops the engine knows: ${[...crops].join(", ")}`);
      }
    }
  }
  if (plot.files !== undefined) checkFiles(plot.files, rel, `${where}.files`, errors);
  if (plot.moisture !== undefined) checkRange(plot.moisture, 0, MAX_MOISTURE, rel, `${where}.moisture`, errors);
  if (plot.moistureReadings !== undefined) {
    const spec = plot.moistureReadings;
    if (!isObject(spec)) {
      errors.push(`${rel}: ${where}.moistureReadings must be an object {length, min, max}`);
    } else {
      checkKeys(spec, READINGS_KEYS, [], rel, `${where}.moistureReadings.`, errors);
      checkRange(spec.length, 1, MAX_FIELD_WIDTH, rel, `${where}.moistureReadings.length`, errors);
      checkRange([spec.min, spec.max], 0, MAX_MOISTURE, rel, `${where}.moistureReadings.min and max`, errors);
    }
  }
}

/** plot.files (docs/content/files.md): {"name.txt": ["line", ...]} or {"name.txt": {"oneOf": [["line"], ["line"]]}}. */
const FILE_NAME = /^[A-Za-z0-9_-]+(\.[A-Za-z0-9]+)?$/;
export function checkFiles(files, rel, where, errors, { oneOf = true } = {}) {
  if (!isObject(files) || Object.keys(files).length === 0) {
    errors.push(`${rel}: ${where} must be an object of file names to lines`);
    return;
  }
  const lineList = (list) => Array.isArray(list) && list.every((line) => typeof line === "string" && !line.includes("\n"));
  for (const [name, value] of Object.entries(files)) {
    if (!FILE_NAME.test(name) || name.length > 40) errors.push(`${rel}: ${where}.${name} is not a plain file name such as harvest.txt`);
    const ok = lineList(value) || (oneOf && isObject(value) && Object.keys(value).join() === "oneOf" && Array.isArray(value.oneOf) && value.oneOf.length > 0 && value.oneOf.every(lineList));
    if (!ok) errors.push(`${rel}: ${where}.${name} must be a list of lines, or {"oneOf": [list of lines, ...]}`);
  }
}

function checkArgSpec(arg, kind, rel, where, errors) {
  if (!isObject(arg)) {
    errors.push(`${rel}: ${where} must be an object with a kind`);
    return;
  }
  if (NOT_SUPPORTED_ARG_KINDS.includes(arg.kind)) {
    errors.push(unsupported(rel, `${where}.kind "${arg.kind}"`));
    return;
  }
  if (arg.kind !== kind) {
    errors.push(`${rel}: ${where}.kind must be "${kind}" to match params`);
    return;
  }
  const allowed = { int: ["kind", "min", "max"], boolean: ["kind"], String: ["kind", "pool"], "int[]": ["kind", "length", "min", "max"], "int[][]": ["kind", "rows", "cols", "min", "max"] }[kind];
  checkKeys(arg, allowed, [], rel, `${where}.`, errors);
  if (kind === "int" || kind === "int[]" || kind === "int[][]") checkRange([arg.min, arg.max], -1_000_000, 1_000_000, rel, `${where}.min and max`, errors);
  if (kind === "String" && (!Array.isArray(arg.pool) || arg.pool.length === 0 || !arg.pool.every((item) => typeof item === "string" && item.length <= 40))) {
    errors.push(`${rel}: ${where}.pool must list 1 or more strings of at most 40 characters`);
  }
  if (kind === "int[]") checkRange(arg.length, 0, 32, rel, `${where}.length`, errors);
  if (kind === "int[][]") {
    checkRange(arg.rows, 1, 16, rel, `${where}.rows`, errors);
    checkRange(arg.cols, 1, 16, rel, `${where}.cols`, errors);
  }
}

export function literalOfKind(value, kind) {
  switch (kind) {
    case "int":
      return isInt(value);
    case "boolean":
      return typeof value === "boolean";
    case "String":
      return typeof value === "string";
    case "int[]":
      return Array.isArray(value) && value.every(isInt);
    case "int[][]":
      return Array.isArray(value) && value.every((row) => Array.isArray(row) && row.every(isInt));
    default:
      return false;
  }
}

function checkCall(call, wrapper, rel, errors) {
  if (!isObject(call)) {
    errors.push(`${rel}: cases.call must be {"run": true} or a method call`);
    return null;
  }
  checkKeys(call, CALL_KEYS, [], rel, "cases.call.", errors);
  if (call.run === true) {
    for (const key of ["method", "params", "returns", "args"]) {
      if (call[key] !== undefined) errors.push(`${rel}: cases.call.${key} does not go with "run": true`);
    }
    return { run: true, params: [] };
  }
  if (call.run !== undefined) {
    errors.push(`${rel}: cases.call.run is true or absent`);
    return null;
  }
  if (typeof call.method !== "string" || !IDENTIFIER.test(call.method)) errors.push(`${rel}: cases.call.method must be a Java method name`);
  if (wrapper !== "none") errors.push(`${rel}: a step that calls a method needs wrapper "none"`);
  if (!Array.isArray(call.params)) {
    errors.push(`${rel}: cases.call.params must be a list of parameter types`);
    return null;
  }
  call.params.forEach((type, index) => {
    if (NOT_SUPPORTED_ARG_KINDS.includes(type)) errors.push(unsupported(rel, `cases.call.params[${index}] "${type}"`));
    else if (!ARG_KINDS.includes(type)) errors.push(`${rel}: cases.call.params[${index}] must be one of ${ARG_KINDS.join(", ")}`);
  });
  if (!RETURN_TYPES.includes(call.returns)) errors.push(`${rel}: cases.call.returns must be one of ${RETURN_TYPES.join(", ")}`);
  if (!Array.isArray(call.args) || call.args.length !== call.params.length) {
    errors.push(`${rel}: cases.call.args must hold one spec per param`);
  } else {
    call.args.forEach((arg, index) => checkArgSpec(arg, call.params[index], rel, `cases.call.args[${index}]`, errors));
  }
  return { run: false, params: call.params };
}

function checkCases(cases, step, rel, crops, errors) {
  if (!isObject(cases)) {
    errors.push(`${rel}: cases must be an object {call, plot, tickLimit?, pinned?}`);
    return;
  }
  checkKeys(cases, CASES_KEYS, [], rel, "cases.", errors);
  const call = checkCall(cases.call, step.wrapper, rel, errors);
  if (cases.plot === undefined) errors.push(`${rel}: cases.plot is required (width and height at least)`);
  else checkPlot(cases.plot, rel, "cases.plot", errors, crops, { whole: true });
  if (cases.tickLimit !== undefined && !(isInt(cases.tickLimit) && cases.tickLimit >= 1 && cases.tickLimit <= 5000)) {
    errors.push(`${rel}: cases.tickLimit must be a whole number from 1 to 5000`);
  }
  if (cases.pinned !== undefined) {
    if (!isObject(cases.pinned)) {
      errors.push(`${rel}: cases.pinned must be an object keyed by case index "1" or "2"`);
      return;
    }
    for (const [index, pin] of Object.entries(cases.pinned)) {
      const where = `cases.pinned["${index}"]`;
      // Case 0 is the fixed visible case. A Fix step may pin it, so the replay shows its bug; in every other step it is drawn and stays typical.
      if (!PINNED_INDEXES.includes(index) && !(index === "0" && step.kind === "fix")) {
        errors.push(`${rel}: ${where}: only cases 1 and 2 can be pinned; case 0 is the fixed visible case and stays typical (a Fix step may pin it, so the replay shows the bug)`);
        continue;
      }
      if (!isObject(pin)) {
        errors.push(`${rel}: ${where} must be an object {plot?, args?}`);
        continue;
      }
      checkKeys(pin, ["plot", "args"], [], rel, `${where}.`, errors);
      if (pin.plot !== undefined) checkPlot(pin.plot, rel, `${where}.plot`, errors, crops, { whole: false });
      if (pin.args !== undefined) {
        if (call === null || call.run || !Array.isArray(pin.args) || pin.args.length !== call.params.length) {
          errors.push(`${rel}: ${where}.args must hold one value per param of cases.call`);
        } else {
          pin.args.forEach((value, i) => {
            if (!literalOfKind(value, call.params[i])) errors.push(`${rel}: ${where}.args[${i}] must be a ${call.params[i]} value`);
          });
        }
      }
    }
  }
}

/**
 * Checks step.json's shape (the schema); returns errors prefixed with rel. ctx: {key, concept, crops} where key is
 * the step folder's name, concept the concept folder's code and crops the set of crop names the engine knows.
 */
export function validateStep(step, rel, ctx) {
  const errors = [];
  if (!isObject(step)) return [`${rel}: must be a JSON object`];
  checkKeys(step, STEP_KEYS, NOT_SUPPORTED_TOP, rel, "", errors);
  for (const key of STEP_REQUIRED) {
    if (step[key] === undefined) errors.push(`${rel}: missing key "${key}"`);
  }
  const kind = kindOfKey(ctx.key);
  if (!SERVER_KINDS.includes(step.kind) || step.kind !== kind) errors.push(`${rel}: kind must be "${kind}", the step folder's kind (tweak, fix or write)`);
  if (step.id !== stepIdOf(ctx.concept, ctx.key)) errors.push(`${rel}: id must be "${stepIdOf(ctx.concept, ctx.key)}" (concept code, slash, step folder)`);
  if (step.concept !== ctx.concept) errors.push(`${rel}: concept must equal its concept folder "${ctx.concept}"`);
  if (!isText(step.title)) errors.push(`${rel}: title must be text`);
  if (step.wrapper !== "strategy-body" && step.wrapper !== "none") errors.push(`${rel}: wrapper must be "strategy-body" or "none"`);
  if (!isText(step.goal)) errors.push(`${rel}: goal must be text`);
  if (!Array.isArray(step.hints) || !step.hints.every(isText)) errors.push(`${rel}: hints must be a list of text`);
  if (kind === "fix") {
    if (!isText(step.symptom)) errors.push(`${rel}: a fix step needs a symptom, the one line shown when the bug is still there`);
    if (!Array.isArray(step.bugLines) || !step.bugLines.every((line) => isInt(line) && line >= 1)) errors.push(`${rel}: a fix step needs bugLines, a list of line numbers`);
  } else {
    for (const key of ["symptom", "bugLines"]) {
      if (step[key] !== undefined && step[key] !== null) errors.push(`${rel}: ${key} belongs to fix steps only`);
    }
  }
  if (step.maxLines !== undefined && step.maxLines !== null) {
    if (kind !== "write") errors.push(`${rel}: maxLines belongs to write steps only`);
    else if (!(isInt(step.maxLines) && step.maxLines >= 1 && step.maxLines <= MAX_WRITE_LINES)) errors.push(`${rel}: maxLines must be 1 to ${MAX_WRITE_LINES}`);
  }
  if (step.features !== undefined) {
    if (!Array.isArray(step.features) || !step.features.every((id) => typeof id === "string" && FEATURE_ID.test(id)) || new Set(step.features).size !== step.features.length) {
      errors.push(`${rel}: features must list distinct feature ids such as java.arraylist`);
    }
  }
  if (step.compare !== undefined) {
    if (!isObject(step.compare)) {
      errors.push(`${rel}: compare must be an object`);
    } else {
      checkKeys(step.compare, COMPARE_KEYS, NOT_SUPPORTED_COMPARE, rel, "compare.", errors);
      if (step.compare.ops !== undefined && !OPS_MODES.includes(step.compare.ops)) errors.push(`${rel}: compare.ops must be ${OPS_MODES.join(", ")}`);
      for (const key of ["position", "ticks"]) {
        if (step.compare[key] !== undefined && typeof step.compare[key] !== "boolean") errors.push(`${rel}: compare.${key} must be true or false`);
      }
    }
  }
  if (step.fakes !== undefined) {
    const valid =
      Array.isArray(step.fakes) &&
      step.fakes.every((fake) => isObject(fake) && Object.keys(fake).every((key) => key === "name" || key === "why" || key === "fails") && typeof fake.name === "string" && KEBAB.test(fake.name) && isText(fake.why) && FAKE_FAILS.includes(fake.fails));
    if (!valid) errors.push(`${rel}: fakes must list {name, why, fails} with a kebab-case name and fails one of ${FAKE_FAILS.join(", ")}`);
    else if (new Set(step.fakes.map((fake) => fake.name)).size !== step.fakes.length) errors.push(`${rel}: fakes lists a name twice`);
  }
  if (step.cases !== undefined) checkCases(step.cases, step, rel, ctx.crops, errors);
  return errors;
}

/** The 2 practice questions of a topic (not part of the lesson): a new Predict, then a new Fill, on the same idea with other numbers. */
export const PRACTICE_KEYS = ["predict-2", "fill-2"];

/** concept.json: {code, steps, practice?} with code the folder's name, steps one of the walks and practice, when present, the 2 practice keys. */
export function validateConcept(concept, rel, folder) {
  const errors = [];
  if (!isObject(concept)) return [`${rel}: must be a JSON object`];
  for (const key of Object.keys(concept)) {
    if (key !== "code" && key !== "steps" && key !== "practice") errors.push(`${rel}: unknown key "${key}"`);
  }
  if (concept.practice !== undefined && JSON.stringify(concept.practice) !== JSON.stringify(PRACTICE_KEYS)) {
    errors.push(`${rel}: practice must be ${JSON.stringify(PRACTICE_KEYS)} (a new Predict, then a new Fill; they are not part of the lesson's steps)`);
  }
  if (typeof concept.code !== "string" || !IB_CODE.test(concept.code) || concept.code !== folder) errors.push(`${rel}: code must be the IB code "${folder}", the folder's name`);
  const walk = Array.isArray(concept.steps) ? JSON.stringify(concept.steps) : null;
  if (walk === null || !CONCEPT_WALKS.some((allowed) => JSON.stringify(allowed) === walk)) {
    errors.push(`${rel}: steps must be one of the walks ${CONCEPT_WALKS.map((allowed) => allowed.join(", ")).join(" | ")}`);
  }
  return errors;
}

// ---------------------------------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------------------------------

/** The .java files of one program folder: [{name, raw}] (CRLF kept as read). */
export function readFolder(root, rel, wrapper, errors) {
  const dir = join(root, rel);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    errors.push(`${rel}/ is missing`);
    return [];
  }
  const files = [];
  for (const entry of entries(dir)) {
    if (!entry.isFile() || !PLAYER_FILE.test(entry.name)) {
      errors.push(`${rel}/${entry.name}: a program folder holds only .java files named like Strategy.java`);
      continue;
    }
    files.push({ name: entry.name, raw: readFileSync(join(dir, entry.name), "utf8") });
  }
  if (files.length === 0) errors.push(`${rel}/ holds no .java file`);
  if (wrapper === "strategy-body" && (files.length !== 1 || files[0].name !== STRATEGY_FILE)) errors.push(`${rel}/ must hold only ${STRATEGY_FILE} (wrapper strategy-body)`);
  return files;
}

/**
 * A folder's files as a marked program: {files: [{name, text, raw}], region: {file, ...} | null}. At most one file
 * holds the region.
 */
function parseProgram(kind, folderFiles, rel, errors) {
  const files = [];
  let region = null;
  for (const file of folderFiles) {
    const parsed = parseMarked(kind, file.raw, `${rel}/${file.name}`, errors);
    files.push({ name: file.name, text: parsed.text, raw: file.raw });
    if (parsed.region !== null) {
      if (region !== null) errors.push(`${rel}: only one file holds the edit region`);
      else region = { file: file.name, ...parsed.region };
    }
  }
  return { files, region };
}

/** Whether a program is the scaffold outside its region (same files, same text, same prefix and suffix). */
function sameOutsideRegion(scaffold, program, rel, label, errors) {
  const names = (list) => list.files.map((file) => file.name).join(",");
  if (names(scaffold) !== names(program)) {
    errors.push(`${rel}: ${label} must have the scaffold's files (${names(scaffold)})`);
    return;
  }
  const regionFile = scaffold.region?.file ?? null;
  if (program.region?.file !== regionFile) {
    errors.push(`${rel}: ${label} must mark its edit in ${regionFile ?? "no file"}, as the scaffold does`);
    return;
  }
  for (const file of scaffold.files) {
    if (file.name === regionFile) {
      if (program.region.prefix !== scaffold.region.prefix || program.region.suffix !== scaffold.region.suffix) {
        errors.push(`${rel}/${file.name}: ${label} must equal the scaffold outside the marked edit (the read-only part)`);
      }
    } else if (program.files.find((other) => other.name === file.name).text !== file.text) {
      errors.push(`${rel}/${file.name}: ${label} must equal the scaffold (the whole file is read-only)`);
    }
  }
}

export function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/**
 * Loads one island's concepts and server-run steps. objectives is the whole curriculum in catalog order (each with
 * island, spec and featuresUnlocked); crops is the set of crop names (not NONE). Returns {concepts, steps}.
 */
export function loadIslandSteps(root, island, objectives, crops, errors) {
  const base = `content/islands/${island.id}/concepts`;
  const concepts = [];
  const steps = [];
  for (const entry of entries(join(root, base))) {
    const folderRel = `${base}/${entry.name}`;
    if (!entry.isDirectory()) {
      errors.push(`${folderRel}: expected a concept folder named with its IB code, such as B2.3.1`);
      continue;
    }
    const conceptRel = `${folderRel}/concept.json`;
    const data = readJson(root, conceptRel, errors);
    if (data === undefined) continue;
    const problems = validateConcept(data, conceptRel, entry.name);
    errors.push(...problems);
    if (problems.length > 0) continue;
    const gate = objectives.find((objective) => objective.spec.ib.primary === data.code);
    if (gate === undefined) {
      errors.push(`${conceptRel}: no objective has ib.primary ${data.code}, so the concept has no gate challenge`);
      continue;
    }
    if (gate.island !== island.id) {
      errors.push(`${conceptRel}: the gate challenge ${gate.id} of ${data.code} is on ${gate.island}; put the concept under that island`);
      continue;
    }
    concepts.push({ code: data.code, island: island.id, steps: data.steps.map((key) => stepIdOf(data.code, key)), ...(data.practice === undefined ? {} : { practice: data.practice.map((key) => stepIdOf(data.code, key)) }) });
    const present = entries(join(root, folderRel, "steps"));
    for (const folder of present) {
      if (!data.steps.includes(folder.name) && !(data.practice ?? []).includes(folder.name)) errors.push(`${folderRel}/steps/${folder.name}/: not listed in concept.json's steps`);
    }
    for (const key of data.steps.filter((name) => SERVER_KINDS.includes(kindOfKey(name)))) {
      const step = loadStep(root, island, folderRel, data.code, key, gate, crops, errors);
      if (step !== undefined) steps.push(step);
    }
  }
  return { concepts, steps };
}

function loadStep(root, island, conceptRel, code, key, gate, crops, errors) {
  const rel = `${conceptRel}/steps/${key}`;
  if (!existsSync(join(root, rel))) {
    errors.push(`${rel}/: missing (concept.json lists the server-run step ${key})`);
    return undefined;
  }
  const specRel = `${rel}/step.json`;
  const spec = readJson(root, specRel, errors);
  if (spec === undefined) return undefined;
  const problems = validateStep(spec, specRel, { key, concept: code, crops });
  errors.push(...problems);
  if (problems.length > 0) return undefined;
  const kind = spec.kind;
  const before = errors.length;
  const scaffold = parseProgram(kind, readFolder(root, `${rel}/scaffold`, spec.wrapper, errors), `${rel}/scaffold`, errors);
  const reference = parseProgram(kind, readFolder(root, `${rel}/reference`, spec.wrapper, errors), `${rel}/reference`, errors);
  if (kind !== "fix" && scaffold.region === null && errors.length === before) errors.push(`${rel}/scaffold: a ${kind} step marks its edit (${kind === "tweak" ? `${OPEN_INLINE}token${CLOSE_INLINE}` : `${OPEN_LINE} ... ${CLOSE_LINE}`})`);
  const variants = [];
  const fakes = [];
  for (const [folder, target] of [["variants", variants], ["fakes", fakes]]) {
    for (const entry of entries(join(root, rel, folder))) {
      if (!entry.isDirectory() || !KEBAB.test(entry.name)) {
        errors.push(`${rel}/${folder}/${entry.name}: expected a folder named with lowercase words joined by hyphens`);
        continue;
      }
      const programRel = `${rel}/${folder}/${entry.name}`;
      target.push({ name: entry.name, ...parseProgram(kind, readFolder(root, programRel, spec.wrapper, errors), programRel, errors) });
    }
  }
  const listed = (spec.fakes ?? []).map((fake) => fake.name);
  for (const name of listed) {
    if (!fakes.some((fake) => fake.name === name)) errors.push(`${specRel}: fakes lists ${name}, but fakes/${name}/ is missing`);
  }
  for (const fake of fakes) {
    if (!listed.includes(fake.name)) errors.push(`${rel}/fakes/${fake.name}/: not listed in step.json's fakes`);
  }
  if (errors.length > before) return undefined;
  for (const fake of fakes) {
    const entry = spec.fakes.find((item) => item.name === fake.name);
    fake.why = entry.why;
    fake.fails = entry.fails;
  }
  if (kind !== "fix") {
    sameOutsideRegion(scaffold, reference, `${rel}/reference`, "the reference", errors);
    for (const variant of variants) sameOutsideRegion(scaffold, variant, `${rel}/variants/${variant.name}`, `variant ${variant.name}`, errors);
    for (const fake of fakes) sameOutsideRegion(scaffold, fake, `${rel}/fakes/${fake.name}`, `fake ${fake.name}`, errors);
  } else {
    const names = (list) => list.files.map((file) => file.name).join(",");
    if (names(scaffold) !== names(reference)) errors.push(`${rel}/reference: must have the scaffold's files (${names(scaffold)})`);
  }
  const featuresUnlocked = [...new Set([...gate.featuresUnlocked, ...(spec.features ?? [])])].sort();
  const raw = {
    spec,
    scaffold: scaffold.files.map((file) => [file.name, file.raw]),
    reference: reference.files.map((file) => [file.name, file.raw]),
    variants: variants.map((variant) => [variant.name, variant.files.map((file) => [file.name, file.raw])]),
    fakes: fakes.map((fake) => [fake.name, fake.files.map((file) => [file.name, file.raw])]),
  };
  return {
    id: spec.id,
    key,
    kind,
    concept: code,
    island: island.id,
    islandName: island.data.name,
    dir: rel,
    gate: gate.id,
    harnessId: harnessIdOf(spec.id),
    spec,
    featuresUnlocked,
    scaffold,
    reference,
    variants,
    fakes,
    contentHash: sha256(JSON.stringify(raw)),
  };
}

/** Problems across all steps: a harness id two steps share. */
export function crossStepProblems(steps) {
  const problems = [];
  const seen = new Map();
  for (const step of steps) {
    if (seen.has(step.harnessId)) problems.push(`${step.dir}/step.json: its harness id ${step.harnessId} is also ${seen.get(step.harnessId)}'s`);
    else seen.set(step.harnessId, step.id);
  }
  return problems;
}

// ---------------------------------------------------------------------------------------------------
// Generated forms (content:gen)
// ---------------------------------------------------------------------------------------------------

/** The catalog's entry for a server-run step: ids and a content hash, no text. */
export function stepCatalogEntry(step) {
  return { id: step.id, kind: step.kind, concept: step.concept, island: step.island, contentHash: step.contentHash };
}

function regionOut(step) {
  const region = step.scaffold.region;
  if (region === null) return { kind: "all" };
  return region.kind === "token"
    ? { file: region.file, kind: "token", line: region.line, column: region.column, length: region.length }
    : { file: region.file, kind: "lines", firstLine: region.firstLine, lastLine: region.lastLine };
}

/** The reference answer "Show me" reveals: the edit text, or the whole corrected files for a fix. */
function shownOf(step) {
  if (step.kind === "fix") return { files: step.reference.files.map((file) => ({ name: file.name, content: file.text })) };
  return { edit: step.reference.region.given };
}

/** What the browser needs to show a step (never the engine's case recipe). */
export function stepClientBody(step) {
  const { spec } = step;
  return {
    id: step.id,
    kind: step.kind,
    concept: step.concept,
    title: spec.title,
    goal: spec.goal,
    symptom: spec.symptom ?? null,
    hints: [...spec.hints],
    bugLines: spec.bugLines ?? null,
    wrapper: spec.wrapper,
    files: step.scaffold.files.map((file) => ({ name: file.name, content: file.text })),
    region: regionOut(step),
    shown: shownOf(step),
    // The size of the tiles the step runs on, the same key the browser-checked steps carry (lesson strip, the island stage).
    field: { width: widest(spec.cases.plot.width), height: widest(spec.cases.plot.height) },
  };
}

/** A plot size is a number or a [min, max] range the hidden cases draw from; the browser stands the tiles for the widest. */
const widest = (size) => (Array.isArray(size) ? size[1] : size);

/** The compact payload the engine reads (StepIndex.json): everything it needs to run the step, nothing it does not. */
export function stepEnginePayload(step) {
  const { spec } = step;
  const region = step.scaffold.region;
  return {
    id: step.id,
    harnessId: step.harnessId,
    kind: step.kind,
    wrapper: spec.wrapper,
    features: step.featuresUnlocked,
    compare: { ops: spec.compare?.ops ?? "equal", position: spec.compare?.position ?? false, ticks: spec.compare?.ticks ?? false },
    maxLines: step.kind === "write" ? (spec.maxLines ?? MAX_WRITE_LINES) : null,
    symptom: spec.symptom ?? null,
    cases: spec.cases,
    scaffold: {
      files: step.scaffold.files.map((file) => ({ name: file.name, text: file.text })),
      region: region === null ? null : { file: region.file, kind: region.kind, prefix: region.prefix, given: region.given, suffix: region.suffix },
    },
    reference: { files: step.reference.files.map((file) => ({ name: file.name, text: file.text })) },
  };
}
