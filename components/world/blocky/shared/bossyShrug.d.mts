/** Types for shared/bossyShrug.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';

export const SHRUG_SECONDS: number;

export interface Shrug {
  play(): void;
  /** 0 calm to 1 the full pose. */
  readonly weight: number;
  readonly playing: boolean;
  /** Each frame, after the world's update (which sets Bossy's own pose). */
  update(dt: number): void;
}

export function createShrug(bossyRoot: THREE.Object3D, options?: { reduced?: boolean }): Shrug;
