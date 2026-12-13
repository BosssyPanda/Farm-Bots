/**
 * Hedge Maze placeholder landmark (brief step 4): low hedge walls in a small fixed maze south of the field,
 * low enough to hide no tile from the default camera. One way in at the north-west, one way out at the
 * south-east, a serpentine between with two dead ends. Simple primitives (ruling 2026-12-12).
 */
import { boxFootprint, type BoxSpec, type Footprint } from "@/components/world/islands/base/layout";

const HEDGE = { height: 0.9, thickness: 0.35 } as const;

/** A hedge run from (x1, z1) to (x2, z2) along one axis, metres in island space. */
type HedgeRun = readonly [x1: number, z1: number, x2: number, z2: number];

const RUNS: ReadonlyArray<HedgeRun> = [
  [-4, 4.6, 5, 4.6],
  [-5, 7.6, 4, 7.6],
  [-5, 4.6, -5, 7.6],
  [5, 4.6, 5, 7.6],
  [-3, 4.6, -3, 6.6],
  [-1, 5.6, -1, 7.6],
  [1, 4.6, 1, 6.6],
  [3, 5.6, 3, 7.6],
  [-2, 6.6, -1, 6.6],
  [1, 5.6, 2, 5.6],
];

function hedgeBox([x1, z1, x2, z2]: HedgeRun): BoxSpec {
  return {
    x: (x1 + x2) / 2,
    y: HEDGE.height / 2,
    z: (z1 + z2) / 2,
    width: Math.abs(x2 - x1) + HEDGE.thickness,
    height: HEDGE.height,
    depth: Math.abs(z2 - z1) + HEDGE.thickness,
  };
}

export const HEDGES: ReadonlyArray<BoxSpec> = RUNS.map(hedgeBox);

export const LANDMARK_FOOTPRINTS: ReadonlyArray<Footprint> = HEDGES.map(boxFootprint);
