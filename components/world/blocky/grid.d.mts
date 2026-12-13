/** Types for grid.mjs (the block world, palette and building kit). Keep in step with the implementation. */

export type PaletteMode = 'mix' | 'rows' | 'boards' | 'checker' | 'furrow' | 'layers' | 'bands';

export interface PaletteEntry {
  /** Colour list as 0xRRGGBB integers. */
  c: number[];
  mode: PaletteMode;
  vary?: number;
  emissive?: number;
  warm?: number;
  cool?: number;
  liquid?: boolean;
}

export const PALETTE: Record<string, PaletteEntry>;
/** 'air' first, then the palette keys in order. Worker arrays carry indices into this list. */
export const BLOCK_NAMES: string[];
/** Block name to block id. */
export const B: Record<string, number>;

export interface BlockTraits {
  name: string;
  solid: boolean;
  opaque: boolean;
  liquid: boolean;
  emissive: number;
  warm: number;
  cool: number;
}
export const TABLE: BlockTraits[];

export type Rgb = [number, number, number];

/** sRGB bytes of one block, stable for a given position. */
export function blockColor(name: string, x: number, y: number, z: number, out?: Rgb): Rgb;

export interface ExtraLight {
  x: number;
  y: number;
  z: number;
  level: number;
  channel: 'warm' | 'cool';
}

export class VoxelWorld {
  constructor(min: readonly [number, number, number], max: readonly [number, number, number]);
  ox: number;
  oy: number;
  oz: number;
  nx: number;
  ny: number;
  nz: number;
  cells: Uint8Array;
  warm: Uint8Array;
  cool: Uint8Array;
  extraLights: ExtraLight[];
  inside(x: number, y: number, z: number): boolean;
  index(x: number, y: number, z: number): number;
  get(x: number, y: number, z: number): number;
  set(x: number, y: number, z: number, id: number): void;
  addLight(x: number, y: number, z: number, level: number, channel?: 'warm' | 'cool'): void;
  /** Warm and cool light at a point, each 0..1. */
  lightAt(x: number, y: number, z: number): [number, number];
}

export function bakeLight(world: VoxelWorld): void;

/** [x0, y0, z0, x1, y1, z1, colourName, opts] */
export type DetailBox = [number, number, number, number, number, number, string, { emissive?: number }];

export interface Bit {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
  sz: number;
  color: string;
  sway: number;
}

export interface Kit {
  world: VoxelWorld;
  details: DetailBox[];
  bits: Bit[];
  anchors: Record<string, [number, number, number]>;
  inventory: Record<string, number>;
  glows: [number, number, number][];
  rnd: () => number;
  set(x: number, y: number, z: number, name: string): void;
  add(x: number, y: number, z: number, name: string): void;
  get(x: number, y: number, z: number): string | null;
  clear(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): void;
  fill(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, name: string): void;
  walls(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, name: string): void;
  cyl(cx: number, cz: number, y0: number, y1: number, r: number, name: string, opts?: { hollow?: boolean }): void;
  blob(cx: number, cy: number, cz: number, r: number, name: string, opts?: { ry?: number; add?: boolean }): void;
  line(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, name: string): void;
  detail(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, color: string, opts?: { emissive?: number }): void;
  bit(x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, sway?: number): void;
  light(x: number, y: number, z: number, level?: number): void;
  lantern(x: number, y: number, z: number): void;
  anchor(name: string, x: number, y: number, z: number): void;
  count(name: string, n?: number): void;
}

export function createKit(world: VoxelWorld, seed?: number): Kit;
