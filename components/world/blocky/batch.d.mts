/** Types for batch.mjs (draw-call batching of meshes that share a geometry and a material). Keep in step with the implementation. */
import type { Object3D, Scene } from 'three';

export interface Batcher {
  /** Call every frame after the originals moved: regroups by geometry and writes the instance matrices. */
  update(): void;
  dispose(): void;
  /** Instanced draws in use right now. */
  readonly calls: number;
  /** Meshes under the roots (the ones hidden from the camera). */
  readonly meshes: number;
}

export function createBatcher(roots: ReadonlyArray<Object3D>, scene: Scene): Batcher;
