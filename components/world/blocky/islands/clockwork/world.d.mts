/** Types for world.mjs (Clockwork Workshop's world: the island, the Assembly Floor, the mice and the life). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';
import type { Blocks } from './plan.mjs';
import type { HangingGear } from './plan.mjs';
import type { FallBox } from '../../island.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { Env } from '../../shared/timeofday.mjs';
import type { WorldContext, WorldIsland, WorldPart, WorldPointer } from '../../world.mjs';
import type { ClockworkStage } from './stage.mjs';

/** The island worker's site data for Clockwork Workshop (components/world/islands/clockwork-workshop/blockyBuild.ts ClockworkSite). */
export interface ClockworkWorldSite {
  slag: { x: number; z: number } | null;
  slagBox: FallBox | null;
  pipeEnd: Blocks | null;
  landmarkLift: number;
  hangingGears: ReadonlyArray<HangingGear>;
  rail: { x0: number; x1: number; z: number; y: number };
  mice: ReadonlyArray<{ x: number; z: number }>;
  clutter: number;
  isletDress: ReadonlyArray<{ glows: ReadonlyArray<Blocks>; gear: Blocks | null }>;
}

export interface ClockworkWorldInput {
  island: WorldIsland;
  islets: ReadonlyArray<WorldPart & { at: readonly [number, number, number]; fallBox: { x0: number; x1: number; z0: number; z1: number } | null }>;
  site: ClockworkWorldSite;
  pointer: WorldPointer;
}

export interface ClockworkWorld {
  name: string;
  bossy: Bossy;
  island: WorldIsland;
  materials: BlockyMaterials;
  stage: ClockworkStage;
  pools: { solid: Particles; soft: Particles; glow: Particles };
  /** Set while a stage plays on Bossy: the cursor look rests. */
  control: { bossyBusy: boolean };
  /** Where Bossy stands for his victory loop (x, z in metres). */
  stand: readonly [number, number];
  roots: THREE.Object3D[];
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: string): void;
  dispose(): void;
  inventory(): Record<string, number>;
}

export function createClockworkWorld(ctx: WorldContext, input: ClockworkWorldInput): ClockworkWorld;
