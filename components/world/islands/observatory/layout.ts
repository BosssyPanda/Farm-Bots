/**
 * Observatory placeholder landmark (brief step 4): a round base, a dome and a telescope leaning north out of
 * it, north of the field. Simple primitives where the final art will stand (ruling 2026-12-12).
 */
import { NORTH_STRIP, boxFootprint, cylinderFootprint, type BoxSpec, type CylinderSpec, type Footprint } from "@/components/world/islands/base/layout";

const OBSERVATORY_X = 2;

export const OBSERVATORY_BASE: CylinderSpec = { x: OBSERVATORY_X, y: 0, z: NORTH_STRIP.z, radiusTop: 1, radiusBottom: 1, height: 1.6, segments: 20 };

/** A half sphere sitting on the base. */
export const DOME = { x: OBSERVATORY_X, y: OBSERVATORY_BASE.height, z: NORTH_STRIP.z, radius: 0.95, widthSegments: 20, heightSegments: 8 } as const;

/** The tube as a box of the same size, for its footprint: centred in the dome, leaning north by `tiltX`. */
export const TELESCOPE: BoxSpec = { x: OBSERVATORY_X, y: 2.35, z: -7.25, width: 0.24, height: 1.7, depth: 0.24, tiltX: -0.75 };

const DOME_FOOTPRINT: Footprint = { kind: "circle", x: DOME.x, z: DOME.z, radius: DOME.radius, height: DOME.y + DOME.radius };

export const LANDMARK_FOOTPRINTS: ReadonlyArray<Footprint> = [cylinderFootprint(OBSERVATORY_BASE), DOME_FOOTPRINT, boxFootprint(TELESCOPE)];
