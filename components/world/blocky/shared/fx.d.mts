/** Types for shared/fx.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';

export interface SpawnOptions {
  x: number;
  y: number;
  z: number;
  vx?: number;
  vy?: number;
  vz?: number;
  life?: number;
  delay?: number;
  size?: number;
  endSize?: number;
  color: THREE.Color;
  gravity?: number;
  drag?: number;
  spin?: number;
  target?: THREE.Vector3;
  arc?: number;
  onDone?: () => void;
  fadeIn?: number;
}

export interface ParticlesOptions {
  glow?: boolean;
  opacity?: number;
  shape?: THREE.BufferGeometry | null;
}

export class Particles {
  constructor(scene: THREE.Scene, capacity: number, options?: ParticlesOptions);
  capacity: number;
  glow: boolean;
  tint: THREE.Color;
  spawn(options: SpawnOptions): unknown;
  update(dt: number): void;
  clear(): void;
}

export const FIREWORK_PALETTES: number[][];

export interface FireworkOptions {
  glow: Particles;
  at: (delay: number, fn: () => void) => unknown;
  from: THREE.Vector3;
  apex: THREE.Vector3;
  palette: number[];
  rnd: () => number;
  onBurst?: () => void;
}

export function launchFirework(options: FireworkOptions): void;

/** A THREE.Color from a hex value, scaled by `gain` (default 1). */
export function srgb(hex: number, gain?: number): THREE.Color;
