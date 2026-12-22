/** Types for plan.mjs (Clockwork Workshop's ground plan and build, option B). Keep in step with the implementation. */
import type { Kit, VoxelWorld } from '../../grid.mjs';
import type { FallBox, IslandMesh } from '../../island.mjs';
import type { meshWorld as MeshWorld } from '../../voxels-core.mjs';

export type Blocks = readonly [number, number, number];

/** A hanging gear under the island: centre in blocks, radius in blocks, and the way it turns (1 or -1). */
export interface HangingGear {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly r: number;
  readonly dir: number;
}

export interface ClockworkIslet {
  readonly name: string;
  /** Blocks. */
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly radius: number;
  readonly world: VoxelWorld;
  readonly kit: Kit;
  mesh: IslandMesh;
  readonly fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
  /** The islet's own named points (blocks): `gear` is the upright brass gear's centre, `bell` the bell post's. */
  readonly anchors: Record<string, Blocks>;
}

export interface ClockworkIsland {
  readonly world: VoxelWorld;
  readonly kit: Kit;
  mesh: IslandMesh;
  readonly fallBox: FallBox | null;
  readonly slagBox: FallBox | null;
  readonly slag: { x: number; z: number; box: FallBox } | null;
  readonly pipeEnd: Blocks | null;
  readonly landmarkLift: number;
  readonly islets: ReadonlyArray<ClockworkIslet>;
  readonly hangingGears: ReadonlyArray<HangingGear>;
  readonly rail: { x0: number; x1: number; z: number; y: number };
  readonly mice: ReadonlyArray<{ x: number; z: number }>;
  readonly clutter: ReadonlyArray<unknown>;
  readonly report: { option: string; nudges: string[]; counts: Record<string, number> };
  finish(meshWorld: typeof MeshWorld): ClockworkIsland;
}

export function buildIsland(
  parts?: { landmark?: (kit: unknown, at: unknown, opts?: unknown) => void },
  opts?: { option?: 'A' | 'B' },
): ClockworkIsland;
