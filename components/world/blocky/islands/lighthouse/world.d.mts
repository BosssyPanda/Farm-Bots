/** Types for world.mjs (Signal Lighthouse's world: the island, the Signal Deck's readout, the beam, the ships and the life). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { FallBox } from '../../island.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { Env } from '../../shared/timeofday.mjs';
import type { WorldContext, WorldIsland, WorldPart, WorldPointer } from '../../world.mjs';
import type { DeckState, LampTone } from './deckReadout.mjs';
import type { MovingPart } from './plan.mjs';

/** The island worker's site data for Signal Lighthouse (components/world/islands/signal-lighthouse/blockyBuild.ts LighthouseSite). */
export interface LighthouseWorldSite {
  fall: FallBox;
  deck: { at: { x: number; z: number }; truth: { x: number; z: number } };
  tower: { at: { x: number; z: number }; dy: number };
  moving: { flags: ReadonlyArray<MovingPart>; skiff: MovingPart | null };
  isletNames: ReadonlyArray<string>;
  isletBells: ReadonlyArray<MovingPart | null>;
  isletGlows: ReadonlyArray<ReadonlyArray<ReadonlyArray<number>>>;
}

export interface LighthouseWorldInput {
  island: WorldIsland;
  islets: ReadonlyArray<WorldPart & { at: readonly [number, number, number]; fallBox: { x0: number; x1: number; z0: number; z1: number } | null }>;
  site: LighthouseWorldSite;
  pointer: WorldPointer;
}

/** The Signal Deck's drawn readout: the state it shows now, and the calls the stage uses to change it. */
export interface DeckView {
  readonly root: THREE.Group;
  readonly state: DeckState;
  set(state: DeckState, animate?: boolean): void;
  setLamps(tones: ReadonlyArray<LampTone>, animate?: boolean): void;
  reduced(value: boolean): void;
  light(value: number): void;
  update(dt: number, t: number): void;
  dispose(): void;
}

export interface LighthouseShip {
  g: THREE.Group;
  blink: number;
  offset: number;
}

export interface LighthouseWorld {
  name: string;
  bossy: Bossy;
  island: WorldIsland;
  materials: BlockyMaterials;
  pools: { solid: Particles; soft: Particles; glow: Particles };
  deck: DeckView;
  /** Set by the stage while it plays: `bossyBusy` rests the cursor look, `beamHold` (0 or 1) holds the beam south, `beamPulse` (0 to 1) flashes it, `deckBusy` holds the win's flourish while the stage still shows the run. */
  control: { bossyBusy: boolean; beamHold: number; beamPulse: number; deckBusy: boolean };
  beam: { yaw: number };
  ships: { ships: LighthouseShip[] };
  flock: { lift: number };
  winFx: { start(): void; reset(): void; readonly flash: number; readonly windows: number };
  /** Where Bossy stands for his victory loop (x, z in metres). */
  stand: readonly [number, number];
  roots: THREE.Object3D[];
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: string): void;
  dispose(): void;
  inventory(): Record<string, number>;
}

export function createLighthouseWorld(ctx: WorldContext, input: LighthouseWorldInput): LighthouseWorld;
