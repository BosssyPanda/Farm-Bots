/** Types for shared/audio.mjs. Keep in step with the implementation. */
import type { Env } from './timeofday.mjs';

export interface AudioHost {
  /** Read by update() when it is called without a state. */
  env?: Partial<Env>;
}

/** What update() reads; every field is 0..1 except waterfallDist (metres). */
export interface AudioState {
  night?: number;
  rain?: number;
  wind?: number;
  waterfallDist?: number;
  zoom?: number;
}

export interface GameAudio {
  unlock(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  update(dt?: number, state?: AudioState): void;
  play(name: string, options?: { delay?: number }): void;
  windmillTick(): void;
}

export function createAudio(ctx: AudioHost): GameAudio;
