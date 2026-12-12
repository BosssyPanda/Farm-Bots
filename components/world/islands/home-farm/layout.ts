/**
 * Home Farm placeholder layout (AGENTS.md §6.6), 1 unit = 1 m, on the shared island base
 * (base/layout.ts: plateau, keel, field socket, Bossy's pad, brass post). Simple shapes placed where the
 * final art will go (breadth-first ruling 2026-12-08); Blender art replaces them later.
 */
import type { GroundRect } from "@/components/world/camera/frame";
import type { FieldPlacement } from "@/components/world/cursor/pick";
import { ISLAND_FIELD, ISLAND_FIELD_RECT, type Footprint } from "@/components/world/islands/base/layout";

export { BOSSY_PAD, BRASS_POST, KEEL, PLATEAU, SOIL_HEIGHT_M } from "@/components/world/islands/base/layout";

/** Home Farm's field is the shared 12 x 8 socket. */
export const HOME_FIELD: FieldPlacement = ISLAND_FIELD;
export const HOME_FIELD_RECT: GroundRect = ISLAND_FIELD_RECT;

export const BARN = { x: -7.6, z: -6.25, width: 2.4, depth: 2.2, wallHeight: 1.6, roofHeight: 1.1 } as const;

export const POND = { x: 7.8, z: 0.5, radius: 1.05, height: 0.03 } as const;

/** A windmill on its grass rise; Windmill Works stands two of them. */
export interface WindmillSpec {
  readonly x: number;
  readonly z: number;
  readonly riseRadius: number;
  readonly riseHeight: number;
  readonly towerWidth: number;
  readonly towerHeight: number;
  readonly bladeLength: number;
  readonly bladeWidth: number;
}

export const WINDMILL: WindmillSpec = Object.freeze({
  x: 7.4,
  z: -6.45,
  riseRadius: 1.3,
  riseHeight: 0.7,
  towerWidth: 1,
  towerHeight: 2.8,
  bladeLength: 1.5,
  bladeWidth: 0.28,
});

export const WINDMILL_BLADE_COUNT = 4;

/** The rotor hub, set `inset` below the tower top on its south face, towards the default camera. */
export const WINDMILL_HUB = Object.freeze({ radius: 0.16, depth: 0.2, inset: 0.3, segments: 12 });

export function windmillRotorHeight(spec: WindmillSpec): number {
  return spec.riseHeight + spec.towerHeight - WINDMILL_HUB.inset;
}

export function windmillRotorZ(spec: WindmillSpec): number {
  return spec.z + spec.towerWidth / 2 + WINDMILL_HUB.depth / 2;
}

/** The rise, the tower and the disc the blades sweep, for the layout rules. */
export function windmillFootprints(spec: WindmillSpec): ReadonlyArray<Footprint> {
  const sweep = Math.hypot(spec.bladeLength, spec.bladeWidth / 2);
  return [
    { kind: "circle", x: spec.x, z: spec.z, radius: spec.riseRadius, height: spec.riseHeight },
    { kind: "rect", x: spec.x, z: spec.z, width: spec.towerWidth, depth: spec.towerWidth, height: spec.riseHeight + spec.towerHeight },
    { kind: "rect", x: spec.x, z: windmillRotorZ(spec), width: 2 * sweep, depth: WINDMILL_HUB.depth, height: windmillRotorHeight(spec) + sweep },
  ];
}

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
