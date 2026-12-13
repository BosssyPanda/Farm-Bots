/** Types for world.mjs (assembles the island, sky, life and Bossy). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from './bossy.mjs';
import type { CropField } from './bits.mjs';
import type { Island } from './island.mjs';
import type { Life } from './life.mjs';
import type { BlockyMaterials } from './materials.mjs';
import type { GameAudio } from './shared/audio.mjs';
import type { Rig } from './shared/camera.mjs';
import type { Env } from './shared/timeofday.mjs';
import type { Emitter, Timeline, Tweens } from './shared/util.mjs';

export interface WorldContext {
  scene: THREE.Scene;
  bus: Emitter;
  tweens: Tweens;
  timeline: Timeline;
  camera: THREE.PerspectiveCamera;
  audio: GameAudio;
  rig: Rig;
  renderer: { getPixelRatio(): number };
  /** Written by createWorld: the field's origin and size in metres and tiles. */
  field?: { x0: number; z0: number; cols: number; rows: number };
  /** Written by createWorld: named points in metres. */
  points: Record<string, THREE.Vector3>;
  env?: Env;
  ui: { counterScreenPos(): { x: number; y: number } };
  demo?: { running: boolean };
}

export interface BlockyWorld {
  name: string;
  bossy: Bossy;
  field: CropField;
  life: Life;
  island: Island;
  materials: BlockyMaterials;
  applyEnv(env: Env): void;
  update(dt: number, t: number): void;
  presetField(kind: 'ripe' | 'sprout' | 'mixed' | string): void;
  inventory(): Record<string, number>;
}

export function createWorld(ctx: WorldContext): BlockyWorld;
