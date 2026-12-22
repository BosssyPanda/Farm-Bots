/** Types for harbor.mjs (Harbor Warehouse's build, run in the island worker). Keep in step with the implementation. */
import type { Kit, VoxelWorld } from '../../grid.mjs';
import type { FallBox, IslandMesh } from '../../island.mjs';

export type Blocks = readonly [number, number, number];

export interface PackedLight {
  readonly ox: number;
  readonly oy: number;
  readonly oz: number;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;
  /** (world index << 8) | (warm << 4) | cool, ascending by index; cells not listed are dark. */
  readonly packed: Uint32Array;
}

export interface HarborIsletBuild {
  readonly name: string;
  /** The islet's place in blocks. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly kind: 'pine' | 'arch';
  readonly world: VoxelWorld;
  readonly kit: Kit;
  readonly mesh: IslandMesh;
  readonly fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
}

export interface BoatSlot {
  readonly n: number;
  readonly x: number;
  readonly z: number;
}

export interface HarborClutter {
  readonly kind: string;
  readonly x: number;
  readonly z: number;
  readonly rot: number;
  readonly hue?: unknown;
  readonly stack?: unknown;
}

/** The plan's data (plan.mjs SITE): plain numbers, strings and arrays. */
export type HarborPlanSite = Readonly<Record<string, unknown>>;

export interface HarborIsland {
  readonly world: VoxelWorld;
  readonly kit: Kit;
  readonly mesh: IslandMesh;
  readonly fallBox: FallBox;
  readonly site: HarborPlanSite;
  readonly partAnchors: Readonly<Record<string, Readonly<Record<string, Blocks>>>>;
  readonly boatSlots: { readonly queue: ReadonlyArray<BoatSlot>; readonly idle: ReadonlyArray<BoatSlot>; readonly entrance: Blocks; readonly exit: Blocks };
  readonly creatureSpots: {
    readonly gullPosts: ReadonlyArray<Blocks>;
    readonly crabSpots: ReadonlyArray<Blocks>;
    readonly sealSpots: ReadonlyArray<Blocks>;
    readonly dockCat: Blocks;
  };
  readonly clutter: ReadonlyArray<HarborClutter>;
  readonly buoyLamps: ReadonlyArray<Blocks>;
  readonly lampPosts: ReadonlyArray<Blocks>;
  readonly islets: ReadonlyArray<HarborIsletBuild>;
}

export interface BuoyCall {
  readonly x: number;
  readonly z: number;
  readonly lit: boolean;
}

export interface HarborBuild {
  readonly island: HarborIsland;
  readonly buoyCalls: ReadonlyArray<BuoyCall>;
}

export const LIGHT_BAND: { readonly yMin: number; readonly yMax: number };
export function packLight(world: VoxelWorld, band?: { yMin: number; yMax: number }): PackedLight;
export function buildHarbor(): HarborBuild;
