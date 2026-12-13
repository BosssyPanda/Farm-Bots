/** Types for shared/util.mjs. Keep in step with the implementation. */

/** Seeded random source: a function returning [0, 1). */
export function mulberry32(seed: number): () => number;
export function hash3(x: number, y: number, z: number): number;
export function hash2(x: number, y: number): number;
export function noise2(x: number, y: number): number;
export function fbm2(x: number, y: number, octaves?: number): number;

export class Emitter {
  on<T = unknown>(type: string, fn: (payload: T) => void): () => void;
  emit(type: string, payload?: unknown): void;
}

export const clamp: (v: number, a: number, b: number) => number;
export const lerp: (a: number, b: number, t: number) => number;
export const smoothstep: (a: number, b: number, v: number) => number;

export type EaseFn = (t: number) => number;
export const ease: {
  linear: EaseFn;
  inCubic: EaseFn;
  outCubic: EaseFn;
  inOutCubic: EaseFn;
  outQuad: EaseFn;
  inOutSine: EaseFn;
  outBack: EaseFn;
  outElastic: EaseFn;
};

export interface TweenOptions {
  duration?: number;
  ease?: EaseFn;
  delay?: number;
  onUpdate?: (e: number) => void;
  onDone?: () => void;
}

export interface Cancelable {
  cancel(): void;
}

export class Tweens {
  /** Live and just-finished tweens; finished ones are dropped on the next update. */
  readonly items: ReadonlyArray<{ readonly dead: boolean }>;
  to(obj: object, props: Record<string, number>, opts?: TweenOptions): Cancelable;
  update(dt: number): void;
  clear(): void;
}

export class Timeline {
  t: number;
  /** Scheduled callbacks; run or cancelled ones are dead until dropped. */
  readonly items: ReadonlyArray<{ readonly dead: boolean }>;
  at(delay: number, fn: () => void): Cancelable;
  update(dt: number): void;
  clear(): void;
}
