/** Types for bossy.mjs (Bossy at the workbench: glue to the blocky Bossy). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { BlockyMaterials } from '../blocky/materials.mjs';
import type { Particles } from '../blocky/shared/fx.mjs';
import type { Tweens } from '../blocky/shared/util.mjs';
import type { Bossy } from '../blocky/bossy.mjs';

/** A point in the step group's coordinates (origin: middle of the bench top, x right, y up, z to the player). */
export interface Point3 {
  x: number;
  y: number;
  z: number;
}

export interface StageBossyOptions {
  /** The room group (the stage's, offset from the step group): Bossy's root is added here. */
  parent: THREE.Object3D;
  materials: BlockyMaterials;
  tweens: Tweens;
  pools: { glow: Particles };
  reduced: boolean | (() => boolean);
  /** [x, z] in the room group's coordinates (default [3.1, -3.7]). */
  start?: readonly [number, number];
  scale?: number;
}

export interface StageBossy {
  root: THREE.Group;
  bossy: Bossy;
  /** The head follows a point; null: straight ahead. */
  look(target: Point3 | null): void;
  /** The right arm points at a point; null: arm down. */
  point(target: Point3 | null): void;
  /** Both arms up for `seconds` (default 1.3), then down. Resolves at the end. */
  cheer(seconds?: number): Promise<boolean>;
  /** Looks at the middle of the bench, arm down, no cheer. */
  idle(): void;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function createStageBossy(options: StageBossyOptions): StageBossy;
