/**
 * Audio buses (AGENTS.md 6.4): music, sfx, voice and ambient, each a Web Audio
 * gain node feeding one master gain. Nothing is created until unlock() runs inside
 * a user gesture (browsers keep audio suspended until then). Volumes and mute come
 * from the settings store; mute silences the master.
 *
 * Music sits behind a duck gain that drops it 6 dB while any cinematic or Bossy
 * line holds a duck. Sound effects are synthesized (no audio files) and capped at
 * 12 per second: the excess is dropped and counted, never queued.
 */
import tokens from "@/lib/design/tokens.json";
import { AUDIO_BUSES, getSettings, subscribeSettings, type AudioBusName } from "@/lib/stores/settings";

export type AudioContextLike = Pick<
  AudioContext,
  | "state"
  | "currentTime"
  | "sampleRate"
  | "destination"
  | "resume"
  | "createGain"
  | "createOscillator"
  | "createBiquadFilter"
  | "createBufferSource"
  | "createBuffer"
  | "createStereoPanner"
>;

export type SfxId = "press";
export type DuckReason = "cinematic" | "bossy-line";
export type BusInputName = AudioBusName | "master";
/** pending: the browser has not resumed audio yet (no user gesture, or interrupted). */
export type UnlockStatus = "running" | "pending" | "unsupported" | "failed";
export type PlaySfxStatus = "played" | "muted" | "locked" | "capped" | "unsupported";

export interface AudioSettings {
  readonly volumes: Readonly<Record<AudioBusName, number>>;
  readonly muted: boolean;
}

export interface PlaySfxOptions {
  /** -1 (left) to 1 (right); clamped. */
  readonly pan?: number;
  /** Random pitch spread as a fraction, 0 to 0.5. Default 0.05 (plus or minus 5 %). */
  readonly pitchJitter?: number;
}

export interface AudioBusStats {
  readonly played: number;
  /** Sound effects dropped by the 12-per-second cap. */
  readonly dropped: number;
  readonly ducking: boolean;
  readonly lastError: string | null;
}

export interface AudioBusDeps {
  /** Returns null where the browser has no Web Audio. */
  readonly createContext: () => AudioContextLike | null;
  /** Milliseconds, for the rate cap. */
  readonly now: () => number;
  /** 0 to 1, for pitch jitter and the noise buffer. */
  readonly random: () => number;
  readonly settings: AudioSettings;
}

export interface AudioBus {
  /** Call from a pointerdown or keydown handler: creates and resumes the context. */
  unlock(): Promise<UnlockStatus>;
  playSfx(id: SfxId, options?: PlaySfxOptions): PlaySfxStatus;
  /**
   * Counts one event of a sound the caller makes itself on the sfx bus (the world's synth): the same gate as playSfx.
   * "played" means go (and it is counted); anything else means stay silent. Over 12 in a second is dropped, never queued.
   */
  admitSfx(): PlaySfxStatus;
  /** The one context once unlock() has made it (the world's synth builds on it); null before. */
  context(): AudioContextLike | null;
  /** Ducks music until the returned release runs (idempotent). */
  duck(reason: DuckReason): () => void;
  applySettings(settings: AudioSettings): void;
  /** The gain node to connect a source to, or null before unlock. */
  busInput(name: BusInputName): AudioNode | null;
  stats(): AudioBusStats;
}

/** -6 dB as a gain factor. */
export const DUCK_GAIN = 10 ** (-6 / 20);
export const SFX_CAP_PER_SECOND = 12;
const CAP_WINDOW_MS = 1000;
const DEFAULT_PITCH_JITTER = 0.05;
const MAX_PITCH_JITTER = 0.5;
/** setTargetAtTime time constants (s): quick enough to feel instant, slow enough not to click. */
const VOLUME_SMOOTHING_S = 0.015;
const DUCK_ATTACK_S = 0.04;
const DUCK_RELEASE_S = 0.15;

/**
 * The tactile press click (founder ruling: a soft 40 ms click). A sine "body"
 * falling an octave gives the soft thock; an 8 ms low-passed noise burst gives the
 * edge of the click. Both end on an exponential decay well below audibility.
 */
export const PRESS_CLICK = {
  bodyStartHz: 1320,
  bodyEndHz: 660,
  bodyDropS: 0.03,
  attackS: 0.002,
  bodyPeak: 0.28,
  /** Exponential ramps cannot reach 0: about -66 dB. */
  floor: 0.0005,
  tailS: 0.002,
  noiseS: 0.008,
  noisePeak: 0.12,
  noiseAttackS: 0.0005,
  noiseCutoffHz: 2800,
  noiseQ: 0.7,
} as const;
const PRESS_LENGTH_S = tokens.feel.pressSoundMs / 1000;

