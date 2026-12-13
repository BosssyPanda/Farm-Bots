import type { FarmModel } from "@/lib/sim/farmModel";
import { EMPTY_TILE, type Frame, type PlotSize, type TileState, type WatchValue } from "@/lib/sim/types";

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
 * Reference replay for the tests: an empty plot (contract handoff 1, rule 1), then each frame's
 * `d` and `w` merged in order (rule 3). Deliberately naive: no typed arrays, no snapshots.
 */
export function referenceReplay(frames: ReadonlyArray<Frame>, count: number, plot: PlotSize): PlainState {
  const tiles: TileState[] = Array.from({ length: plot.width * plot.height }, () => EMPTY_TILE);
  let watches: Record<string, WatchValue> = {};
  let tick = 0;
  let drone = { x: 0, y: 0 };
  for (const frame of frames.slice(0, count)) {
    tick = frame.t;
    drone = { x: frame.x, y: frame.y };
    for (const [key, tile] of Object.entries(frame.d)) tiles[tileIndex(key, plot)] = tile;
    watches = { ...watches, ...frame.w };
  }
  return { tick, drone, tiles, watches };
}

/** The state an end keyframe describes on its own: an empty plot plus every tile and watch it lists. */
export function keyframeState(end: Frame, plot: PlotSize): PlainState {
  return referenceReplay([end], 1, plot);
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
