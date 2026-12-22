/** Types for build.mjs (Archive Tower's build: the island, its islets, and the data the scene reads). Keep in step with the implementation. */
import type { Kit, VoxelWorld } from '../../grid.mjs';
import type { FallBox, IslandMesh } from '../../island.mjs';
import type { GeoBuilder } from '../../voxels-core.mjs';

/** The island's mesh and, for Archive Tower, the Ledger Floor's file and table cells apart (plan.mjs D27). */
export type ArchiveMesh = IslandMesh & { ledger?: GeoBuilder };

export interface ArchiveIsletBuild {
  readonly name: string;
  /** The islet's place in blocks (x, z) and its height in blocks (y). */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly world: VoxelWorld;
  readonly kit: Kit & { tealGlows: ReadonlyArray<readonly [number, number, number]> };
  mesh: IslandMesh;
  readonly fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
}

/** One tree crown the loose leaves fall from, in blocks. */
export interface ArchiveCrown {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly kind: string;
}

export interface ArchiveTowerBuild {
  readonly world: VoxelWorld;
  readonly kit: Kit & { tealGlows: ReadonlyArray<readonly [number, number, number]> };
  mesh: ArchiveMesh;
  readonly fallBox: FallBox;
  readonly islets: ReadonlyArray<ArchiveIsletBuild>;
  readonly crowns: ReadonlyArray<ArchiveCrown>;
  /** The hanging lamps' centres, in blocks. */
  readonly hanging: ReadonlyArray<readonly [number, number, number]>;
  /** The plan's report: how many yard props it placed. */
  readonly report: { readonly placed: number; readonly rejected: ReadonlyArray<unknown> };
}

export function buildArchiveTower(): ArchiveTowerBuild;
