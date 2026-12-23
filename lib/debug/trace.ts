/*
 * Step by step (running code line by line): the trace the engine sends back for a debug run, and what the screen
 * reads from it. The wire names are fixed with the engine half ($S/orders/runner-border.md); pure, no React, no I/O.
 *
 *   Step = { f, l, d, m, k, v?, r?, t?, g?, e?, i }   one step per executed line
 *   state at step n = the sum of the `v` parts of the steps of the same call, up to n
 */

export type StepKind = "set" | "test" | "call" | "return" | "end" | "stop";

export interface StepVar {
  readonly n: string;
  readonly to: string;
  /** Left out when the variable is new. */
  readonly was?: string;
}

export interface StepRead {
  readonly q: string;
  readonly a: string;
}

export interface StepTest {
  readonly q: string;
  readonly as: string;
  readonly a: boolean;
}

/** One executed line. `i` is the index of the last frame of run.frames that has happened after this step (-1 before the first). */
export interface DebugStep {
  readonly f: number;
  readonly l: number;
  readonly d: number;
  readonly m: string;
  readonly k: StepKind;
  readonly v?: ReadonlyArray<StepVar>;
  readonly r?: ReadonlyArray<StepRead>;
  readonly t?: StepTest;
  readonly g?: string;
  readonly e?: string;
  /** Variables that no longer exist at this step (a block ended and took them with it). */
  readonly x?: ReadonlyArray<string>;
  readonly i: number;
}

export interface DebugTrace {
  readonly steps: ReadonlyArray<DebugStep>;
  /** true when a limit (20,000 steps, 10 s or 1.5 MB) cut the trace short. */
  readonly more: boolean;
}

const KINDS: ReadonlyArray<StepKind> = ["set", "test", "call", "return", "end", "stop"];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isInt(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value);
}

function strings(value: unknown, keys: ReadonlyArray<string>, optional: ReadonlyArray<string> = []): boolean {
  if (!isRecord(value)) return false;
  return keys.every((key) => typeof value[key] === "string") && optional.every((key) => value[key] === undefined || typeof value[key] === "string");
}

function stepOf(raw: unknown): DebugStep | null {
  if (!isRecord(raw)) return null;
  const { f, l, d, m, k, i } = raw;
  if (!isInt(f) || f < 0 || !isInt(l) || l < 1 || !isInt(d) || d < 0 || typeof m !== "string" || !isInt(i) || i < -1) return null;
  if (typeof k !== "string" || !(KINDS as ReadonlyArray<string>).includes(k)) return null;
  if (raw.v !== undefined && !(Array.isArray(raw.v) && raw.v.every((entry) => strings(entry, ["n", "to"], ["was"])))) return null;
  if (raw.r !== undefined && !(Array.isArray(raw.r) && raw.r.every((entry) => strings(entry, ["q", "a"])))) return null;
  if (raw.t !== undefined && !(isRecord(raw.t) && strings(raw.t, ["q", "as"]) && typeof raw.t.a === "boolean")) return null;
  if (raw.g !== undefined && typeof raw.g !== "string") return null;
  if (raw.e !== undefined && typeof raw.e !== "string") return null;
  if (raw.x !== undefined && !(Array.isArray(raw.x) && raw.x.every((name) => typeof name === "string"))) return null;
  return raw as unknown as DebugStep;
}

/** Reads the reply's `trace`; null when it is missing or not the agreed shape (the screen then says so, it never guesses). */
export function parseTrace(raw: unknown): DebugTrace | null {
  if (!isRecord(raw) || !Array.isArray(raw.steps) || typeof raw.more !== "boolean" || raw.steps.length === 0) return null;
  const steps: DebugStep[] = [];
  for (const entry of raw.steps) {
    const step = stepOf(entry);
    if (step === null) return null;
    steps.push(step);
  }
  return { steps, more: raw.more };
}

/** One variable of the call a step is in, as it stands after that step. */
export interface StandingVar {
  readonly n: string;
  readonly to: string;
  /** Set when this very step changed it. */
  readonly changed: boolean;
  readonly was: string | null;
}

interface Frame {
  readonly m: string;
  readonly vars: Map<string, string>;
  ended: boolean;
}

/**
 * The variables of the call that step `n` is in, as they stand after step `n`, in the order they first got a value.
 * A call is the run of steps at one depth with the same method; a return ends it, so the next call of the same method
 * (recursion, a method called twice) starts clean.
 */
export function varsAt(steps: ReadonlyArray<DebugStep>, n: number): ReadonlyArray<StandingVar> {
  if (steps.length === 0) return [];
  const last = Math.min(Math.max(n, 0), steps.length - 1);
  const stack: Frame[] = [];
  for (let at = 0; at <= last; at += 1) {
    const step = steps[at];
    if (step === undefined) break;
    while (stack.length > step.d + 1) stack.pop();
    const top = stack[step.d];
    if (top !== undefined && (top.m !== step.m || top.ended)) stack.pop();
    while (stack.length <= step.d) stack.push({ m: step.m, vars: new Map(), ended: false });
    const frame = stack[step.d];
    if (frame === undefined) break;
    for (const gone of step.x ?? []) frame.vars.delete(gone);
    for (const change of step.v ?? []) frame.vars.set(change.n, change.to);
    if (step.k === "return") frame.ended = true;
  }
  const frame = stack[steps[last]?.d ?? 0];
  if (frame === undefined) return [];
  const current = steps[last];
  const changes = new Map((current?.v ?? []).map((change) => [change.n, change]));
  return [...frame.vars].map(([name, value]) => {
    const change = changes.get(name);
    return { n: name, to: value, changed: change !== undefined, was: change?.was ?? null };
  });
}

/** The identifiers a line of code mentions (a word starting with a letter or _, not a number). */
export function wordsOf(line: string): ReadonlySet<string> {
  return new Set(line.match(/[A-Za-z_][A-Za-z0-9_]*/g) ?? []);
}

export interface Tags {
  /** The tags to hang beside the lit line: the changed ones first, then the ones the line reads; at most 3. */
  readonly tags: ReadonlyArray<StandingVar>;
  /** Every other variable of the call, for the quiet row. */
  readonly rest: ReadonlyArray<StandingVar>;
}

export const MAX_TAGS = 3;

/** Which variables get a paper tag on this line (the ones it changes or mentions) and which go to the quiet row. */
export function tagsFor(vars: ReadonlyArray<StandingVar>, lineText: string): Tags {
  const words = wordsOf(lineText);
  const mentioned = vars.filter((v) => !v.changed && words.has(v.n));
  const first = [...vars.filter((v) => v.changed), ...mentioned];
  const tags = first.slice(0, MAX_TAGS);
  const rest = vars.filter((v) => !tags.includes(v));
  return { tags, rest };
}

/** The frame the field shows at step `n` (clamped into the run's frames; -1 is the start of the run). */
export function frameAt(steps: ReadonlyArray<DebugStep>, n: number, frameCount: number): number {
  const step = steps[Math.min(Math.max(n, 0), steps.length - 1)];
  if (step === undefined) return -1;
  return Math.max(-1, Math.min(step.i, frameCount - 1));
}

/** What stands above Bossy at this step ("reads 8"): the answer of his scanner on the line, or null when the line read nothing. */
export function readsAt(step: DebugStep): string | null {
  for (const answer of step.r ?? []) {
    if (/\.scan\s*\(/.test(answer.q) && answer.a !== "" && answer.a !== "void") return answer.a;
  }
  return null;
}
