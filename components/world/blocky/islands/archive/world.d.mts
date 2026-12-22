/** Types for world.mjs (Archive Tower's world: the island, the stage, the cast and the life). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';
import type { FallBox } from '../../island.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { MeshArrays } from '../../voxels-core.mjs';
import type { Env } from '../../shared/timeofday.mjs';
import type { WorldContext, WorldPart, WorldIsland, WorldPointer } from '../../world.mjs';
import type { FileTag, ResultWall, WaxSeal } from './stage.mjs';
import type { SqlFloor } from './sqlFloor.mjs';

/** The island worker's site data for Archive Tower (components/world/islands/archive-tower/blockyBuild.ts ArchiveSite). */
export interface ArchiveWorldSite {
  fall: FallBox;
  tealGlows: ReadonlyArray<readonly [number, number, number]>;
  hanging: ReadonlyArray<readonly [number, number, number]>;
  crowns: ReadonlyArray<{ x: number; y: number; z: number; r: number; kind: string }>;
  isletGlows: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>;
  isletTealGlows: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>;
  clutter: number;
  /** The Ledger Floor's file strips and table cells as their own mesh (build.mjs, plan.mjs D27); null when there are none. */
  ledger: MeshArrays | null;
}

export interface ArchiveWorldInput {
  island: Pick<WorldIsland, 'solid' | 'water' | 'bits' | 'light' | 'anchors' | 'glows' | 'inventory'>;
  islets: ReadonlyArray<WorldPart & { at: readonly [number, number, number]; fallBox: { x0: number; x1: number; z0: number; z1: number } | null }>;
  site: ArchiveWorldSite;
  pointer: WorldPointer;
}

export interface ArchiveOwl {
  group: THREE.Group;
  parts: Record<string, THREE.Object3D>;
}

export interface ArchiveWorld {
  name: string;
  bossy: Bossy;
  materials: BlockyMaterials;
  wall: ResultWall;
  tag: FileTag;
  seal: WaxSeal;
  owls: { tower: ArchiveOwl | null; owlets: ArchiveOwl[] };
  pools: { solid: Particles; soft: Particles; glow: Particles };
  /** Set while a stage plays on Bossy: the cursor look rests. */
  control: { bossyBusy: boolean };
  /** D28: the tables of a database task as block trays on the Ledger Floor. */
  sqlFloor: SqlFloor;
  /** Where Bossy hovers while a run plays (x, z in metres). */
  stand: readonly [number, number];
  roots: THREE.Object3D[];
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: string): void;
  dispose(): void;
  inventory(): Record<string, number>;
}

export function createArchiveWorld(ctx: WorldContext, input: ArchiveWorldInput): ArchiveWorld;
