import type { FarmModel } from "@/lib/sim/farmModel";
import { EMPTY_TILE, emptyStart, type Frame, type PlotSize, type StartFrame, type TileState, type WatchValue } from "@/lib/sim/types";

/** A replay state as plain data, so FarmModel can be compared with an independent fold. */
export interface PlainState {
  readonly tick: number;
  readonly drone: { readonly x: number; readonly y: number };
  readonly tiles: ReadonlyArray<TileState>;
  readonly watches: Readonly<Record<string, WatchValue>>;
}

function tileIndex(key: string, plot: PlotSize): number {
  const [x, y] = key.split(",").map(Number);
  return y * plot.width + x;
}

/**
 * Reference replay for the tests: the start frame (M1 step 6: its plot, drone and non-empty tiles), then
 * each frame's `d` and `w` merged in order (handoff rule 3). Deliberately naive: no typed arrays, no snapshots.
 */
export function referenceFromStart(start: StartFrame, frames: ReadonlyArray<Frame>, count: number): PlainState {
  const tiles: TileState[] = Array.from({ length: start.width * start.height }, () => EMPTY_TILE);
  for (const [key, tile] of Object.entries(start.d)) tiles[tileIndex(key, start)] = tile;
  let watches: Record<string, WatchValue> = {};
  let tick = 0;
  let drone = { x: start.x, y: start.y };
  for (const frame of frames.slice(0, count)) {
    tick = frame.t;
    drone = { x: frame.x, y: frame.y };
    for (const [key, tile] of Object.entries(frame.d)) tiles[tileIndex(key, start)] = tile;
    watches = { ...watches, ...frame.w };
  }
  return { tick, drone, tiles, watches };
}

/** The reference replay from an empty plot (contract handoff 1, rule 1). */
export function referenceReplay(frames: ReadonlyArray<Frame>, count: number, plot: PlotSize): PlainState {
  return referenceFromStart(emptyStart(plot), frames, count);
}

/** The state an end keyframe describes on top of a start: the start's tiles plus every tile and watch it lists. */
export function keyframeFromStart(start: StartFrame, end: Frame): PlainState {
  return referenceFromStart(start, [end], 1);
}

/** The state an end keyframe describes on its own: an empty plot plus every tile and watch it lists. */
export function keyframeState(end: Frame, plot: PlotSize): PlainState {
  return keyframeFromStart(emptyStart(plot), end);
}

/** FarmModel's current state as plain data. */
export function stateOf(model: FarmModel): PlainState {
  const view = model.view();
  return {
    tick: view.tick,
    drone: { x: view.drone.x, y: view.drone.y },
    tiles: view.tiles.map((tile) => ({ crop: tile.crop, plantedAt: tile.plantedAt, moisture: tile.moisture })),
    watches: Object.fromEntries(view.watches),
  };
}

/** A small deterministic generator (LCG) for repeatable pseudo-random seek targets. */
export function seekTargets(count: number, frameCount: number, seed: number): number[] {
  const targets: number[] = [];
  let state = seed >>> 0;
  for (let i = 0; i < count; i += 1) {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    targets.push((state % (frameCount + 1)) - 1);
  }
  return targets;
}
