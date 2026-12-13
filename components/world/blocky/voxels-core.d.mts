/** Types for voxels-core.mjs (the three-free mesher core; D3). Keep in step with the implementation. */
import type { Rgb, VoxelWorld } from './grid.mjs';

/** Typed arrays the mesher produces. Every buffer is transferable from a Web Worker. */
export interface MeshArrays {
  positions: Float32Array;
  normals: Float32Array;
  /** aColor: linear rgb, 3 per vertex. */
  colors: Float32Array;
  /** aData: shade, warm light, cool light, glow; 4 per vertex. */
  data: Float32Array;
  /** Uint32 when the mesh has more than 65535 vertices, else Uint16. */
  index: Uint16Array | Uint32Array;
}

export interface BoxOptions {
  ao?: number;
  warm?: number;
  cool?: number;
  emissive?: number;
  /** Faces to leave out, e.g. '+y-y'. */
  skip?: string;
}

export function paletteColor(name: string, shade?: number): Rgb;

export class GeoBuilder {
  pos: number[];
  nor: number[];
  col: number[];
  data: number[];
  idx: number[];
  count: number;
  readonly empty: boolean;
  quad(corners: readonly (readonly number[])[], normal: readonly number[], rgb: readonly number[], ao: readonly number[], warm: readonly number[], cool: readonly number[], glow: number): void;
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: string | readonly number[], opts?: BoxOptions): void;
  cbox(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, color: string | readonly number[], opts?: BoxOptions): void;
  boxRotZ(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: string | readonly number[], angle: number, opts?: BoxOptions): void;
  /** D3: the typed arrays, no three needed. */
  toArrays(): MeshArrays;
  /** The original build(): needs voxels.mjs loaded; throws otherwise. Returns a THREE.BufferGeometry. */
  build(): unknown;
}

/** Called by voxels.mjs, the only module that imports three. */
export function registerGeometryFactory(fn: (arrays: MeshArrays) => unknown): void;

export function meshWorld(world: VoxelWorld): { solid: GeoBuilder; water: GeoBuilder };
