/**
 * Bridge for the v1 scene: FarmModel state as v1's DerivedState (lib/animate.ts), so
 * components/IslandFarm.tsx can replay v2 frames until the M2 world scene replaces it. It goes with the
 * v1 scene.
 *
 * What v2 frames cannot give v1 (tests/world/legacy.test.ts pins the exact differences):
 * - drone.carrying: v2 frames carry no held crop, so it is always "NONE".
 * - resources: v2 frames carry no inventory, so it is always {}.
 * - a seeded FarmState (tiles, tick, resources): a v2 replay starts from the empty plot at tick 0.
 */
import type { CropStage, DerivedState, RenderTileState } from "@/lib/animate";
import { CROP_GROW_TICKS } from "@/lib/farmPalette";
import type { Action, Coord } from "@/lib/types";
import { START_INDEX, type FarmModel } from "./farmModel";
import type { Frame, TileState } from "./types";

/** v1 gives a crop it does not list 5 grow ticks (lib/animate.ts, stageForCrop). */
const DEFAULT_GROW_TICKS = 5;
const NO_CROP = "NONE";
/** v1's name for a read of the field, which v2 calls scan. */
const SCAN_REASON = "scan";
/** How v1 shows a watched value of null (v2: a null String); Java prints it the same way. */
const NULL_TEXT = "null";

const STEP_DIRECTIONS: Readonly<Record<string, string>> = {
  "1,0": "EAST",
  "-1,0": "WEST",
  "0,-1": "NORTH",
  "0,1": "SOUTH",
};

/** A frame v1 has no way to show. */
export class LegacyAdapterError extends Error {
  readonly frameIndex: number;

  constructor(message: string, frameIndex: number) {
    super(`frame ${frameIndex}: ${message}`);
    this.name = "LegacyAdapterError";
    this.frameIndex = frameIndex;
  }
}

/** The same rule as v1's private stageForCrop, minus the forced ripeness only seeded tiles had. */
function stageFor(crop: string, plantedTick: number, tick: number): CropStage {
  const growTicks = CROP_GROW_TICKS[crop] ?? DEFAULT_GROW_TICKS;
  const age = tick - plantedTick;
  if (age >= growTicks) return "ripe";
  if (age <= 0) return "planted";
  return "growing";
}

function moveAction(frames: ReadonlyArray<Frame>, index: number): Action {
  const frame = frames[index];
  const from: Coord = index === 0 ? [0, 0] : [frames[index - 1].x, frames[index - 1].y];
  const dir = STEP_DIRECTIONS[`${frame.x - from[0]},${frame.y - from[1]}`];
  if (dir === undefined) {
    throw new LegacyAdapterError(`a move from (${from[0]}, ${from[1]}) to (${frame.x}, ${frame.y}) is not one step`, index);
  }
  return { type: "move", dir, to: [frame.x, frame.y] };
}

function v1Action(model: FarmModel, index: number): Action | null {
  const frame = model.frames[index];
  const at: Coord = [frame.x, frame.y];
  if (frame.a === "move") return moveAction(model.frames, index);
  if (frame.a === "plant") {
    const planted: TileState | undefined = frame.d[`${frame.x},${frame.y}`];
    return { type: "plant", at, crop: planted?.crop ?? model.cropAt(frame.x, frame.y) };
  }
  if (frame.a === "harvest") return { type: "harvest", at, crop: model.replacedCrop(index) ?? NO_CROP };
  if (frame.a === "scan") return { type: "inspect", reason: SCAN_REASON, at };
  return null;
}

/** The action at the model's index; the end keyframe shows the action before it. */
function lastAction(model: FarmModel): Action | null {
  let index = model.index;
  while (index > START_INDEX && model.frames[index].a === "end") index -= 1;
  return index === START_INDEX ? null : v1Action(model, index);
}

function pathTo(model: FarmModel): Coord[] {
  const path: Coord[] = [[0, 0]];
  for (let index = 0; index <= model.index; index += 1) {
    const frame = model.frames[index];
    const last = path[path.length - 1];
    if (frame.a === "move" && (last[0] !== frame.x || last[1] !== frame.y)) path.push([frame.x, frame.y]);
  }
  return path;
}

function tilesOf(model: FarmModel): Pick<DerivedState, "planted" | "tileStates"> {
  const planted = new Map<string, string>();
  const tileStates = new Map<string, RenderTileState>();
  for (let y = 0; y < model.plot.height; y += 1) {
    for (let x = 0; x < model.plot.width; x += 1) {
      const tile = model.tileAt(x, y);
      if (tile.crop === NO_CROP) continue;
      const key = `${x},${y}`;
      const stage = stageFor(tile.crop, tile.plantedAt, model.tick);
      planted.set(key, tile.crop);
      tileStates.set(key, {
        crop: tile.crop,
        plantedTick: tile.plantedAt,
        ripe: stage === "ripe",
        moisture: tile.moisture,
        stage,
        action: "plant",
      });
    }
  }
  return { planted, tileStates };
}

/** The model's current state in v1's shape. Throws LegacyAdapterError for a move v1 cannot name. */
export function toDerivedState(model: FarmModel): DerivedState {
  const watch = Object.fromEntries(model.watches.map(([name, value]) => [name, value === null ? NULL_TEXT : value]));
  return {
    drone: { x: model.droneX, y: model.droneY, carrying: NO_CROP },
    ...tilesOf(model),
    tick: model.tick,
    watch,
    resources: {},
    lastAction: lastAction(model),
    path: pathTo(model),
  };
}
