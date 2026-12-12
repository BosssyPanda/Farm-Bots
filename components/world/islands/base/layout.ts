/**
 * The island pattern every island shares (AGENTS.md §6.6, Home Farm's layout made generic), 1 unit = 1 m.
 * The camera looks north, so x runs east and z runs south; the plateau's top is y = 0 and its centre the
 * island's origin. An 18 x 16 m grass plateau on a tapered rock keel, the 12 x 8 tilled field socket, and
 * Bossy's pad against tile (0, 0) by the brass "0,0" post. Landmarks keep off the field plus a 1 m border;
 * anything taller than 1.2 m stands north of it, behind the field from the default camera.
 */
import { FRAME_BORDER_M, borderedRect, type GroundRect } from "@/components/world/camera/frame";
import { placementRect, type FieldPlacement } from "@/components/world/cursor/pick";
import { FREE_PLOT } from "@/lib/sim/types";

export const PLATEAU = { width: 18, depth: 16, thickness: 0.5 } as const;

/** The rock keel under the plateau: a tapered four-sided frustum. */
export const KEEL = { depth: 8, bottomScale: 0.12 } as const;

export const PLATEAU_RECT: GroundRect = Object.freeze({ centerX: 0, centerZ: 0, width: PLATEAU.width, depth: PLATEAU.depth });

/** The 12 x 8 field socket. Tile (0, 0) is its north-west corner, by Bossy's pad. */
export const ISLAND_FIELD: FieldPlacement = Object.freeze({ originX: -5.5, originZ: -5, plot: FREE_PLOT });

/** The field as the camera frames it. */
export const ISLAND_FIELD_RECT: GroundRect = Object.freeze(placementRect(ISLAND_FIELD));

/** Landmarks keep this far off the field: the same 1 m border the Home view frames. */
export const FIELD_CLEARANCE_M = FRAME_BORDER_M;
export const FIELD_CLEAR_RECT: GroundRect = Object.freeze(borderedRect(ISLAND_FIELD_RECT, FIELD_CLEARANCE_M));

/** The 2 m strip between the field's border and the plateau's north edge, where tall landmarks stand. */
export const NORTH_STRIP = Object.freeze({
  z: (PLATEAU_RECT.centerZ - PLATEAU_RECT.depth / 2 + (FIELD_CLEAR_RECT.centerZ - FIELD_CLEAR_RECT.depth / 2)) / 2,
  depth: FIELD_CLEAR_RECT.centerZ - FIELD_CLEAR_RECT.depth / 2 - (PLATEAU_RECT.centerZ - PLATEAU_RECT.depth / 2),
});

/** Landmark parts up to this height may stand beside the field; anything taller stands north of it. */
export const LOW_LANDMARK_M = 1.2;

/** Tilled soil slabs sit on the plateau; crops and Bossy stand on top of them. */
export const SOIL_HEIGHT_M = 0.08;

const PAD_RADIUS_M = 0.45;
const TILE_HALF_M = 0.5;

/** Bossy's pad, tangent to tile (0, 0)'s west edge and level with its centre. */
export const BOSSY_PAD = Object.freeze({
  x: ISLAND_FIELD.originX - PAD_RADIUS_M,
  z: ISLAND_FIELD.originZ + TILE_HALF_M,
  radius: PAD_RADIUS_M,
  height: 0.06,
});

/** The brass stake marking tile "0,0", on the field's north-west corner. */
export const BRASS_POST = Object.freeze({ x: ISLAND_FIELD.originX, z: ISLAND_FIELD.originZ, radius: 0.04, height: 0.7 });

/** Where a landmark part stands on the plateau, for the layout rules; `height` is its top above y = 0. */
export type Footprint =
  | { readonly kind: "rect"; readonly x: number; readonly z: number; readonly width: number; readonly depth: number; readonly height: number }
  | { readonly kind: "circle"; readonly x: number; readonly z: number; readonly radius: number; readonly height: number };

export interface GroundBounds {
  readonly west: number;
  readonly east: number;
  readonly north: number;
  readonly south: number;
}

/** A box by its centre and size; rotated in three's "YXZ" order (roll about z, tilt about x, turn about y). */
export interface BoxSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
  readonly height: number;
  readonly depth: number;
  readonly tiltX?: number;
  readonly turnY?: number;
  readonly rollZ?: number;
}

/** An upright cylinder or cone (radiusTop 0) standing with its bottom at `y`. */
export interface CylinderSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radiusTop: number;
  readonly radiusBottom: number;
  readonly height: number;
  readonly segments: number;
}

