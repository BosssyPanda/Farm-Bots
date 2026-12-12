/**
 * Clockwork Workshop placeholder landmark (brief step 4): a workshop block and one large gear standing
 * on its teeth, both north of the field. Simple primitives where the final art will stand (ruling 2026-12-12).
 */
import { NORTH_STRIP, boxFootprint, type BoxSpec, type Footprint } from "@/components/world/islands/base/layout";

export const WORKSHOP: BoxSpec = { x: -2, y: 1.2, z: NORTH_STRIP.z, width: 5, height: 2.4, depth: 1.8 };

/** An upright gear facing south (its axle runs north-south), standing on its lowest tooth. */
export const GEAR = { x: 2.6, y: 1.5, z: NORTH_STRIP.z, radius: 1.2, thickness: 0.25, teeth: 12, toothSize: 0.34, segments: 24 } as const;

/** Teeth sink this far into the rim, so gear and teeth read as one piece. */
const TOOTH_OVERLAP_M = 0.05;
const TOOTH_CENTRE_RADIUS = GEAR.radius + GEAR.toothSize / 2 - TOOTH_OVERLAP_M;

/** Each tooth's radial side points outward: a box's +y turned by `rollZ = angle - 90°`. */
export const GEAR_TEETH: ReadonlyArray<BoxSpec> = Array.from({ length: GEAR.teeth }, (_, tooth) => {
  const angle = (tooth / GEAR.teeth) * Math.PI * 2;
  return {
    x: GEAR.x + TOOTH_CENTRE_RADIUS * Math.cos(angle),
    y: GEAR.y + TOOTH_CENTRE_RADIUS * Math.sin(angle),
    z: GEAR.z,
    width: GEAR.toothSize,
    height: GEAR.toothSize,
    depth: GEAR.thickness,
    rollZ: angle - Math.PI / 2,
  };
});

const GEAR_BODY: Footprint = { kind: "rect", x: GEAR.x, z: GEAR.z, width: 2 * GEAR.radius, depth: GEAR.thickness, height: GEAR.y + GEAR.radius };

export const LANDMARK_FOOTPRINTS: ReadonlyArray<Footprint> = [boxFootprint(WORKSHOP), GEAR_BODY, ...GEAR_TEETH.map(boxFootprint)];
