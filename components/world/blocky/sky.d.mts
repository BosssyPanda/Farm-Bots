/** Types for sky.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Env } from './shared/timeofday.mjs';

export interface SkyOptions {
  fallAt?: THREE.Vector3;
}

export interface Sky {
  group: THREE.Group;
  cloudCount: number;
  clouds: number;
  apply(env: Env): void;
  update(t: number, pixelRatio: number): void;
}

export function createSky(scene: THREE.Scene, seed?: number, options?: SkyOptions): Sky;
