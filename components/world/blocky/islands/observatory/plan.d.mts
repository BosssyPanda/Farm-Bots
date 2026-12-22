/** Types for plan.mjs (the Observatory's build: the island, its islets, and the data the scene reads). Keep in step with the implementation. */
import type { Kit, VoxelWorld } from '../../grid.mjs';
import type { FallBox, IslandMesh } from '../../island.mjs';
import type { meshWorld as MeshWorld } from '../../voxels-core.mjs';

export type Cell = { x: number; z: number };

export interface ObservatorySiteSpec {
  oval: { rx: number; rz: number; depth: number };
  landmarkAt: Cell;
  landmarkSize: { A: number[]; B: number[] };
  planetariumAt: Cell;
  lodgeAt: Cell;
  shedAt: Cell;
  mastCell: Cell;
  pool: { x0: number; z0: number; x1: number; z1: number };
  channel: { lo: number; hi: number };
  islets: ReadonlyArray<{ name: string; x: number; y: number; z: number; radius: number; seed: number; kind: string }>;
  seed: number;
}

export const SITE: ObservatorySiteSpec;

export interface ObservatoryIslet {
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  seed: number;
  kind: string;
  world: VoxelWorld;
  kit: Kit;
  mesh: IslandMesh | null;
  fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
}

export interface ObservatoryIsland {
  world: VoxelWorld;
  kit: Kit;
  mesh: IslandMesh | null;
  /** The stage's anchors in blocks (stage.mjs). */
  stage: Record<string, ReadonlyArray<number> | ReadonlyArray<ReadonlyArray<number>>>;
  fallBox: FallBox;
  site: ObservatorySiteSpec;
  islets: ObservatoryIslet[];
  petals: number[][];
  lensGlints: number[][];
  report: { nudges: string[]; skipped: string[]; counts: Record<string, number> };
  placed: ReadonlyArray<{ name: string }>;
  finish(meshWorld: typeof MeshWorld): ObservatoryIsland;
}

export interface LandmarkBuild {
  build(kit: Kit, at: Cell, opts: { parts?: boolean }): void;
  size: ReadonlyArray<number>;
}

export function buildIsland(parts?: { landmark?: LandmarkBuild | null }, opts?: { option?: 'A' | 'B'; drawParts?: boolean }): ObservatoryIsland;
