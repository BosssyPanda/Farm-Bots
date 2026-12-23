/** Types for bossy.mjs (Bossy built from blocks). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { BlockyMaterials } from './materials.mjs';
import type { Particles } from './shared/fx.mjs';
import type { EaseFn, Cancelable, Tweens } from './shared/util.mjs';

/** D7: the default seed of the victory trail's random source. */
export const TRAIL_SEED: number;

export interface BossyOptions {
  scene: THREE.Scene;
  materials: BlockyMaterials;
  tweens: Tweens;
  pools: { glow: Particles };
  /** Start position in metres: [x, groundY, z]. */
  start: readonly [number, number, number];
  /** D7: seed of the victory trail's random source. */
  seed?: number;
  /** D7: true sets the bob amplitude to 0. */
  reducedMotion?: boolean;
  /** False: he does not follow save.cosmetics.equipped (pictures of one skin). Default true. */
  followSkin?: boolean;
}

export interface BossyState {
  yaw: number;
  yawGoal: number;
  x: number;
  z: number;
  baseY: number;
  lift: number;
  pitch: number;
  roll: number;
  dip: number;
  cheer: number;
  loop: number;
  looping: boolean;
  look: THREE.Vector3 | null;
  prevX: number;
  prevZ: number;
  speed: number;
  idle: number;
}

export interface Bossy {
  root: THREE.Group;
  state: BossyState;
  readonly position: THREE.Vector3;
  update(dt: number, t: number): void;
  place(x: number, z: number): void;
  moveTo(x: number, z: number, duration: number, easing?: EaseFn): Cancelable;
  face(yaw: number): void;
  dip(): void;
  cheer(on: boolean): void;
  lookAt(v: THREE.Vector3 | null): void;
  victoryLoop(duration?: number, radius?: number, onDone?: () => void): void;
  /** Swaps the boxes of his parts (skins/index.mjs skinParts); no argument puts Foreman Classic back. */
  setModel(parts?: BossyParts): void;
  /** Wears a skin by id now (null = Foreman Classic); he does this by himself from shared/equipped.mjs. */
  wear(id: string | null): void;
  /** The skin id he wears at the moment, null for Foreman Classic. */
  readonly skin: string | null;
}

export type BossyBox = readonly [number, number, number, number, number, number, string | readonly number[], (0 | 1)?];
export interface BossyPart {
  pivot: readonly [number, number, number];
  boxes: ReadonlyArray<BossyBox>;
}
export interface BossyParts {
  body: BossyPart;
  head: BossyPart;
  armL: BossyPart;
  armR: BossyPart;
  rotors?: ReadonlyArray<BossyPart>;
}

export function createBossy(options: BossyOptions): Bossy;
