/** Types for plan.mjs (Signal Lighthouse's build: the island, its islets, the parts it hands to the world). Keep in step with the implementation. */
import type { Kit, VoxelWorld } from '../../grid.mjs';
import type { FallBox, IslandMesh } from '../../island.mjs';
import type { meshWorld as MeshWorld } from '../../voxels-core.mjs';

export type Cell = { x: number; z: number };

/** A box in a movable part: [x0, y0, z0, x1, y1, z1, colour, emissive], in blocks. */
export type PartBox = [number, number, number, number, number, number, string, number];

/** A part the world moves: its boxes in absolute blocks, and the point it turns or bobs about. */
export interface MovingPart {
  pivot: [number, number, number];
  boxes: PartBox[];
}

export interface LighthouseSiteSpec {
  oval: { rx: number; rz: number; depth: number };
  deck: { at: Cell; rect: { x0: number; z0: number; x1: number; z1: number } };
  lighthouse: { at: Cell };
  truth: Cell;
  pool: { x0: number; z0: number; x1: number; z1: number };
  islets: ReadonlyArray<{ name: string; x: number; y: number; z: number; radius: number; seed: number }>;
}

export const SITE: LighthouseSiteSpec;

export interface LighthouseIslet {
  name: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  seed: number;
  world: VoxelWorld;
  kit: Kit;
  mesh: IslandMesh | null;
  fallBox: { x0: number; x1: number; z0: number; z1: number } | null;
  moving: { bell?: MovingPart };
}

export interface LighthouseBuildParts {
  lighthouse?: (kit: Kit, at: Cell, opts: { option?: string; parts?: boolean }) => unknown;
  deck?: (kit: Kit, at: Cell) => unknown;
  truthBoard?: (kit: Kit, x: number, z: number) => unknown;
  cottage?: (kit: Kit, at: Cell, opts: object) => unknown;
  boathouse?: (kit: Kit, at: Cell, opts: object) => unknown;
  mast?: (kit: Kit, at: Cell, opts: object) => unknown;
  foghorn?: (kit: Kit, at: Cell, opts: object) => unknown;
  workshop?: (kit: Kit, at: Cell, opts: object) => unknown;
  props?: Record<string, (...args: never[]) => unknown>;
}

export interface LighthouseIsland {
  world: VoxelWorld;
  kit: Kit;
  mesh: IslandMesh | null;
  fall: FallBox;
  fallBox: FallBox;
  petals: number[][];
  site: LighthouseSiteSpec;
  islets: LighthouseIslet[];
  /** The landmark's cell and how many blocks the knoll lifted it. */
  tower: { at: Cell; dy: number };
  /** What the buildings handed over instead of baking: the mast's six flags, the boathouse's skiff. */
  moving: { flags: MovingPart[]; skiff: MovingPart | null };
  finish(meshWorld: typeof MeshWorld): LighthouseIsland;
}

export function buildIsland(parts?: LighthouseBuildParts, opts?: { option?: string }): LighthouseIsland;
