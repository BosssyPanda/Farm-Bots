/**
 * Field picking without raycasting instances (AGENTS.md §6.6): the pointer hits one invisible plane
 * over the field and the tile comes from the hit point. Tiles are 1 m; tile (0, 0) is the field's
 * north-west corner; x runs east and y runs south (world +z).
 */
import type { GroundRect } from "@/components/world/camera/frame";
import type { PlotSize } from "@/lib/sim/types";
import type { TileRef } from "@/lib/stores/selection";

/** Where a field sits in the world: the north-west corner of tile (0, 0), and the plot size. */
export interface FieldPlacement {
  readonly originX: number;
  readonly originZ: number;
  readonly plot: PlotSize;
}

export interface GroundPoint {
  readonly x: number;
  readonly z: number;
}

export type CursorKey = "ArrowUp" | "ArrowDown" | "ArrowLeft" | "ArrowRight";

const CURSOR_STEPS: Readonly<Record<CursorKey, TileRef>> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

const HALF_TILE = 0.5;

/** The tile under a ground point, or null outside the field (its east and south edges are outside). */
export function worldPointToTile(placement: FieldPlacement, worldX: number, worldZ: number): TileRef | null {
  if (!Number.isFinite(worldX) || !Number.isFinite(worldZ)) {
    throw new RangeError(`ground point (${worldX}, ${worldZ}) must be finite`);
  }
  const x = Math.floor(worldX - placement.originX);
  const y = Math.floor(worldZ - placement.originZ);
  if (x < 0 || y < 0 || x >= placement.plot.width || y >= placement.plot.height) return null;
  return { x, y };
}

export function tileCenter(placement: FieldPlacement, tile: TileRef): GroundPoint {
  return { x: placement.originX + tile.x + HALF_TILE, z: placement.originZ + tile.y + HALF_TILE };
}

/** The field's ground rectangle, for framing it with the camera. */
export function placementRect(placement: FieldPlacement): GroundRect {
  return {
    centerX: placement.originX + placement.plot.width / 2,
    centerZ: placement.originZ + placement.plot.height / 2,
    width: placement.plot.width,
    depth: placement.plot.height,
  };
}

export function isCursorKey(key: string): key is CursorKey {
  return Object.hasOwn(CURSOR_STEPS, key);
}

/** The keyboard tile cursor: starts at (0, 0), moves one tile per arrow key and stays on the field. */
export function moveTileCursor(plot: PlotSize, current: TileRef | null, key: CursorKey): TileRef {
  if (current === null) return { x: 0, y: 0 };
  const step = CURSOR_STEPS[key];
  const clampTo = (value: number, size: number): number => Math.min(size - 1, Math.max(0, value));
  return { x: clampTo(current.x + step.x, plot.width), y: clampTo(current.y + step.y, plot.height) };
}
