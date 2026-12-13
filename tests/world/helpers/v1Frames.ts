import { isDeepStrictEqual } from "node:util";
import type { DerivedState } from "@/lib/animate";
import { CROP_NAMES, EMPTY_TILE, type CropName, type Frame, type TileState, type WatchValue } from "@/lib/sim/types";
import type { Frame as V1Frame } from "@/lib/types";

const V1_TO_V2_ACTION = { move: "move", plant: "plant", harvest: "harvest", inspect: "scan" } as const;

function cropOf(name: string): CropName {
  const crop = CROP_NAMES.find((known) => known === name);
  if (crop === undefined) throw new Error(`v1 crop ${name} has no v2 name`);
  return crop;
}

function tileDelta(frame: V1Frame): Record<string, TileState> {
  const action = frame.action;
  if (action.type === "plant") {
    return { [`${action.at[0]},${action.at[1]}`]: { crop: cropOf(action.crop), plantedAt: frame.tick, moisture: 0 } };
  }
  if (action.type === "harvest") return { [`${action.at[0]},${action.at[1]}`]: EMPTY_TILE };
  return {};
}

/** v1 replaces the watch map wholesale; v2 sends changed values only and cannot drop a name. */
function watchDelta(
  previous: Readonly<Record<string, WatchValue>>,
  next: Readonly<Record<string, WatchValue>> | undefined,
): Record<string, WatchValue> {
  if (next === undefined) return {};
  const dropped = Object.keys(previous).filter((name) => !(name in next));
  if (dropped.length > 0) throw new Error(`v1 frame drops watches ${dropped.join(", ")}: v2 cannot express that`);
  return Object.fromEntries(Object.entries(next).filter(([name, value]) => previous[name] !== value));
}

/** Converts a v1 frame stream to v2 frames: what the v2 engine would send for the same run. No end frame. */
export function toV2Frames(frames: ReadonlyArray<V1Frame>): Frame[] {
  let watches: Readonly<Record<string, WatchValue>> = {};
  return frames.map((frame): Frame => {
    const w = watchDelta(watches, frame.watch);
    watches = { ...watches, ...w };
    return {
      t: frame.tick,
      a: V1_TO_V2_ACTION[frame.action.type],
      x: frame.drone.x,
      y: frame.drone.y,
      d: tileDelta(frame),
      w,
    };
  });
}

function mapDiffs<V>(
  field: string,
  expected: ReadonlyMap<string, V>,
  actual: ReadonlyMap<string, V>,
  same: (a: V, b: V) => boolean,
): string[] {
  const keys = new Set([...expected.keys(), ...actual.keys()]);
  return [...keys].flatMap((key) => {
    const a = expected.get(key);
    const b = actual.get(key);
    return a !== undefined && b !== undefined && same(a, b) ? [] : [`${field}[${JSON.stringify(key)}]`];
  });
}

function recordDiffs(field: string, expected: Readonly<Record<string, unknown>>, actual: Readonly<Record<string, unknown>>): string[] {
  const keys = new Set([...Object.keys(expected), ...Object.keys(actual)]);
  return [...keys].filter((key) => !Object.is(expected[key], actual[key])).map((key) => `${field}.${key}`);
}

/** Field-by-field differences between two DerivedStates, as sorted paths such as `tileStates["0,0"]`. */
export function diffDerived(expected: DerivedState, actual: DerivedState): string[] {
  return [
    ...recordDiffs("drone", { ...expected.drone }, { ...actual.drone }),
    ...mapDiffs("planted", expected.planted, actual.planted, (a, b) => a === b),
    ...mapDiffs("tileStates", expected.tileStates, actual.tileStates, isDeepStrictEqual),
    ...(expected.tick === actual.tick ? [] : ["tick"]),
    ...recordDiffs("watch", expected.watch, actual.watch),
    ...recordDiffs("resources", expected.resources, actual.resources),
    ...(isDeepStrictEqual(expected.lastAction, actual.lastAction) ? [] : ["lastAction"]),
    ...(isDeepStrictEqual(expected.path, actual.path) ? [] : ["path"]),
  ].sort();
}
