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

/** D5: the game's audio bus, as the synth sees it: one context, the sfx bus input for events, the ambient bus input for the beds. */
export interface AudioIo {
  context: BaseAudioContext;
  events: AudioNode;
  beds: AudioNode;
}

export interface GameAudio {
  unlock(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  update(dt?: number, state?: AudioState): void;
  play(name: string, options?: { readonly delay?: number; /** How many steps up the scale the "pluck" sounds, 0 to 11. */ readonly step?: number }): void;
  windmillTick(): void;
  /** D5, with an AudioIo: the beds run while on (and the tab is shown). */
  setBeds(on: boolean): void;
  /** D5, with an AudioIo: stops the beds and the voices and takes the visibility listener off. */
  dispose(): void;
}

export function createAudio(ctx: AudioHost, io?: AudioIo): GameAudio;
