/** Types for build.mjs (Hedge Maze's build: the island, its islets, and the data the scene reads). Keep in step with the implementation. */
import type { Kit, VoxelWorld } from '../../grid.mjs';
import type { FallBox, IslandMesh } from '../../island.mjs';

export const WALL_BLOCKS: number;

export interface HedgeIsletBuild {
  readonly name: string;
  readonly kind: 'spiral' | 'arch';
  /** The islet's place in blocks (x, z) and its height in blocks (y). */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly world: VoxelWorld;
  readonly kit: Kit;
  mesh: IslandMesh;
  readonly fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
}

export interface HedgeMazeBuild {
  readonly world: VoxelWorld;
  readonly kit: Kit;
  mesh: IslandMesh;
  readonly fallBox: FallBox;
  readonly islets: ReadonlyArray<HedgeIsletBuild>;
  /** Lamp post lantern centres, in blocks. */
  readonly lampPosts: ReadonlyArray<readonly [number, number, number]>;
  readonly clutter: ReadonlyArray<{ kind: string; x: number; z: number }>;
}

export function buildHedgeMaze(): HedgeMazeBuild;