/** A gable roof: ridge along x, eaves at `y`, ridge `height` above them. */
export interface RoofSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly length: number;
  readonly span: number;
  readonly height: number;
}

export function rectBounds(rect: GroundRect): GroundBounds {
  return {
    west: rect.centerX - rect.width / 2,
    east: rect.centerX + rect.width / 2,
    north: rect.centerZ - rect.depth / 2,
    south: rect.centerZ + rect.depth / 2,
  };
}

export function footprintBounds(footprint: Footprint): GroundBounds {
  const halfX = footprint.kind === "rect" ? footprint.width / 2 : footprint.radius;
  const halfZ = footprint.kind === "rect" ? footprint.depth / 2 : footprint.radius;
  return { west: footprint.x - halfX, east: footprint.x + halfX, north: footprint.z - halfZ, south: footprint.z + halfZ };
}

/** True when the footprint shares area with the rectangle; touching edges stay clear. */
export function footprintOverlaps(footprint: Footprint, rect: GroundRect): boolean {
  const area = rectBounds(rect);
  if (footprint.kind === "circle") {
    const dx = Math.max(area.west - footprint.x, 0, footprint.x - area.east);
    const dz = Math.max(area.north - footprint.z, 0, footprint.z - area.south);
    return Math.hypot(dx, dz) < footprint.radius;
  }
  const bounds = footprintBounds(footprint);
  return bounds.west < area.east && bounds.east > area.west && bounds.north < area.south && bounds.south > area.north;
}

/** True when the footprint lies within the rectangle; touching its edges counts as inside. */
export function footprintInside(footprint: Footprint, rect: GroundRect): boolean {
  const area = rectBounds(rect);
  const bounds = footprintBounds(footprint);
  return bounds.west >= area.west && bounds.east <= area.east && bounds.north >= area.north && bounds.south <= area.south;
}

type Corner = readonly [number, number, number];

/** A local offset rotated as three's Euler "YXZ" does: about z, then x, then y. */
function rotateYXZ([x, y, z]: Corner, tiltX: number, turnY: number, rollZ: number): Corner {
  const rolledX = x * Math.cos(rollZ) - y * Math.sin(rollZ);
  const rolledY = x * Math.sin(rollZ) + y * Math.cos(rollZ);
  const tiltedY = rolledY * Math.cos(tiltX) - z * Math.sin(tiltX);
  const tiltedZ = rolledY * Math.sin(tiltX) + z * Math.cos(tiltX);
  return [rolledX * Math.cos(turnY) + tiltedZ * Math.sin(turnY), tiltedY, -rolledX * Math.sin(turnY) + tiltedZ * Math.cos(turnY)];
}

const SIGNS = [-1, 1] as const;

/** The ground rectangle around a box's eight corners, however it is rotated, and its highest corner. */
export function boxFootprint(box: BoxSpec): Footprint {
  const corners = SIGNS.flatMap((sx) =>
    SIGNS.flatMap((sy) =>
      SIGNS.map((sz) => rotateYXZ([(sx * box.width) / 2, (sy * box.height) / 2, (sz * box.depth) / 2], box.tiltX ?? 0, box.turnY ?? 0, box.rollZ ?? 0)),
    ),
  );
  const xs = corners.map(([x]) => box.x + x);
  const ys = corners.map(([, y]) => box.y + y);
  const zs = corners.map(([, , z]) => box.z + z);
  const [west, east, north, south] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
  return { kind: "rect", x: (west + east) / 2, z: (north + south) / 2, width: east - west, depth: south - north, height: Math.max(...ys) };
}

export function roofFootprint(roof: RoofSpec): Footprint {
  return { kind: "rect", x: roof.x, z: roof.z, width: roof.length, depth: roof.span, height: roof.y + roof.height };
}

export function cylinderFootprint(cylinder: CylinderSpec): Footprint {
  const radius = Math.max(cylinder.radiusTop, cylinder.radiusBottom);
  return { kind: "circle", x: cylinder.x, z: cylinder.z, radius, height: cylinder.y + cylinder.height };
}

/** One crate in a pile: its spot, how many crates sit under it, and a small turn so piles look stacked by hand. */
export type CrateSpot = readonly [x: number, z: number, level: number, turnY: number];

export function crateBoxes(spots: ReadonlyArray<CrateSpot>, size: number): ReadonlyArray<BoxSpec> {
  return spots.map(([x, z, level, turnY]) => ({ x, y: size * level + size / 2, z, width: size, height: size, depth: size, turnY }));
}
