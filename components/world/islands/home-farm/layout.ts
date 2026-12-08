/**
 * Home Farm placeholder layout (AGENTS.md §6.6), 1 unit = 1 m. The camera looks north, so x runs east
 * and z runs south; the plateau's top is y = 0 and its centre the origin. Simple shapes placed where
 * the final art will go (breadth-first ruling 2026-12-08); Blender art replaces them later.
 */
import type { GroundRect } from "@/components/world/camera/frame";
import { placementRect, type FieldPlacement } from "@/components/world/cursor/pick";
import { FREE_PLOT } from "@/lib/sim/types";

export const PLATEAU = { width: 18, depth: 16, thickness: 0.5 } as const;

/** The rock keel under the plateau: a tapered four-sided frustum. */
export const KEEL = { depth: 8, bottomScale: 0.12 } as const;

/** The 12 x 8 field socket. Tile (0, 0) is its north-west corner, by Bossy's pad. */
export const HOME_FIELD: FieldPlacement = Object.freeze({ originX: -5.5, originZ: -5, plot: FREE_PLOT });

/** The field as the camera frames it. */
export const HOME_FIELD_RECT: GroundRect = Object.freeze(placementRect(HOME_FIELD));

/** Tilled soil slabs sit on the plateau; crops and Bossy stand on top of them. */
export const SOIL_HEIGHT_M = 0.08;

export const BOSSY_PAD = { x: -6.15, z: -4.5, radius: 0.45, height: 0.06 } as const;

/** The brass stake marking tile "0,0", on the field's north-west corner. */
export const BRASS_POST = { x: HOME_FIELD.originX, z: HOME_FIELD.originZ, radius: 0.04, height: 0.7 } as const;

export const BARN = { x: -7.6, z: -6.25, width: 2.4, depth: 2.2, wallHeight: 1.6, roofHeight: 1.1 } as const;

export const POND = { x: 7.8, z: 0.5, radius: 1.05, height: 0.03 } as const;

export const WINDMILL = {
  x: 7.4,
  z: -6.45,
  riseRadius: 1.3,
  riseHeight: 0.7,
  towerWidth: 1,
  towerHeight: 2.8,
  bladeLength: 1.5,
  bladeWidth: 0.28,
} as const;

export interface TreeSpot {
  readonly x: number;
  readonly z: number;
  /** The foliage cone's base radius. */
  readonly radius: number;
}

export const TREES: ReadonlyArray<TreeSpot> = Object.freeze([
  { x: -4, z: 5.6, radius: 0.9 },
  { x: 0.5, z: 6.4, radius: 0.9 },
  { x: 4.8, z: 5.5, radius: 0.9 },
]);

export const TREE_SHAPE = { foliageHeight: 2.4, trunkRadius: 0.16, trunkHeight: 0.6 } as const;
