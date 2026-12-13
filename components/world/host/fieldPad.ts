/**
 * The run's plot as its own small chunk (port plan must-have 2; coordinator ruling): the fence stays where the
 * sample puts it, the plot is tilled from the fenced field's north-west corner, and the rest of the field stays
 * the island's own grass (D2's `{ soil: false }`). The pad is the plot's soil top faces only, meshed by the
 * sample's own mesher from the island's shading data, so a full 12 x 8 plot matches the sample face for face.
 * It sits exactly on the grass top faces, so its material needs a polygon offset (the host's job).
 */
import { B, VoxelWorld } from "@/components/world/blocky/grid.mjs";
import type { FieldSite } from "@/components/world/blocky/island.mjs";
import { meshWorld, type MeshArrays } from "@/components/world/blocky/voxels-core.mjs";
import type { FieldPlacement } from "@/components/world/cursor/pick";
import type { PlotSize } from "@/lib/sim/types";
import type { FieldLayer } from "./fieldLayer";

/** One block is half a metre (look-samples commit 6362a5d, blocky/index.js BLOCK). */
export const BLOCK_METRES = 0.5;
/** One tile is two blocks by two (blocky/bits.js). */
export const TILE_BLOCKS = 2;

export interface FieldPadLayout {
  readonly plot: PlotSize;
  /** createField's field, in blocks: the plot from the fenced field's north-west corner. */
  readonly cropField: { readonly bx0: number; readonly bz0: number; readonly cols: number; readonly rows: number; readonly y: number };
  /** Where tile (0, 0)'s north-west corner sits in metres, for picking and the bus's tile centres. */
  readonly placement: FieldPlacement;
  /** The sample's ctx.field, in metres (the camera's field framing). */
  readonly ctxField: { readonly x0: number; readonly z0: number; readonly cols: number; readonly rows: number };
  /** The soil blocks, inclusive, in blocks. */
  readonly soil: { readonly x0: number; readonly z0: number; readonly x1: number; readonly z1: number };
  readonly soilCells: number;
}

function checkSide(value: number, max: number, side: string): void {
  if (!Number.isSafeInteger(value) || value < 1 || value > max) {
    throw new RangeError(`the plot's ${side} of ${value} tiles must be a whole number from 1 to ${max}, the fenced field's ${side}`);
  }
}

export function fieldPadLayout(site: FieldSite, plot: PlotSize): FieldPadLayout {
  checkSide(plot.width, site.cols, "width");
  checkSide(plot.height, site.rows, "height");
  const { bx0, bz0 } = site;
  return {
    plot: { width: plot.width, height: plot.height },
    cropField: { bx0, bz0, cols: plot.width, rows: plot.height, y: site.y },
    placement: { originX: bx0 * BLOCK_METRES, originZ: bz0 * BLOCK_METRES, plot: { width: plot.width, height: plot.height } },
    ctxField: { x0: bx0 * BLOCK_METRES, z0: bz0 * BLOCK_METRES, cols: plot.width, rows: plot.height },
    soil: { x0: bx0, z0: bz0, x1: bx0 + plot.width * TILE_BLOCKS - 1, z1: bz0 + plot.height * TILE_BLOCKS - 1 },
    soilCells: plot.width * TILE_BLOCKS * plot.height * TILE_BLOCKS,
  };
}

/** A small world: the field's ground layer, plus the island's open layer above it (ids and lantern light). */
function padWorld(layout: FieldPadLayout, layer: FieldLayer): VoxelWorld {
  const { soil } = layout;
  if (soil.x0 < layer.x0 || soil.z0 < layer.z0 || soil.x1 >= layer.x0 + layer.width || soil.z1 >= layer.z0 + layer.depth) {
    throw new RangeError("the plot reaches outside the island's field layer");
  }
  const world = new VoxelWorld([layer.x0, layer.topY, layer.z0], [layer.x0 + layer.width - 1, layer.topY + 1, layer.z0 + layer.depth - 1]);
  for (let k = 0; k < layer.depth; k += 1) {
    for (let i = 0; i < layer.width; i += 1) {
      const at = world.index(layer.x0 + i, layer.topY + 1, layer.z0 + k);
      world.cells[at] = layer.cells[k * layer.width + i];
      world.warm[at] = layer.warm[k * layer.width + i];
      world.cool[at] = layer.cool[k * layer.width + i];
    }
  }
  for (let z = soil.z0; z <= soil.z1; z += 1) for (let x = soil.x0; x <= soil.x1; x += 1) world.set(x, layer.topY, z, B.soil);
  return world;
}

const FLOATS_PER_CORNER = { position: 3, color: 3, data: 4 } as const;
const CORNERS = 4;
const INDICES_PER_QUAD = 6;

/** Keeps the quads facing up on the ground layer's top surface: the soil the player sees. */
function topFaces(arrays: MeshArrays, surfaceY: number): MeshArrays {
  const keep: number[] = [];
  for (let q = 0; q < arrays.positions.length / (CORNERS * FLOATS_PER_CORNER.position); q += 1) {
    const p = q * CORNERS * FLOATS_PER_CORNER.position;
    const up = arrays.normals[p + 1] === 1;
    const onSurface = [1, 4, 7, 10].every((offset) => arrays.positions[p + offset] === surfaceY);
    if (up && onSurface) keep.push(q);
  }
  const pick = (source: Float32Array, per: number): Float32Array => {
    const out = new Float32Array(keep.length * CORNERS * per);
    keep.forEach((q, k) => out.set(source.subarray(q * CORNERS * per, (q + 1) * CORNERS * per), k * CORNERS * per));
    return out;
  };
  const index = new Uint16Array(keep.length * INDICES_PER_QUAD);
  keep.forEach((q, k) => {
    for (let j = 0; j < INDICES_PER_QUAD; j += 1) index[k * INDICES_PER_QUAD + j] = arrays.index[q * INDICES_PER_QUAD + j] - q * CORNERS + k * CORNERS;
  });
  return {
    positions: pick(arrays.positions, FLOATS_PER_CORNER.position),
    normals: pick(arrays.normals, FLOATS_PER_CORNER.position),
    colors: pick(arrays.colors, FLOATS_PER_CORNER.color),
    data: pick(arrays.data, FLOATS_PER_CORNER.data),
    index,
  };
}

/** The plot's soil, in blocks (the host scales it to metres with the island). */
export function meshFieldPad(layout: FieldPadLayout, layer: FieldLayer): MeshArrays {
  return topFaces(meshWorld(padWorld(layout, layer)).solid.toArrays(), layer.topY + 1);
}
