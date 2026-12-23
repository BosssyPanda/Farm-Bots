/** Types for life.mjs (windmill, hens, birds, fireflies, rain, waterfalls). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Kit } from './grid.mjs';
import type { Island } from './island.mjs';
import type { BlockyMaterials } from './materials.mjs';
import type { Particles } from './shared/fx.mjs';
import type { Env } from './shared/timeofday.mjs';
import type { Tweens } from './shared/util.mjs';
import type { GameAudio } from './shared/audio.mjs';

/** [x0, y0, z0, x1, y1, z1, colourName] */
export type PartBox = [number, number, number, number, number, number, string];

export interface LifeOptions {
  scene: THREE.Scene;
  land: THREE.Group;
  materials: BlockyMaterials;
  /** Reads the kit's anchors and glows, the fall, the petals and the coop yard. */
  island: { kit: Pick<Kit, 'anchors' | 'glows'> } & Pick<Island, 'fall' | 'petals' | 'coop'>;
  parts: { sailArm: () => PartBox[]; wheelSegment: () => PartBox[] };
  pools: { solid: Particles; soft: Particles; glow: Particles };
  tweens: Tweens;
  audio: Pick<GameAudio, 'play' | 'windmillTick'>;
  seed?: number;
}

export interface Life {
  root: THREE.Group;
  /** `eye`: where the camera is; birds fade out before they come close to it. */
  update(dt: number, t: number, env: Env, bossyPosition: THREE.Vector3, eye?: THREE.Vector3): void;
  addFall(x0: number, x1: number, z0: number, z1: number, yTop: number, length: number, parent?: THREE.Object3D, yWorld?: number): void;
  fallPoint: THREE.Vector3;
  celebrate(): void;
  startle(): void;
  counts: { birds: number; hens: number; glows: number; fireflies: number; rain: number };
}

export function createLife(options: LifeOptions): Life;
