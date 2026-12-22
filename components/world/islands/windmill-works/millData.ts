/**
 * What the Mill Floor shows for a method challenge's reply, from the engine's own data and nothing else (contract v2 `run.call`:
 * the method, its arguments and what it returned, as Java literals). Pure: no three.
 *
 * Every Windmill Works run is one call and one `end` frame; the engine sends no steps in between (no run boundaries, job ticks,
 * ring steps or loop turns). So the floor shows the arguments as the call passed them, then what the method returned, and never
 * a step between. A call the floor cannot show (text too long for the tape, a number too big for a plate, a method with no part
 * on the floor) gets a quiet floor; the results board already shows the call and what it returned.
 *
 * Fit rules, in one place:
 * - tape: 14 sacks of at most 4 different letters; plates: 7, each a run of 1 to 9 of one of those letters.
 * - lane: 8 job sacks of 1 to 6 blocks; a wait tag of 0 to 12 blocks (one block a minute).
 * - ring: any whole key turns the 26-letter ring.
 * - hatch: a boolean verdict (a text result leaves the slip unmarked).
 * - post: a gauge sweep over whole numbers (the needle runs min to max of the numbers on show); the thermometer column takes 0 to 40 degrees.
 */
import type { IslandReply } from "@/components/world/host/islandScene";

export const TAPE_MAX = 14;
export const PLATES_MAX = 7;
export const LANE_MAX = 8;
export const JOB_MAX = 6;
export const WAIT_MAX = 12;
export const RUN_MAX = 9;
export const SACK_LETTERS = 4;
export const COLUMN_MAX_DEGREES = 40;

export type SackKey = "flour" | "hay" | "barley" | "sail_indigo";
const SACK_ORDER: ReadonlyArray<SackKey> = ["flour", "hay", "barley", "sail_indigo"];

export interface Run {
  readonly n: number;
  readonly letter: string;
}

export type Verdict = "caught" | "passed" | null;

export type MillPlan =
  | {
      readonly kind: "tape";
      /** The unpacked text as letters when it fits the 14 sacks; null: the tape stays empty. */
      readonly letters: ReadonlyArray<string> | null;
      /** The packed text's runs when they fit the 7 plates; null: the rail stays empty. */
      readonly runs: ReadonlyArray<Run> | null;
      /** Which sack colour each letter takes. */
      readonly colours: Readonly<Record<string, SackKey>>;
    }
  | {
      readonly kind: "lane";
      /** Job lengths in minutes, one sack each. */
      readonly jobs: ReadonlyArray<number>;
      /** Wait (or finish) minutes per job, shown as a tag when all fit; null: no tags. */
      readonly tags: ReadonlyArray<number> | null;
    }
  | { readonly kind: "ring"; readonly steps: number }
  | { readonly kind: "hatch"; readonly verdict: Verdict }
  | {
      readonly kind: "post";
      readonly mode: "governor" | "thermostat";
      /** The gauge needle's readings in the order the call's data gives them; `target` is the green mark. */
      readonly readings: ReadonlyArray<number>;
      readonly target: number | null;
      /** The thermometer's column readings in degrees (thermostat only); empty: the column is hidden. */
      readonly degrees: ReadonlyArray<number>;
      /** The mode the call returned (thermostat `mode`): 0 hold, 1 heater, 2 vent; null otherwise. */
      readonly modeResult: number | null;
    }
  | { readonly kind: "none"; readonly why: string };

// ------------------------------------------------------------------------------------------------ Java literals

/** A Java string literal as its text, or null. */
export function parseString(literal: string | null | undefined): string | null {
  if (literal === null || literal === undefined) return null;
  const t = literal.trim();
  if (t.length < 2 || !t.startsWith('"') || !t.endsWith('"')) return null;
  let out = "";
  for (let at = 1; at < t.length - 1; at += 1) {
    const ch = t[at];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    at += 1;
    const esc = t[at];
    out += esc === "n" ? "\n" : esc === "t" ? "\t" : esc;
  }
  return out;
}

