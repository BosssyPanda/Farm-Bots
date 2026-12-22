/** Types for world.mjs (Market Town's world: the island, the Sorting Row, the cast and the life). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';

import type { FallBox } from '../../island.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { Env } from '../../shared/timeofday.mjs';
import type { WorldContext, WorldIsland, WorldPart, WorldPointer } from '../../world.mjs';
import type { TownDress } from './town.mjs';

export type Metres = readonly [number, number, number];

/** The island worker's site data for Market Town (components/world/islands/market-town/blockyBuild.ts MarketSite). */
export interface MarketWorldSite {
  fall: FallBox;
  petals: ReadonlyArray<[number, number, number]>;
  dress: Omit<TownDress, 'islets'>;
}

export interface MarketWorldInput {
  island: WorldIsland;
  islets: ReadonlyArray<WorldPart & { at: readonly [number, number, number]; fallBox: { x0: number; x1: number; z0: number; z1: number } | null }>;
  site: MarketWorldSite;
  pointer: WorldPointer;
}

/** One crate stack on its brass tray; `slot` is where it started, it moves between slots when a swap plays. */
export interface RowStack {
  group: THREE.Group;
  tray: THREE.Mesh;
  crates: THREE.Mesh;
  height: number;
  slot: number;
  setHeight(blocks: number): void;
}

export interface RowPlate {
  group: THREE.Group;
  value: number;
  digits: THREE.Object3D | null;
  set(n: number): void;
}

export interface MarketStage {
  group: THREE.Group;
  stacks: RowStack[];
  plates: RowPlate[];
  slotPosition(i: number): THREE.Vector3;
  update(dt: number, t: number): void;
}

export interface MarketMoveParts {
  bracket: THREE.Object3D;
  goldTrays: THREE.Object3D[];
  lids: THREE.Object3D[];
  pennants: THREE.Group[];
  slotXs: number[];
}

export interface MarketLiving {
  ringBell(strikes?: number, gap?: number): void;
  cheer(on: boolean): void;
  burst(t: number): void;
}

export interface MarketWorld {
  name: string;
  bossy: Bossy;
  island: WorldIsland;
  materials: BlockyMaterials;
  stage: MarketStage;
  parts: MarketMoveParts;
  living: MarketLiving;
  pools: { solid: Particles; soft: Particles; glow: Particles };
  /** Set while a stage plays on Bossy: the cursor look rests. */
  control: { bossyBusy: boolean };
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

export function createMarketWorld(ctx: WorldContext, input: MarketWorldInput): MarketWorld;