interface Graph {
  readonly context: AudioContextLike;
  readonly master: GainNode;
  readonly buses: Readonly<Record<AudioBusName, GainNode>>;
  readonly duck: GainNode;
  readonly noise: AudioBuffer;
}

interface Voice {
  readonly pan: number;
  readonly pitch: number;
}

/** Reads the state afresh each call: resume() changes it, which TypeScript's narrowing cannot see. */
function isRunning(context: AudioContextLike): boolean {
  return context.state === "running";
}

function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function writeSettings(graph: Graph, settings: AudioSettings, write: (param: AudioParam, value: number) => void): void {
  write(graph.master.gain, settings.muted ? 0 : 1);
  for (const name of AUDIO_BUSES) write(graph.buses[name].gain, settings.volumes[name]);
}

function makeNoise(context: AudioContextLike, random: () => number): AudioBuffer {
  const length = Math.round(PRESS_CLICK.noiseS * context.sampleRate);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i += 1) samples[i] = random() * 2 - 1;
  return buffer;
}

/** Node order matters to nobody but the tests: master, music, duck, sfx, voice, ambient. */
function buildGraph(context: AudioContextLike, settings: AudioSettings, ducking: boolean, random: () => number): Graph {
  const master = context.createGain();
  master.connect(context.destination);
  const music = context.createGain();
  const duck = context.createGain();
  music.connect(duck);
  duck.connect(master);
  const sfx = context.createGain();
  const voice = context.createGain();
  const ambient = context.createGain();
  for (const node of [sfx, voice, ambient]) node.connect(master);
  const graph: Graph = { context, master, buses: { music, sfx, voice, ambient }, duck, noise: makeNoise(context, random) };
  const start = context.currentTime;
  duck.gain.setValueAtTime(ducking ? DUCK_GAIN : 1, start);
  writeSettings(graph, settings, (param, value) => param.setValueAtTime(value, start));
  return graph;
}

function playPressClick(graph: Graph, voice: Voice): void {
  const { context } = graph;
  const start = context.currentTime;
  const end = start + PRESS_LENGTH_S;
  const panner = context.createStereoPanner();
  panner.pan.setValueAtTime(voice.pan, start);
  panner.connect(graph.buses.sfx);

  const body = context.createOscillator();
  const bodyGain = context.createGain();
  body.type = "sine";
  body.frequency.setValueAtTime(PRESS_CLICK.bodyStartHz * voice.pitch, start);
  body.frequency.exponentialRampToValueAtTime(PRESS_CLICK.bodyEndHz * voice.pitch, start + PRESS_CLICK.bodyDropS);
  bodyGain.gain.setValueAtTime(0, start);
  bodyGain.gain.linearRampToValueAtTime(PRESS_CLICK.bodyPeak, start + PRESS_CLICK.attackS);
  bodyGain.gain.exponentialRampToValueAtTime(PRESS_CLICK.floor, end);
  body.connect(bodyGain).connect(panner);

  const tick = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const tickGain = context.createGain();
  tick.buffer = graph.noise;
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(PRESS_CLICK.noiseCutoffHz * voice.pitch, start);
  filter.Q.setValueAtTime(PRESS_CLICK.noiseQ, start);
  tickGain.gain.setValueAtTime(0, start);
  tickGain.gain.linearRampToValueAtTime(PRESS_CLICK.noisePeak, start + PRESS_CLICK.noiseAttackS);
  tickGain.gain.exponentialRampToValueAtTime(PRESS_CLICK.floor, start + PRESS_CLICK.noiseS);
  tick.connect(filter).connect(tickGain).connect(panner);

  body.onended = () => {
    for (const node of [body, bodyGain, tick, filter, tickGain, panner]) node.disconnect();
  };
  body.start(start);
  body.stop(end + PRESS_CLICK.tailS);
  tick.start(start);
  tick.stop(start + PRESS_CLICK.noiseS);
}

const SYNTHS: Readonly<Record<SfxId, (graph: Graph, voice: Voice) => void>> = { press: playPressClick };

function readVoice(options: PlaySfxOptions, random: () => number): Voice {
  const jitter = options.pitchJitter ?? DEFAULT_PITCH_JITTER;
  if (!(jitter >= 0 && jitter <= MAX_PITCH_JITTER)) {
    throw new RangeError(`pitchJitter must be between 0 and ${MAX_PITCH_JITTER}, got ${jitter}`);
  }
  const pan = options.pan ?? 0;
  if (!Number.isFinite(pan)) throw new RangeError(`pan must be a finite number, got ${pan}`);
  return { pan: Math.min(1, Math.max(-1, pan)), pitch: 1 + (random() * 2 - 1) * jitter };
}