/** An int or long literal as a number, or null. */
export function parseInteger(literal: string | null | undefined): number | null {
  if (literal === null || literal === undefined) return null;
  const t = literal.trim().replace(/[lL]$/, "");
  return /^-?\d+$/.test(t) ? Number(t) : null;
}

/** An int[] literal such as `{3, 1}` (or `[3, 1]`) as numbers, or null. */
export function parseIntArray(literal: string | null | undefined): number[] | null {
  if (literal === null || literal === undefined) return null;
  const t = literal.trim();
  const inner = t.startsWith("{") && t.endsWith("}") ? t.slice(1, -1) : t.startsWith("[") && t.endsWith("]") ? t.slice(1, -1) : null;
  if (inner === null) return null;
  if (inner.trim() === "") return [];
  const out: number[] = [];
  for (const part of inner.split(",")) {
    const n = parseInteger(part);
    if (n === null) return null;
    out.push(n);
  }
  return out;
}

export function parseBoolean(literal: string | null | undefined): boolean | null {
  if (literal === null || literal === undefined) return null;
  const t = literal.trim();
  return t === "true" ? true : t === "false" ? false : null;
}

/** A run-length text such as "3B7W8P6B" as runs, or null when it is not one (a letter without its length, a length of 0). */
export function parseRuns(packed: string): Run[] | null {
  const runs: Run[] = [];
  const pattern = /(\d+)([A-Za-z])/y;
  let at = 0;
  while (at < packed.length) {
    pattern.lastIndex = at;
    const m = pattern.exec(packed);
    if (m === null) return null;
    const n = Number(m[1]);
    if (n < 1) return null;
    runs.push({ n, letter: m[2] });
    at = pattern.lastIndex;
  }
  return runs;
}

// ------------------------------------------------------------------------------------------------ the plans

function colourOf(letters: Iterable<string>): Record<string, SackKey> | null {
  const colours: Record<string, SackKey> = {};
  let next = 0;
  for (const letter of letters) {
    if (colours[letter] !== undefined) continue;
    if (next >= SACK_LETTERS) return null;
    colours[letter] = SACK_ORDER[next];
    next += 1;
  }
  return colours;
}

function planTape(plain: string | null, packed: string | null): MillPlan {
  if (plain === null && packed === null) return { kind: "none", why: "the text did not come back as text" };
  const runs = packed === null ? null : parseRuns(packed);
  const runsFit = runs !== null && runs.length <= PLATES_MAX && runs.every((r) => r.n <= RUN_MAX);
  const lettersFit = plain !== null && plain.length >= 1 && plain.length <= TAPE_MAX && /^[A-Za-z]+$/.test(plain);
  const source = [...(lettersFit ? (plain as string) : ""), ...(runsFit ? (runs as Run[]).map((r) => r.letter) : [])];
  const colours = colourOf(source);
  if (colours === null || (!lettersFit && !runsFit)) return { kind: "none", why: "the sacks and plates do not fit the tape (14 sacks, 7 plates of 9, 4 letters)" };
  return { kind: "tape", letters: lettersFit ? [...(plain as string)] : null, runs: runsFit ? runs : null, colours };
}

const fitsJobs = (jobs: ReadonlyArray<number>): boolean => jobs.length >= 1 && jobs.length <= LANE_MAX && jobs.every((v) => Number.isInteger(v) && v >= 1 && v <= JOB_MAX);

function planLane(jobs: number[] | null, tags: number[] | null): MillPlan {
  if (jobs === null || !fitsJobs(jobs)) return { kind: "none", why: "the jobs do not fit the lane (8 sacks of 1 to 6 minutes)" };
  const tagsFit = tags !== null && tags.length === jobs.length && tags.every((v) => Number.isInteger(v) && v >= 0 && v <= WAIT_MAX);
  return { kind: "lane", jobs, tags: tagsFit ? tags : null };
}

/** `true` means the sieve caught the input for these checkers; `false` means it let it through. For the two "is it good" checks it is the other way round. */
const CAUGHT_WHEN_TRUE: ReadonlySet<string> = new Set(["injection", "script", "weakPassword"]);
const PASSED_WHEN_TRUE: ReadonlySet<string> = new Set(["validName", "strongPassword"]);

