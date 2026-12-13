/**
 * Archive Tower placeholder landmark (brief step 4): a tall round tower with a cone roof, north of the
 * field. Simple primitives where the final art will stand (ruling 2026-12-12).
 */
import { NORTH_STRIP, cylinderFootprint, type CylinderSpec, type Footprint } from "@/components/world/islands/base/layout";

const TOWER_X = 1.5;
const SEGMENTS = 16;

export const TOWER: CylinderSpec = { x: TOWER_X, y: 0, z: NORTH_STRIP.z, radiusTop: 0.85, radiusBottom: 0.9, height: 6.5, segments: SEGMENTS };

export const TOWER_ROOF: CylinderSpec = { x: TOWER_X, y: TOWER.height, z: NORTH_STRIP.z, radiusTop: 0, radiusBottom: 1, height: 1.6, segments: SEGMENTS };

export const LANDMARK_FOOTPRINTS: ReadonlyArray<Footprint> = [TOWER, TOWER_ROOF].map(cylinderFootprint);