class WebAudioBus implements AudioBus {
  private graph: Graph | null = null;
  private available: "unknown" | "unsupported" | "failed" = "unknown";
  private settings: AudioSettings;
  private resuming: Promise<void> | null = null;
  private recent: readonly number[] = [];
  private played = 0;
  private dropped = 0;
  private lastError: string | null = null;
  private readonly holds = new Set<symbol>();

  constructor(private readonly deps: AudioBusDeps) {
    this.settings = deps.settings;
  }

  async unlock(): Promise<UnlockStatus> {
    const graph = this.ensureGraph();
    if (!graph) return this.available === "failed" ? "failed" : "unsupported";
    if (isRunning(graph.context)) return "running";
    this.resuming ??= graph.context.resume().finally(() => {
      this.resuming = null;
    });
    try {
      await this.resuming;
    } catch (error) {
      this.lastError = describeError(error);
      return "failed";
    }
    return isRunning(graph.context) ? "running" : "pending";
  }

  playSfx(id: SfxId, options: PlaySfxOptions = {}): PlaySfxStatus {
    const voice = readVoice(options, this.deps.random);
    const status = this.admitSfx();
    if (status === "played" && this.graph) SYNTHS[id](this.graph, voice);
    return status;
  }

  admitSfx(): PlaySfxStatus {
    const graph = this.graph;
    if (!graph) return this.available === "unknown" ? "locked" : "unsupported";
    if (!isRunning(graph.context)) return "locked";
    if (this.settings.muted || this.settings.volumes.sfx === 0) return "muted";
    const now = this.deps.now();
    this.recent = this.recent.filter((at) => now - at < CAP_WINDOW_MS);
    if (this.recent.length >= SFX_CAP_PER_SECOND) {
      this.dropped += 1;
      return "capped";
    }
    this.recent = [...this.recent, now];
    this.played += 1;
    return "played";
  }

  context(): AudioContextLike | null {
    return this.graph?.context ?? null;
  }

  duck(reason: DuckReason): () => void {
    const hold = Symbol(reason);
    this.holds.add(hold);
    if (this.holds.size === 1) this.setDuck(true);
    return () => {
      if (!this.holds.delete(hold)) return;
      if (this.holds.size === 0) this.setDuck(false);
    };
  }

  applySettings(next: AudioSettings): void {
    this.settings = next;
    const graph = this.graph;
    if (!graph) return;
    const now = graph.context.currentTime;
    writeSettings(graph, next, (param, value) => param.setTargetAtTime(value, now, VOLUME_SMOOTHING_S));
  }

  busInput(name: BusInputName): AudioNode | null {
    if (!this.graph) return null;
    return name === "master" ? this.graph.master : this.graph.buses[name];
  }

  stats(): AudioBusStats {
    return { played: this.played, dropped: this.dropped, ducking: this.holds.size > 0, lastError: this.lastError };
  }

  private ensureGraph(): Graph | null {
    if (this.graph) return this.graph;
    try {
      const context = this.deps.createContext();
      if (!context) {
        this.available = "unsupported";
        return null;
      }
      this.graph = buildGraph(context, this.settings, this.holds.size > 0, this.deps.random);
      return this.graph;
    } catch (error) {
      this.available = "failed";
      this.lastError = describeError(error);
      return null;
    }
  }

  private setDuck(on: boolean): void {
    if (!this.graph) return;
    const { duck, context } = this.graph;
    duck.gain.setTargetAtTime(on ? DUCK_GAIN : 1, context.currentTime, on ? DUCK_ATTACK_S : DUCK_RELEASE_S);
  }
}

/** A bus over injected Web Audio, clock and randomness (tests pass fakes). */
export function createAudioBus(deps: AudioBusDeps): AudioBus {
  return new WebAudioBus(deps);
}

function createBrowserContext(): AudioContextLike | null {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") return null;
  return new window.AudioContext({ latencyHint: "interactive" });
}

let shared: AudioBus | null = null;

/** The app's one audio bus, following the settings store. */
export function getAudioBus(): AudioBus {
  if (shared) return shared;
  const bus = createAudioBus({
    createContext: createBrowserContext,
    now: () => performance.now(),
    random: Math.random,
    settings: getSettings(),
  });
  subscribeSettings((state) => bus.applySettings(state));
  shared = bus;
  return bus;
}
