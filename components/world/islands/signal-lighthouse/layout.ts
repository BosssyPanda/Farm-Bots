/**
 * Signal Lighthouse placeholder landmark (brief step 4): a tapered lighthouse with its lamp, north of the
 * field. Simple primitives where the final art will stand (ruling 2026-12-12).
 */
import { NORTH_STRIP, cylinderFootprint, type CylinderSpec, type Footprint } from "@/components/world/islands/base/layout";

const LIGHTHOUSE_X = 5.5;
const BODY_SEGMENTS = 16;
const TOP_SEGMENTS = 12;

export const LIGHTHOUSE_BODY: CylinderSpec = {
  x: LIGHTHOUSE_X,
  y: 0,
  z: NORTH_STRIP.z,
  radiusTop: 0.6,
  radiusBottom: 1,
  height: 5,
  segments: BODY_SEGMENTS,
};

export const LIGHTHOUSE_LAMP: CylinderSpec = {
  x: LIGHTHOUSE_X,
  y: LIGHTHOUSE_BODY.height,
  z: NORTH_STRIP.z,
  radiusTop: 0.42,
  radiusBottom: 0.42,
  height: 0.6,
  segments: TOP_SEGMENTS,
};

export const LIGHTHOUSE_CAP: CylinderSpec = {
  x: LIGHTHOUSE_X,
  y: LIGHTHOUSE_LAMP.y + LIGHTHOUSE_LAMP.height,
  z: NORTH_STRIP.z,
  radiusTop: 0,
  radiusBottom: 0.55,
  height: 0.45,
  segments: TOP_SEGMENTS,
};

export const LANDMARK_FOOTPRINTS: ReadonlyArray<Footprint> = [LIGHTHOUSE_BODY, LIGHTHOUSE_LAMP, LIGHTHOUSE_CAP].map(cylinderFootprint);
