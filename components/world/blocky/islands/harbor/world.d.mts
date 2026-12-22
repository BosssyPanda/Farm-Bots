/** Types for world.mjs (Harbor Warehouse's world: the island, the Loading Dock, the manifest row, the cast and the life). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { Env } from '../../shared/timeofday.mjs';
import type { WorldContext, WorldIsland, WorldPart, WorldPointer } from '../../world.mjs';
import type { BoatSlot, Blocks, BuoyCall, HarborClutter, HarborPlanSite, PackedLight } from './harbor.mjs';

export type Metres = readonly [number, number, number];

/** The island worker's site data for Harbor Warehouse (components/world/islands/harbor-warehouse/blockyBuild.ts HarborSite). */
export interface HarborWorldSite {
  plan: HarborPlanSite;
  partAnchors: Readonly<Record<string, Readonly<Record<string, Blocks>>>>;
  boatSlots: { queue: ReadonlyArray<BoatSlot>; idle: ReadonlyArray<BoatSlot>; entrance: Blocks; exit: Blocks };
  creatureSpots: { gullPosts: ReadonlyArray<Blocks>; crabSpots: ReadonlyArray<Blocks>; sealSpots: ReadonlyArray<Blocks>; dockCat: Blocks };
  clutter: ReadonlyArray<HarborClutter>;
  buoyLamps: ReadonlyArray<Blocks>;
  lampPosts: ReadonlyArray<Blocks>;
  fallBox: { x0: number; x1: number; z0: number; z1: number; axis: 'x' | 'z' };
  buoyCalls: ReadonlyArray<BuoyCall>;
  isletGlows: ReadonlyArray<ReadonlyArray<Blocks>>;
  light: PackedLight;
}

export interface HarborWorldInput {
  island: WorldIsland;
  islets: ReadonlyArray<WorldPart & { at: readonly [number, number, number]; fallBox: { x0: number; x1: number; z0: number; z1: number } | null }>;
  site: HarborWorldSite;
  pointer: WorldPointer;
}

/** One numbered crate of the manifest row; `value` null: hidden. */
export interface ManifestCrate {
  group: THREE.Group;
  mesh: THREE.Mesh;
  value: number | null;
  slot: number;
  set(n: number | null): void;
}

export interface ManifestRow {
  slots: number;
  pitch: number;
  x0: number;
  z: number;
  size: number;
  palletX: number;
  slotPosition(i: number): THREE.Vector3;
  crates: ManifestCrate[];
}

export interface DockCrate {
  group: THREE.Group;
  value: number;
}

export interface DockPlate {
  group: THREE.Group;
  value: number;
}

export interface HarborStage {
  group: THREE.Group;
  /** The sample's six input crates on the pallet (the island at rest). */
  crates: DockCrate[];
  plates: DockPlate[];
  manifest: ManifestRow;
}

export interface HarborLiving {
  cheer(on: boolean): void;
}

export interface HarborFinale {
  start(): void;
  reset(): void;
  update(dt: number, t: number): void;
  readonly busy: boolean;
}

export interface HarborWorld {
  name: string;
  bossy: Bossy;
  island: WorldIsland;
  materials: BlockyMaterials;
  stage: HarborStage;
  living: HarborLiving;
  finale: HarborFinale;
  pools: { solid: Particles; soft: Particles; glow: Particles };
  /** Set while a stage plays on Bossy: the cursor look rests. */
  control: { bossyBusy: boolean };
  /** Where Bossy hovers at rest (x, z in metres). */
  bossyRest: readonly [number, number];
  /** Where Bossy stands for his victory loop (x, z in metres). */
  stand: readonly [number, number];
  roots: THREE.Object3D[];
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: string): void;
  createDemo(extras: { stepOnce(step: number): void }): Promise<{ run(): void; update(dt: number): void; readonly running: boolean; length: number; skip(seconds: number): void }>;
  dispose(): void;
  inventory(): Record<string, number>;
}

export function createHarborWorld(ctx: WorldContext, input: HarborWorldInput): HarborWorld;
