/**
 * Harbor Warehouse placeholder landmark (brief step 4): a long warehouse and stacked crates north of the
 * field, and a pier running into a water basin south of it (low, so it hides no tile). Simple primitives
 * where the final art will stand (ruling 2026-12-12).
 */
import { NORTH_STRIP, boxFootprint, crateBoxes, roofFootprint, type BoxSpec, type Footprint, type RoofSpec } from "@/components/world/islands/base/layout";

const CRATE_SIZE_M = 0.6;

export const WAREHOUSE: BoxSpec = { x: -1.5, y: 1.1, z: NORTH_STRIP.z, width: 9, height: 2.2, depth: 1.8 };

export const WAREHOUSE_ROOF: RoofSpec = { x: WAREHOUSE.x, y: WAREHOUSE.height, z: NORTH_STRIP.z, length: 9.2, span: 2, height: 0.9 };

/** A sheet of water a few centimetres deep in the south strip. */
export const BASIN: BoxSpec = { x: 1, y: 0.015, z: 6.2, width: 7, height: 0.03, depth: 2.8 };

/** The pier starts on the grass and runs out over the basin. */
export const PIER: BoxSpec = { x: 1, y: 0.1, z: 5.4, width: 1, height: 0.12, depth: 2.4 };

export const HARBOR_CRATES: ReadonlyArray<BoxSpec> = crateBoxes(
  [
    [4.9, -7.3, 0, 0.05],
    [5.6, -7.3, 0, -0.1],
    [6.3, -7.25, 0, 0.08],
    [7, -7.3, 0, -0.05],
    [5.25, -6.6, 0, 0.12],
    [5.95, -6.62, 0, -0.06],
    [5.25, -7.3, 1, -0.1],
    [5.95, -7.28, 1, 0.1],
    [6.65, -7.27, 1, -0.04],
    [5.6, -7.3, 2, 0.06],
  ],
  CRATE_SIZE_M,
);

export const LANDMARK_FOOTPRINTS: ReadonlyArray<Footprint> = [
  ...[WAREHOUSE, BASIN, PIER, ...HARBOR_CRATES].map(boxFootprint),
  roofFootprint(WAREHOUSE_ROOF),
];
