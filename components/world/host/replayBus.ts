/**
 * The replayed run as the look sample's bus events (look-samples commit 6362a5d, shared/demo.js), so the
 * ported world, its effects and its sound react to real runs unchanged. Pure: it reads a run's tally, never
 * the clock. The host emits `eventsBetween` only while the clock moves forward; a seek re-syncs the world from
 * the replay state instead of replaying events.
 *
 * Differences from the demo, by ruling or by the data:
 * - never `run:line` (founder: no moving highlight in normal runs);
 * - no `run:phase` "grow": real crops ripen tile by tile with the ticks, and the sample's grow reaction would
 *   ripen every planted tile at once;
 * - `count` keeps the demo's name `wheat` but counts every crop harvested this run.
 */
import { tileCenter, type FieldPlacement } from "@/components/world/cursor/pick";
import { START_INDEX } from "@/lib/sim/farmModel";
import type { RunPhaseWord, RunTally } from "@/lib/sim/runTally";

/** demo.js: run:win at +0.4 s after the last harvest, run:end at +9.4 s. */
export const WIN_TO_END_SECONDS = 9;

export type EmptyPayload = Readonly<Record<string, never>>;

/** demo.js's tile payload: the tile, its centre in metres, and the step (a plant's column picks the pluck's note). */
export interface TilePayload {
  readonly c: number;
  readonly r: number;
  readonly x: number;
  readonly z: number;
  readonly step: number;
}

export type BusEvent =
  | { readonly type: "run:start"; readonly payload: EmptyPayload }
  | { readonly type: "run:phase"; readonly payload: { readonly phase: RunPhaseWord } }
  | { readonly type: "tile:plant"; readonly payload: TilePayload }
  | { readonly type: "tile:harvest"; readonly payload: TilePayload }
  | { readonly type: "count"; readonly payload: { readonly wheat: number } }
  | { readonly type: "run:win"; readonly payload: EmptyPayload }
  | { readonly type: "run:end"; readonly payload: EmptyPayload };

export interface RunEnd {
  readonly now: ReadonlyArray<BusEvent>;
  /** For a passed run, run:end follows the celebration; the host schedules it. */
  readonly later: { readonly afterSeconds: number; readonly events: ReadonlyArray<BusEvent> } | null;
}

const EMPTY: EmptyPayload = Object.freeze({});
const PHASE_WORDS: Readonly<Record<number, RunPhaseWord>> = Object.freeze({ 1: "plant", 2: "harvest" });

/** A new run's replay starts: the world clears its field and the crops sign shows 0. */
export function runStartEvents(): ReadonlyArray<BusEvent> {
  return [
    { type: "run:start", payload: EMPTY },
    { type: "count", payload: { wheat: 0 } },
  ];
}

/** The replay reached its last frame. */
export function runEndEvents(passed: boolean): RunEnd {
  if (!passed) return { now: [{ type: "run:end", payload: EMPTY }], later: null };
  return {
    now: [
      { type: "run:phase", payload: { phase: "win" } },
      { type: "run:win", payload: EMPTY },
    ],
    later: { afterSeconds: WIN_TO_END_SECONDS, events: [{ type: "run:end", payload: EMPTY }] },
  };
}

function frameEvents(tally: RunTally, index: number, placement: FieldPlacement): BusEvent[] {
  const c = tally.col[index];
  if (c < 0) return [];
  const r = tally.row[index];
  const centre = tileCenter(placement, { x: c, y: r });
  const tile: TilePayload = { c, r, x: centre.x, z: centre.z, step: tally.step[index] };
  const phase = tally.phase[index];
  const before = index === 0 ? 0 : tally.phase[index - 1];
  const events: BusEvent[] = phase === before ? [] : [{ type: "run:phase", payload: { phase: PHASE_WORDS[phase] } }];
  if (PHASE_WORDS[phase] === "plant") return [...events, { type: "tile:plant", payload: tile }];
  return [...events, { type: "tile:harvest", payload: tile }, { type: "count", payload: { wheat: tally.crops[index] } }];
}

/** The events of frames fromIndex+1 .. toIndex, in order; the same whether the span is played at once or in parts. */
export function eventsBetween(tally: RunTally, fromIndex: number, toIndex: number, placement: FieldPlacement): ReadonlyArray<BusEvent> {
  const inRun = (index: number): boolean => Number.isSafeInteger(index) && index >= START_INDEX && index < tally.frameCount;
  if (!inRun(fromIndex) || !inRun(toIndex) || toIndex < fromIndex) {
    throw new RangeError(`frames ${fromIndex} to ${toIndex} are not a forward span of this run (${START_INDEX} to ${tally.frameCount - 1})`);
  }
  const events: BusEvent[] = [];
  for (let index = fromIndex + 1; index <= toIndex; index += 1) events.push(...frameEvents(tally, index, placement));
  return events;
}
