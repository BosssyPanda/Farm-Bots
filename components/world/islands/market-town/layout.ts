/**
 * Market Town placeholder landmark (brief step 4): three stalls with awnings and a crate pile, in the
 * strip north of the field. Simple primitives where the final art will stand (ruling 2026-12-12).
 */
import { NORTH_STRIP, boxFootprint, crateBoxes, type BoxSpec, type Footprint } from "@/components/world/islands/base/layout";

const STALL_XS = [-2.5, 0.5, 3.5] as const;
const COUNTER = { width: 2, height: 0.9, depth: 0.8, southShift: 0.2 } as const;
/** Posts stand at the counter's corners; the back pair is taller, so the awning slopes down to the front. */
const POST = { size: 0.08, halfSpanX: 0.95, halfSpanZ: 0.6, frontHeight: 2, backHeight: 2.3 } as const;
const AWNING = { width: 2.3, depth: 1.5, thickness: 0.06, centreHeight: 2.2, tiltRad: 0.2 } as const;
const CRATE_SIZE_M = 0.6;

export const STALL_COUNTERS: ReadonlyArray<BoxSpec> = STALL_XS.map((x) => ({
  x,
  y: COUNTER.height / 2,
  z: NORTH_STRIP.z + COUNTER.southShift,
  width: COUNTER.width,
  height: COUNTER.height,
  depth: COUNTER.depth,
}));

export const STALL_POSTS: ReadonlyArray<BoxSpec> = STALL_XS.flatMap((x) =>
  [-1, 1].flatMap((side) =>
    [-1, 1].map((frontBack) => {
      const height = frontBack > 0 ? POST.frontHeight : POST.backHeight;
      const z = NORTH_STRIP.z + frontBack * POST.halfSpanZ;
      return { x: x + side * POST.halfSpanX, y: height / 2, z, width: POST.size, height, depth: POST.size };
    }),
  ),
);

export const STALL_AWNINGS: ReadonlyArray<BoxSpec> = STALL_XS.map((x) => ({
  x,
  y: AWNING.centreHeight,
  z: NORTH_STRIP.z,
  width: AWNING.width,
  height: AWNING.thickness,
  depth: AWNING.depth,
  tiltX: AWNING.tiltRad,
}));

export const MARKET_CRATES: ReadonlyArray<BoxSpec> = crateBoxes(
  [
    [5.7, -7.3, 0, 0.1],
    [6.4, -7.35, 0, -0.08],
    [7.1, -7.25, 0, 0.05],
    [6.05, -6.65, 0, -0.12],
    [6.75, -6.65, 0, 0.1],
    [6.05, -7.3, 1, 0.2],
    [6.75, -7.3, 1, -0.15],
    [6.4, -7.3, 2, 0.05],
  ],
  CRATE_SIZE_M,
);

export const LANDMARK_FOOTPRINTS: ReadonlyArray<Footprint> = [...STALL_COUNTERS, ...STALL_POSTS, ...STALL_AWNINGS, ...MARKET_CRATES].map(boxFootprint);
