/**
 * Bossy's lines (AGENTS.md §6.5): event-keyed, at most one per BOSSY_LINE_INTERVAL_MS, and mirrored to a
 * screen-reader live region by the UI. Priority follows the state machine: cinematic > result/error >
 * frame action > pet > idle. Within the interval a line of equal or lower priority is dropped; a strictly
 * higher one is shown at once and starts a new interval, so a run result never waits behind a pet quip.
 */
import { create } from "zustand";

export const BOSSY_LINE_INTERVAL_MS = 8_000;

/** How many shown lines the store keeps, newest last. */
export const BOSSY_LINE_HISTORY = 20;

/** Highest first. `result` covers a run's result and its errors. */
export const BOSSY_PRIORITIES = ["cinematic", "result", "frame-action", "pet", "idle"] as const;
export type BossyLinePriority = (typeof BOSSY_PRIORITIES)[number];

export interface BossyLine {
  /** The event key, such as a frame action or a result status. */
  readonly id: string;
  readonly text: string;
  readonly priority: BossyLinePriority;
  /** When the event happened, in milliseconds on the caller's clock. */
  readonly at: number;
}

export type EmitResult = "shown" | "dropped";

export interface BossyState {
  readonly lines: ReadonlyArray<BossyLine>;
  readonly emit: (line: BossyLine) => EmitResult;
}

function rank(priority: BossyLinePriority): number {
  return BOSSY_PRIORITIES.length - BOSSY_PRIORITIES.indexOf(priority);
}

function checkLine(line: BossyLine, last: BossyLine | undefined): void {
  if (line.id.length === 0 || line.text.length === 0) throw new RangeError("a Bossy line needs an id and text");
  if (!BOSSY_PRIORITIES.includes(line.priority)) throw new RangeError(`priority "${line.priority}" is not known`);
  if (!Number.isFinite(line.at)) throw new RangeError(`line ${line.id} has no usable time`);
  if (last !== undefined && line.at < last.at) {
    throw new RangeError(`line ${line.id} at ${line.at} ms comes before the last shown line at ${last.at} ms`);
  }
}

/** Shows `line` unless a line of equal or higher priority was shown less than 8 s before it. */
export function emitBossyLine(line: BossyLine): EmitResult {
  const { lines } = useBossyStore.getState();
  const last = lines.at(-1);
  checkLine(line, last);
  const withinInterval = last !== undefined && line.at - last.at < BOSSY_LINE_INTERVAL_MS;
  if (withinInterval && rank(line.priority) <= rank(last.priority)) return "dropped";
  const shown: BossyLine = { id: line.id, text: line.text, priority: line.priority, at: line.at };
  useBossyStore.setState({ lines: [...lines, shown].slice(-BOSSY_LINE_HISTORY) });
  return "shown";
}

export function clearBossyLines(): void {
  useBossyStore.setState({ lines: [] });
}

export const useBossyStore = create<BossyState>()(() => ({
  lines: [],
  emit: emitBossyLine,
}));

export const selectBossyLines = (state: BossyState): ReadonlyArray<BossyLine> => state.lines;
export const selectLatestBossyLine = (state: BossyState): BossyLine | null => state.lines.at(-1) ?? null;