export function verdictOf(method: string, returned: string | null | undefined): Verdict {
  const b = parseBoolean(returned);
  if (b === null) return null;
  if (CAUGHT_WHEN_TRUE.has(method)) return b ? "caught" : "passed";
  if (PASSED_WHEN_TRUE.has(method)) return b ? "passed" : "caught";
  return null;
}

const finite = (values: ReadonlyArray<number | null>): values is number[] => values.every((v) => v !== null && Number.isFinite(v));

export function planMill(reply: IslandReply): MillPlan {
  const call = reply.call ?? null;
  if (call === null) return { kind: "none", why: "the run has no visible call" };
  const { method, args, returned } = call;
  switch (method) {
    case "compress":
      return planTape(parseString(args[0]), parseString(returned));
    case "expand":
      return planTape(parseString(returned), parseString(args[0]));
    case "fcfsWait":
    case "roundRobinFinish":
      return planLane(parseIntArray(args[0]), parseIntArray(returned));
    case "priorityOrder":
      return planLane(parseIntArray(args[0]), null);
    case "lock":
    case "unlock": {
      const key = parseInteger(args[1]);
      if (key === null) return { kind: "none", why: "the key is not a whole number" };
      return { kind: "ring", steps: method === "lock" ? key : -key };
    }
    case "injection":
    case "script":
    case "weakPassword":
    case "validName":
    case "strongPassword":
    case "escape":
      return { kind: "hatch", verdict: verdictOf(method, returned) };
    case "correction": {
      const speed = parseInteger(args[0]);
      const target = parseInteger(args[1]);
      const fix = parseInteger(returned);
      if (!finite([speed, target, fix])) return { kind: "none", why: "the speeds are not whole numbers" };
      return { kind: "post", mode: "governor", readings: [speed as number, (speed as number) + (fix as number)], target, degrees: [], modeResult: null };
    }
    case "govern": {
      const speed = parseInteger(args[0]);
      const target = parseInteger(args[1]);
      const speeds = parseIntArray(returned);
      if (speed === null || target === null || speeds === null) return { kind: "none", why: "the speeds are not whole numbers" };
      return { kind: "post", mode: "governor", readings: [speed, ...speeds], target, degrees: [], modeResult: null };
    }
    case "mode": {
      const temperature = parseInteger(args[0]);
      const result = parseInteger(returned);
      if (temperature === null || result === null || result < 0 || result > 2) return { kind: "none", why: "the temperature or the mode is not a whole number" };
      return { kind: "post", mode: "thermostat", readings: [], target: null, degrees: temperature >= 0 && temperature <= COLUMN_MAX_DEGREES ? [temperature] : [], modeResult: result };
    }
    case "simulate": {
      const start = parseInteger(args[0]);
      const temps = parseIntArray(returned);
      if (start === null || temps === null) return { kind: "none", why: "the temperatures are not whole numbers" };
      const all = [start, ...temps];
      const fits = all.every((v) => v >= 0 && v <= COLUMN_MAX_DEGREES);
      return { kind: "post", mode: "thermostat", readings: [], target: null, degrees: fits ? all : [], modeResult: null };
    }
    default:
      return { kind: "none", why: `${method} has no part on the Mill Floor` };
  }
}

/** The gauge position 0..1 of a reading, over the numbers on show (and the green target, when there is one). */
export function gaugePosition(value: number, readings: ReadonlyArray<number>, target: number | null): number {
  const all = target === null ? readings : [...readings, target];
  const low = Math.min(...all);
  const high = Math.max(...all);
  if (high === low) return 0.5;
  const pad = (high - low) * 0.15;
  return Math.min(1, Math.max(0, (value - (low - pad)) / (high - low + 2 * pad)));
}

/** The column's height in blocks for a temperature (the tube is 6 blocks tall). */
export function columnBlocks(degrees: number): number {
  return Math.max(0.3, Math.min(5.8, (degrees / COLUMN_MAX_DEGREES) * 6));
}
