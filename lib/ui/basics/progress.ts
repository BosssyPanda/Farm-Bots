/**
 * The Basics tutorial's own saved state, in browser storage beside the game save (never inside it): which step
 * the player is on, which steps they have done, and how it ended. It is what makes the way in work: Play opens
 * /basics until the tutorial is finished or skipped, leaving in the middle comes back to the same step, and
 * Home Farm greets a player who finished with the shorter hello and one who skipped with today's four lines.
 *
 * Pure functions over a small storage interface, so tests run without a browser. A stored value that will not
 * read is treated as no state at all (the player starts the tutorial again); it is never repaired silently into
 * a finished tutorial.
 */
import { STEP_COUNT } from "./size";

export const BASICS_KEY = "farmbots.basics.v1";
/** The game save's key (lib/save/types.ts SAVE_KEY; a test pins them equal): read here as plain text so /title stays small. */
export const SAVE_STORAGE_KEY = "farmbots.save.v2";

export type BasicsStatus = "new" | "started" | "done" | "skipped";

export interface BasicsState {
  readonly v: 1;
  readonly status: BasicsStatus;
  /** The step the player is on, 1 to STEP_COUNT. */
  readonly step: number;
  /** Steps whose try the player has done, ascending. */
  readonly done: readonly number[];
  /** What the stage hands from one step to the next (the farm name typed in step 6); null when there is nothing. */
  readonly carry: Readonly<Record<string, unknown>> | null;
}

export type StorageRead = Pick<Storage, "getItem">;
export type StorageWrite = Pick<Storage, "getItem" | "setItem">;

export const FRESH_STATE: BasicsState = Object.freeze({ v: 1, status: "new", step: 1, done: [], carry: null });

const STATUSES: readonly BasicsStatus[] = ["new", "started", "done", "skipped"];
/** The carry is a few words at most; anything bigger is not read. */
const CARRY_LIMIT = 400;

function isStep(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= STEP_COUNT;
}

function plainCarry(value: unknown): Readonly<Record<string, unknown>> | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return null;
  return JSON.stringify(value).length <= CARRY_LIMIT ? (value as Record<string, unknown>) : null;
}

/** The state in a stored text; null when the text is not a state of this version. */
export function parseBasicsState(text: string | null): BasicsState | null {
  if (text === null) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== "object" || parsed === null) return null;
    const { v, status, step, done, carry } = parsed as Record<string, unknown>;
    if (v !== 1 || !STATUSES.includes(status as BasicsStatus) || !isStep(step) || !Array.isArray(done)) return null;
    const steps = [...new Set(done.filter(isStep))].sort((a, b) => a - b);
    return { v: 1, status: status as BasicsStatus, step, done: steps, carry: plainCarry(carry) };
  } catch {
    return null;
  }
}

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The stored state, or a fresh one when there is none or it will not read. */
export function readBasicsState(storage: StorageRead | null = browserStorage()): BasicsState {
  try {
    return parseBasicsState(storage?.getItem(BASICS_KEY) ?? null) ?? FRESH_STATE;
  } catch {
    return FRESH_STATE;
  }
}

/** Stores the state; false when the storage refuses (blocked, full): the tutorial then works for this visit only. */
export function writeBasicsState(state: BasicsState, storage: Pick<Storage, "setItem"> | null = browserStorage()): boolean {
  try {
    if (storage === null) return false;
    storage.setItem(BASICS_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

// ---- transitions (pure)

/** The tutorial is open: a new one becomes started; a finished or skipped one stays as it ended. */
export function opened(state: BasicsState): BasicsState {
  return state.status === "new" ? { ...state, status: "started" } : state;
}

/** The player is on `step` (1 to STEP_COUNT). */
export function visit(state: BasicsState, step: number): BasicsState {
  if (!isStep(step)) throw new RangeError(`Basics has no step ${step}`);
  return { ...state, step };
}

/** The player did the try of `step`. */
export function tried(state: BasicsState, step: number): BasicsState {
  if (!isStep(step) || state.done.includes(step)) return state;
  return { ...state, done: [...state.done, step].sort((a, b) => a - b) };
}

export function withCarry(state: BasicsState, carry: Readonly<Record<string, unknown>> | null): BasicsState {
  return { ...state, carry: carry === null ? null : plainCarry(carry) };
}

/** Basics on the title or the map: again from step 1, with the tries to do again; how it ended before stays. */
export function restarted(state: BasicsState): BasicsState {
  return opened({ ...state, step: 1, done: [], carry: null });
}

/** To the islands after the last step: finished for good. */
export function finished(state: BasicsState): BasicsState {
  return { ...state, status: "done" };
}

/** Skip: skipped, unless the player already finished it once. */
export function skipped(state: BasicsState): BasicsState {
  return state.status === "done" ? state : { ...state, status: "skipped" };
}

/** Next is lit when the current step's try is done. */
export function canGoNext(state: BasicsState): boolean {
  return state.done.includes(state.step);
}

export function isLastStep(state: BasicsState): boolean {
  return state.step === STEP_COUNT;
}

// ---- the way in

/**
 * True when the game save already holds progress: a challenge tried or passed, or a lesson step recorded. Read
 * from the save's text with no save code, so the title screen stays small. A save that will not read is treated as
 * progress (the player has been here before; the map explains the save), never as a new player.
 */
export function hasSaveProgress(storage: StorageRead | null = browserStorage()): boolean {
  let text: string | null;
  try {
    text = storage?.getItem(SAVE_STORAGE_KEY) ?? null;
  } catch {
    return false;
  }
  if (text === null) return false;
  try {
    const save: unknown = JSON.parse(text);
    if (typeof save !== "object" || save === null) return true;
    const { progress, steps } = save as { progress?: { objectives?: unknown }; steps?: { records?: unknown } };
    const count = (value: unknown): number => (typeof value === "object" && value !== null ? Object.keys(value).length : 0);
    return count(progress?.objectives) > 0 || count(steps?.records) > 0;
  } catch {
    return true;
  }
}

export const TUTORIAL_HREF = "/basics";
export const MAP_HREF = "/map";
/** Basics on the title and the map: step 1 again. */
export const RESTART_HREF = "/basics?step=1";

/** Where Play goes: the tutorial until it is finished or skipped, for a player with no game progress; else the map. */
export function playTarget(storage: StorageRead | null = browserStorage()): typeof TUTORIAL_HREF | typeof MAP_HREF {
  const { status } = readBasicsState(storage);
  if (status === "done" || status === "skipped") return MAP_HREF;
  return hasSaveProgress(storage) ? MAP_HREF : TUTORIAL_HREF;
}

/** The step a visit to /basics opens on: the address's ?step= when it is a step, else where the player left. */
export function startStep(search: string, state: BasicsState): number {
  const value = new URLSearchParams(search).get("step");
  if (value !== null && /^\d+$/.test(value) && isStep(Number(value))) return Number(value);
  return state.step;
}
