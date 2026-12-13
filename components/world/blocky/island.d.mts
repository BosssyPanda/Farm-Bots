/** Types for island.mjs (Home Farm and the islets). Keep in step with the implementation. */
import type { Kit, VoxelWorld } from './grid.mjs';
import type { GeoBuilder } from './voxels-core.mjs';

export interface FieldSite {
  bx0: number;
  bz0: number;
  cols: number;
  rows: number;
  y: number;
}

export interface IslandSite {
  field: FieldSite;
  barn: [number, number];
  windmill: [number, number];
  farmhouse: [number, number];
  mill: [number, number];
  coop: [number, number];
  well: [number, number];
  pond: [number, number, number, number];
}

export const SITE: IslandSite;

export interface IslandMesh {
  solid: GeoBuilder;
  water: GeoBuilder;
}

export interface FallBox {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  axis: 'x' | 'z';
}

export interface Island {
  world: VoxelWorld;
  kit: Kit;
  mesh: IslandMesh;
  field: FieldSite;
  fall: FallBox;
  petals: [number, number, number][];
  coop: { yard: [number, number, number, number] };
  ground: (x: number, z: number) => number | null;
  isLand: (x: number, z: number) => boolean;
  site: IslandSite;
}

export interface BuildIslandOptions {
  /** D2: false leaves the field's inside as the island's own grass block. Default true. */
  soil?: boolean;
}

export function buildIsland(seed?: number, options?: BuildIslandOptions): Island;

export interface IsletOptions {
  radius: number;
  seed: number;
  blossom?: boolean;
  fall?: boolean;
}

export interface Islet {
  world: VoxelWorld;
  kit: Kit;
  mesh: IslandMesh;
  fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
}

export function buildIslet(options: IsletOptions): Islet;
