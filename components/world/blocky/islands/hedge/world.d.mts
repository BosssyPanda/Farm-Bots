/** Types for world.mjs (Hedge Maze's world: the island, the Call Rail, the cast and the life). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';
import type { FallBox } from '../../island.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { Env } from '../../shared/timeofday.mjs';
import type { WorldContext, WorldIsland, WorldPart, WorldPointer } from '../../world.mjs';

/** The island worker's site data for Hedge Maze (components/world/islands/hedge-maze/blockyBuild.ts HedgeSite). */
export interface HedgeWorldSite {
  fall: FallBox;
  lampPosts: ReadonlyArray<readonly [number, number, number]>;
  isletGlows: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>;
  clutter: number;
}

export interface HedgeWorldInput {
  island: Pick<WorldIsland, 'solid' | 'water' | 'bits' | 'light' | 'anchors' | 'glows' | 'inventory'>;
  islets: ReadonlyArray<WorldPart & { at: readonly [number, number, number]; fallBox: { x0: number; x1: number; z0: number; z1: number } | null }>;
  site: HedgeWorldSite;
  pointer: WorldPointer;
}

export type CallTone = 'call' | 'gold' | 'red';

export interface CallRail {
  group: THREE.Group;
  /** The cube's foot on slot 0, in metres. */
  slot: THREE.Vector3;
  rest(): void;
  begin(argsText: string, reduced: boolean): void;
  finish(valueText: string, tone: 'gold' | 'red', reduced: boolean): void;
  overflow(reduced: boolean): void;
  whenReturned(fn: () => void): void;
  lift(to: { x: number; y: number; z: number }, seconds: number, onArrive?: () => void): void;
  update(dt: number): void;
  readonly busy: boolean;
  state(): { visible: boolean; text: string; tone: CallTone; returned: boolean; flying: boolean };
}

export interface HedgeTree {
  top: THREE.Vector3;
  lightNode(index: number, on: boolean): void;
  lightAll(on: boolean): void;
}

export interface HedgeCast {
  hedgehogs: unknown[];
  owl: unknown;
  curl(on: boolean): void;
  update(dt: number, t: number, bossy: { x: number; z: number } | null): void;
}

export interface HedgeWorld {
  name: string;
  bossy: Bossy;
  materials: BlockyMaterials;
  rail: CallRail;
  tree: HedgeTree;
  cast: HedgeCast;
  pools: { solid: Particles; soft: Particles; glow: Particles };
  /** Set while a stage plays on Bossy: the cursor look rests. */
  control: { bossyBusy: boolean };
  /** Where Bossy hovers while a call plays (x, z in metres). */
  stand: readonly [number, number];
  roots: THREE.Object3D[];
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: string): void;
  dispose(): void;
  inventory(): Record<string, number>;
}

export function createHedgeWorld(ctx: WorldContext, input: HedgeWorldInput): HedgeWorld;
