/**
 * Placeholder crop shapes (breadth-first ruling 2026-12-08: simple shapes): wheat a cone, corn a tall
 * cylinder, pumpkin a sphere, carrot a small cone. Each geometry stands on y = 0, so an instance's
 * scale grows the crop up out of the soil. The Blender crop models replace them.
 */
import { ConeGeometry, CylinderGeometry, SphereGeometry, type BufferGeometry } from "three";
import { WORLD_COLORS } from "@/components/world/palette";
import type { GrowingCrop } from "@/lib/sim/crops";

export interface CropShape {
  /** Height in metres when ripe (instance scale 1). */
  readonly height: number;
  readonly color: string;
}

export const CROP_SHAPES: Readonly<Record<GrowingCrop, CropShape>> = Object.freeze({
  WHEAT: { height: 0.8, color: WORLD_COLORS.wheat },
  CORN: { height: 1.3, color: WORLD_COLORS.corn },
  PUMPKIN: { height: 0.6, color: WORLD_COLORS.pumpkin },
  CARROT: { height: 0.4, color: WORLD_COLORS.carrot },
  // Stand-in shape and colour: the Sunflower's look is the founder's call and not decided yet.
  SUNFLOWER: { height: 1.0, color: WORLD_COLORS.corn },
  // Stand-ins for the five later crops (looks not decided yet).
  BERRY: { height: 0.5, color: WORLD_COLORS.pumpkin },
  PETAL: { height: 0.6, color: WORLD_COLORS.wheat },
  MELON: { height: 0.5, color: WORLD_COLORS.grass },
  CLOVER: { height: 0.2, color: WORLD_COLORS.grass },
  GOURD: { height: 0.7, color: WORLD_COLORS.pumpkin },
});

const RADIAL_SEGMENTS = 8;
const PUMPKIN_SEGMENTS = { width: 12, height: 8 } as const;

const BUILDERS: Readonly<Record<GrowingCrop, () => BufferGeometry>> = {
  WHEAT: () => new ConeGeometry(0.32, CROP_SHAPES.WHEAT.height, RADIAL_SEGMENTS),
  CORN: () => new CylinderGeometry(0.14, 0.14, CROP_SHAPES.CORN.height, RADIAL_SEGMENTS),
  PUMPKIN: () => new SphereGeometry(CROP_SHAPES.PUMPKIN.height / 2, PUMPKIN_SEGMENTS.width, PUMPKIN_SEGMENTS.height),
  CARROT: () => new ConeGeometry(0.16, CROP_SHAPES.CARROT.height, RADIAL_SEGMENTS),
  SUNFLOWER: () => new CylinderGeometry(0.1, 0.1, CROP_SHAPES.SUNFLOWER.height, RADIAL_SEGMENTS),
  BERRY: () => new SphereGeometry(CROP_SHAPES.BERRY.height / 2, PUMPKIN_SEGMENTS.width, PUMPKIN_SEGMENTS.height),
  PETAL: () => new ConeGeometry(0.2, CROP_SHAPES.PETAL.height, RADIAL_SEGMENTS),
  MELON: () => new SphereGeometry(CROP_SHAPES.MELON.height / 2, PUMPKIN_SEGMENTS.width, PUMPKIN_SEGMENTS.height),
  CLOVER: () => new ConeGeometry(0.12, CROP_SHAPES.CLOVER.height, RADIAL_SEGMENTS),
  GOURD: () => new SphereGeometry(CROP_SHAPES.GOURD.height / 2, PUMPKIN_SEGMENTS.width, PUMPKIN_SEGMENTS.height),
};

/** The crop's ripe shape, base at y = 0. The caller owns (and disposes) the geometry. */
export function buildCropGeometry(crop: GrowingCrop): BufferGeometry {
  return BUILDERS[crop]().translate(0, CROP_SHAPES[crop].height / 2, 0);
}
