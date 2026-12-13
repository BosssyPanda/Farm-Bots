/**
 * The open layer just above a fenced field (y = the field's ground + 1), with a margin: what the field pad's top
 * faces read for their shading (fieldPad.ts). Copied out of the voxel world inside the island worker, for any
 * island whose stage is a field. Imports no three and no island module.
 */
import type { VoxelWorld } from "@/components/world/blocky/grid.mjs";
import type { FieldSite } from "@/components/world/blocky/island.mjs";

/** Cells copied around the field on each side, so the pad's corner shading sees the field's neighbours. */
export const FIELD_LAYER_MARGIN = 1;

export interface FieldLayer {
  readonly x0: number;
  readonly z0: number;
  readonly width: number;
  readonly depth: number;
  /** The field's ground block layer, in blocks. */
  readonly topY: number;
  /** Row-major, x fastest: block ids, then the baked lantern light (0-15) of each cell. */
  readonly cells: Uint8Array;
  readonly warm: Uint8Array;
  readonly cool: Uint8Array;
}

/** What fieldLayerOf reads from a built island: its voxel world, its fenced field and its ground heights. */
export interface FieldSource {
  readonly world: VoxelWorld;
  readonly field: FieldSite;
  readonly ground: (x: number, z: number) => number | null;
}

/** The field's ground layer; throws if the field is not flat, since the pad assumes one layer. */
function fieldTopY(source: FieldSource): number {
  const { bx0, bz0, cols, rows } = source.field;
  const heights = new Set<number | null>();
  for (let z = bz0; z < bz0 + rows * 2; z += 1) for (let x = bx0; x < bx0 + cols * 2; x += 1) heights.add(source.ground(x, z));
  const [ground] = heights;
  if (heights.size !== 1 || ground === null || ground === undefined) throw new RangeError(`the field is not one flat layer (grounds: ${[...heights].join(", ")})`);
  return ground - 1;
}

export function fieldLayerOf(source: FieldSource): FieldLayer {
  const { bx0, bz0, cols, rows } = source.field;
  const topY = fieldTopY(source);
  const layer = { x0: bx0 - FIELD_LAYER_MARGIN, z0: bz0 - FIELD_LAYER_MARGIN, width: cols * 2 + FIELD_LAYER_MARGIN * 2, depth: rows * 2 + FIELD_LAYER_MARGIN * 2, topY };
  const size = layer.width * layer.depth;
  const cells = new Uint8Array(size);
  const warm = new Uint8Array(size);
  const cool = new Uint8Array(size);
  const world = source.world;
  for (let k = 0; k < layer.depth; k += 1) {
    for (let i = 0; i < layer.width; i += 1) {
      const [x, y, z] = [layer.x0 + i, topY + 1, layer.z0 + k];
      if (!world.inside(x, y, z)) continue;
      const at = world.index(x, y, z);
      cells[k * layer.width + i] = world.cells[at];
      warm[k * layer.width + i] = world.warm[at];
      cool[k * layer.width + i] = world.cool[at];
    }
  }
  return { ...layer, cells, warm, cool };
}
