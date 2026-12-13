/**
 * What a run has done by each frame, for the screen and the world: crops harvested so far, the phase word for
 * the Run plank's tag, and the tile and `step` of every plant and harvest that changed a tile. Computed once
 * per run, so any frame index (a seek, a step, the end) reads in constant time and always agrees with the
 * frames, whichever way the clock got there.
 *
 * Contract (lib/runner/contract.ts, handoff 4): a plant or harvest frame's `d` holds the one tile it changed;
 * a harvest of an empty or unripe tile, and every move or scan, has `d` = {}. Shelf, ledger and unknown future
 * actions count as nothing here.
 */
import { START_INDEX } from "./farmModel";
import type { Frame } from "./types";

/** The sample's run phases (look-samples commit 6362a5d, shared/demo.js). Real runs have no "grow" moment. */
export const RUN_PHASE_WORDS = ["plant", "grow", "harvest", "win"] as const;
export type RunPhaseWord = (typeof RUN_PHASE_WORDS)[number];

const NO_PHASE = 0;
const PLANTING = 1;
const HARVESTING = 2;
const NOT_TAKEN = -1;

export interface RunTally {
  readonly frameCount: number;
  /** Crops harvested in frames 0..i. */
  readonly crops: Int32Array;
  /** After frame i: 0 no phase yet, 1 planting, 2 harvesting (the last plant or harvest that changed a tile). */
  readonly phase: Int8Array;
  /** For a frame that planted or harvested a tile: the tile's column and row; -1 otherwise. */
  readonly col: Int16Array;
  readonly row: Int16Array;
  /** The sample's `step` for that tile: a plant's column; a harvest's order in the drone's current row. -1 otherwise. */
  readonly step: Int16Array;
}

/** The tile a plant or harvest changed, as [column, row], or null when the frame changed none. */
function takenTile(frame: Frame): readonly [number, number] | null {
  if (frame.a !== "plant" && frame.a !== "harvest") return null;
  const keys = Object.keys(frame.d);
  if (keys.length === 0) return null;
  if (keys.length > 1) throw new RangeError(`a ${frame.a} frame changed ${keys.length} tiles; the contract allows one`);
  const [col, row] = keys[0].split(",").map(Number);
  if (!Number.isSafeInteger(col) || !Number.isSafeInteger(row)) throw new RangeError(`tile key "${keys[0]}" is not "x,y"`);
  return [col, row];
}

export function tallyRun(frames: ReadonlyArray<Frame>): RunTally {
  const n = frames.length;
  const tally: RunTally = {
    frameCount: n,
    crops: new Int32Array(n),
    phase: new Int8Array(n),
    col: new Int16Array(n).fill(NOT_TAKEN),
    row: new Int16Array(n).fill(NOT_TAKEN),
    step: new Int16Array(n).fill(NOT_TAKEN),
  };
  let crops = 0;
  let phase = NO_PHASE;
  let rowY = Number.NaN;
  let rowHarvests = 0;
  frames.forEach((frame, i) => {
    if (frame.y !== rowY) {
      rowY = frame.y;
      rowHarvests = 0;
    }
    const tile = takenTile(frame);
    if (tile !== null) {
      const harvest = frame.a === "harvest";
      phase = harvest ? HARVESTING : PLANTING;
      tally.col[i] = tile[0];
      tally.row[i] = tile[1];
      tally.step[i] = harvest ? rowHarvests : tile[0];
      if (harvest) {
        crops += 1;
        rowHarvests += 1;
      }
    }
    tally.crops[i] = crops;
    tally.phase[i] = phase;
  });
  return tally;
}

function checkIndex(tally: RunTally, index: number): void {
  if (!Number.isSafeInteger(index) || index < START_INDEX || index >= tally.frameCount) {
    throw new RangeError(`frame index ${index} is outside this run (${START_INDEX} to ${tally.frameCount - 1})`);
  }
}

/** Crops harvested by frame `index` (START_INDEX: before any frame). */
export function cropsAt(tally: RunTally, index: number): number {
  checkIndex(tally, index);
  return index === START_INDEX ? 0 : tally.crops[index];
}

/**
 * The phase word after frame `index`. At the run's last stored frame the replay is over: "win" when the run
 * passed, otherwise no word (null). Before the first plant or harvest there is no word either.
 */
export function phaseAt(tally: RunTally, index: number, passed: boolean | null): RunPhaseWord | null {
  checkIndex(tally, index);
  if (index === START_INDEX) return null;
  if (index === tally.frameCount - 1) return passed === true ? "win" : null;
  const code = tally.phase[index];
  if (code === PLANTING) return "plant";
  return code === HARVESTING ? "harvest" : null;
}
