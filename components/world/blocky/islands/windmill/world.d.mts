/** Types for world.mjs (Windmill Works' world: the island, the Mill Floor's parts, the cast and the life). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { Env } from '../../shared/timeofday.mjs';
import type { WorldContext, WorldIsland, WorldPart, WorldPointer } from '../../world.mjs';
import type { LitModel } from './build.mjs';

export interface WindmillWorldSite {
  fall: { x0: number; x1: number; z0: number; z1: number; axis?: 'x' | 'z' };
  chimneys: ReadonlyArray<readonly [number, number, number]>;
  sparks: ReadonlyArray<readonly [number, number, number]>;
  isletGlows: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>>;
  lit: { landmark: LitModel; wheel: LitModel; cat: LitModel; catStretch: LitModel; goose: LitModel; gooseFlap: LitModel; mouse: LitModel };
  stageLight: Readonly<Record<string, readonly [number, number]>>;
  towerOrigin: readonly [number, number, number];
}

export interface WindmillWorldInput {
  island: WorldIsland;
  islets: ReadonlyArray<WorldPart & { at: readonly [number, number, number]; fallBox: { x0: number; x1: number; z0: number; z1: number } | null }>;
  site: WindmillWorldSite;
  pointer: WorldPointer;
}

export type SackKey = 'flour' | 'hay' | 'barley' | 'sail_indigo';
export type Stripe = 'ember' | 'brass' | null;

export interface MillStage {
  root: THREE.Group;
  tape: { count: number; set(i: number, key: SackKey | null): void; notch(i: number, on: boolean): void; at(i: number): THREE.Vector3; slotGroup(i: number): THREE.Group };
  plates: { count: number; set(i: number, n: number | null, key: SackKey | null): void; at(i: number): THREE.Vector3 };
  lane: { count: number; set(i: number, spec: { height: number; stripe: Stripe; dots: number } | null): void; tag(i: number, blocks: number): void; at(i: number): THREE.Vector3 };
  ring: { group: THREE.Group; turn(steps: number): void; at(): THREE.Vector3 };
  slip: { group: THREE.Group; paper: THREE.Mesh; mark(kind: 'caught' | 'passed' | null): void; at(): THREE.Vector3 };
  post: {
    doors: THREE.Group[];
    governor: THREE.Group;
    needle: THREE.Group;
    column: THREE.Group;
    setOpen(k: number, withGovernor?: boolean): void;
    setSpeed(k: number): void;
    setNeedle(k: number): void;
    setTarget(k: number | null): void;
    setColumn(blocks: number | null): void;
    at(): THREE.Vector3;
    bulb(): THREE.Vector3;
  };
  rest(): void;
}

export interface WindmillCritters {
  update(dt: number, t: number): void;
  flap(on: boolean): void;
}

export interface WindmillWorld {
  name: string;
  bossy: Bossy;
  island: WorldIsland;
  materials: BlockyMaterials;
  stage: MillStage;
  landmark: { parts: Record<string, THREE.Group>; root: THREE.Group; hub: THREE.Vector3 };
  critters: WindmillCritters;
  life: { flourPuff(): void };
  pools: { solid: Particles; soft: Particles; glow: Particles };
  /** Set while a stage plays on Bossy: the cursor look rests. `sailLoad` (0..1): the run's queue, the sails' speed. */
  control: { bossyBusy: boolean; sailLoad: number };
  /** Where Bossy stands for his victory loop (x, z in metres). */
  stand: readonly [number, number];
  /** The win's island half; `true` is the reduced-motion version. */
  celebrate(reduced: boolean): void;
  roots: THREE.Object3D[];
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: string): void;
  dispose(): void;
  inventory(): Record<string, number>;
}

export function createWindmillWorld(ctx: WorldContext, input: WindmillWorldInput): WindmillWorld;
