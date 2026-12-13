/**
 * Windmill Works placeholder landmark (brief step 4): two of Home Farm's windmills, smaller, either side of
 * a mill house, all north of the field. Simple primitives where the final art will stand (ruling 2026-12-12).
 */
import { NORTH_STRIP, boxFootprint, roofFootprint, type BoxSpec, type Footprint, type RoofSpec } from "@/components/world/islands/base/layout";
import { windmillFootprints, type WindmillSpec } from "@/components/world/islands/home-farm/layout";

const SMALL_WINDMILL = { riseRadius: 1, riseHeight: 0.5, towerWidth: 0.9, towerHeight: 2.6, bladeLength: 1.4, bladeWidth: 0.26 } as const;

export const WORKS_WINDMILLS: ReadonlyArray<WindmillSpec> = [
  { x: -4.6, z: NORTH_STRIP.z, ...SMALL_WINDMILL },
  { x: 4.2, z: NORTH_STRIP.z, ...SMALL_WINDMILL },
];

export const MILL_HOUSE: BoxSpec = { x: -0.6, y: 0.9, z: NORTH_STRIP.z, width: 4, height: 1.8, depth: 1.6 };

export const MILL_HOUSE_ROOF: RoofSpec = { x: MILL_HOUSE.x, y: MILL_HOUSE.height, z: NORTH_STRIP.z, length: 4.2, span: 1.8, height: 0.8 };

export const LANDMARK_FOOTPRINTS: ReadonlyArray<Footprint> = [
  ...WORKS_WINDMILLS.flatMap(windmillFootprints),
  boxFootprint(MILL_HOUSE),
  roofFootprint(MILL_HOUSE_ROOF),
];
