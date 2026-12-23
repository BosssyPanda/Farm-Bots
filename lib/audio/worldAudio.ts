/**
 * The world's sound on the game's one audio bus (design.md change 8). The sample's synth (components/world/blocky/shared/audio.mjs)
 * is built on the bus's context once the player has pressed or typed: its events go into the sfx bus, its beds (wind, birds,
 * crickets, rain, the waterfall) into the ambient bus, so the Effects and Ambient sliders and the mute reach all of it and there is
 * only the one context. Nothing is built, loaded to play or heard before the first press or key, and with mute on no gesture opens
 * a context.
 *
 * A screen or a stage takes a handle with acquireWorldAudio() and gives it back with release(); the last release stops the beds,
 * the voices, the duck and the listeners. The synth's code is its own chunk, loaded when the first handle is taken (the 3D stage
 * or a screen with answers), never with a page's first load.
 */
import { getAudioBus, type AudioBus, type PlaySfxStatus } from "./bus";
import { getSettings } from "@/lib/stores/settings";

export type AnswerTone = "right" | "right2" | "right3" | "right4" | "right5" | "right6" | "wrong";

/** What the synth takes from the game (mirrors AudioIo in shared/audio.d.mts). */
export interface SynthIo {
  readonly context: BaseAudioContext;
  readonly events: AudioNode;
  readonly beds: AudioNode;
}

/** The stage's sky and camera, each 0..1 except the distance (metres). */
export interface BedState {
  readonly night: number;
  readonly rain: number;
  readonly wind: number;
  readonly waterfallDist: number;
  readonly zoom: number;
}

/** `step`: how many steps up the scale the "pluck" sounds (0 to 11), for harvests in a row. */
export interface PlayOptions {
  readonly delay?: number;
  readonly step?: number;
}

export interface Synth {
  unlock(): void;
  play(name: string, options?: PlayOptions): void;
  windmillTick(): void;
  update(dt: number, state: BedState): void;
  setBeds(on: boolean): void;
  dispose(): void;
}

export type SynthFactory = (io: SynthIo) => Synth;

/** One line of the dev log: what the world asked for, what it became, and what the bus said. */
export interface AudioLogEntry {
  readonly name: string;
  /** The synth's name for it; null when the sound stays silent. */
  readonly sound: string | null;
  readonly status: PlaySfxStatus | "unknown" | "silent" | "no-synth" | "throttled";
  /** Milliseconds on the page's clock. */
  readonly at: number;
  /** The stage's frame count when it asked (the picture's frame), or null for a screen. */
  readonly frame: number | null;
}

export interface WorldAudio {
  /** The world's `play`: a name the synth has, an island's own name mapped to the nearest approved sound, or silence. */
  play(name: string, options?: PlayOptions): void;
  windmillTick(): void;
  /** Once a frame while the island is shown; the beds run while the ambient bus is audible. */
  update(dt: number, state: BedState): void;
  /** Sounds count from here on (the host's warm-up runs the world before the first picture). */
  arm(): void;
  release(): void;
}

export interface AcquireOptions {
  readonly armed?: boolean;
  /** The stage's frame count, written into the dev log next to each sound. */
  readonly frame?: () => number;
}

export interface WorldAudioDeps {
  readonly bus: () => AudioBus;
  readonly loadSynth: () => Promise<SynthFactory>;
  readonly settings: () => { readonly muted: boolean; readonly volumes: { readonly ambient: number } };
  readonly now: () => number;
  readonly eventTarget: () => Pick<Window, "addEventListener" | "removeEventListener"> | null;
}

/** The island names the synth does not have, and the one of its sounds each stands for; null: silence (no fitting sound). */
export const SOUND_ALIASES: Readonly<Record<string, string | null>> = Object.freeze({
  cratethud: "pop",
  shipbell: "bell",
  chain: "crackle",
  tick: "click",
  knock: "click",
  creak: "windmillTick",
  gull: null,
  foghorn: null,
  shiphorn: null,
  lap: null,
});

const SYNTH_SOUNDS: ReadonlySet<string> = new Set(["click", "pluck", "pop", "whoosh", "firework", "crackle", "bell", "fanfare", "splash", "cluck", "right", "right2", "right3", "right4", "right5", "right6", "wrong"]);
/** The fanfare's length in the synth: 3 notes 0.12 s apart, the last one held 0.6 s with a 0.25 s tail, plus the world's delay. */
export const FANFARE_SECONDS = 1.25;
/** The synth's own creak limit (shared/audio.mjs), kept here so a throttled tick never counts against the bus's 12 a second. */
const CREAK_GAP_MS = 400;
const LOG_LIMIT = 200;
const GESTURES = ["pointerdown", "keydown"] as const;

const LOG: AudioLogEntry[] = [];

/** The dev log of this page's world sounds (newest last), for the proof run and the console; capped at 200. */
export function getAudioLog(): readonly AudioLogEntry[] {
  return LOG;
}

function record(entry: AudioLogEntry): void {
  LOG.push(entry);
  if (LOG.length > LOG_LIMIT) LOG.splice(0, LOG.length - LOG_LIMIT);
}

class Hub {
  private refs = 0;
  private synth: Synth | null = null;
  private factory: SynthFactory | null = null;
  private loading: Promise<void> | null = null;
  private listening = false;
  private lastCreak = -Infinity;
  private nextId = 0;
  /** The handles that have called update(), by acquire order: only the newest drives the beds, and the beds end with the last of them. */
  private readonly drivers = new Set<number>();
  private readonly holds = new Map<symbol, { release: () => void; timer: ReturnType<typeof setTimeout> }>();

  constructor(private readonly deps: WorldAudioDeps) {}

  acquire(options: AcquireOptions): WorldAudio {
    this.refs += 1;
    if (this.refs === 1) this.listen();
    this.load();
    this.ensureSynth();
    let armed = options.armed ?? true;
    let released = false;
    const id = this.nextId++;
    const frame = (): number | null => options.frame?.() ?? null;
    const log = (name: string, sound: string | null, status: AudioLogEntry["status"]): void => {
      record({ name, sound, status, at: this.deps.now(), frame: frame() });
    };
    const live = (): Synth | null => (released ? null : this.synth);
    return {
      arm: () => {
        armed = true;
      },
      play: (name, playOptions) => {
        const synth = live();
        if (!armed) return;
        if (Object.hasOwn(SOUND_ALIASES, name) && SOUND_ALIASES[name] === null) return log(name, null, "silent");
        const sound = Object.hasOwn(SOUND_ALIASES, name) ? SOUND_ALIASES[name] : name;
        if (sound === null || sound === undefined || (sound !== "windmillTick" && !SYNTH_SOUNDS.has(sound))) return log(name, null, "unknown");
        if (synth === null) return log(name, sound, "no-synth");
        if (sound === "windmillTick") return this.creak(synth, name, log);
        const status = this.deps.bus().admitSfx();
        log(name, sound, status);
        if (status !== "played") return;
        if (sound === "fanfare") this.duckFor((playOptions?.delay ?? 0) + FANFARE_SECONDS);
        synth.play(sound, playOptions);
      },
      windmillTick: () => {
        const synth = live();
        if (!armed) return;
        if (synth === null) return log("windmillTick", "windmillTick", "no-synth");
        this.creak(synth, "windmillTick", log);
      },
      update: (dt, state) => {
        const synth = live();
        if (!armed || synth === null) return;
        this.drivers.add(id);
        if (id < Math.max(...this.drivers)) return;
        const settings = this.deps.settings();
        const context = this.deps.bus().context();
        const on = !settings.muted && settings.volumes.ambient > 0 && context !== null && context.state === "running";
        synth.setBeds(on);
        if (on) synth.update(dt, state);
      },
      release: () => {
        if (released) return;
        released = true;
        this.refs -= 1;
        if (this.drivers.delete(id) && this.drivers.size === 0) this.synth?.setBeds(false);
        if (this.refs === 0) this.stop();
      },
    };
  }

  private creak(synth: Synth, name: string, log: (name: string, sound: string | null, status: AudioLogEntry["status"]) => void): void {
    const now = this.deps.now();
    if (now - this.lastCreak < CREAK_GAP_MS) return log(name, "windmillTick", "throttled");
    const status = this.deps.bus().admitSfx();
    log(name, "windmillTick", status);
    if (status !== "played") return;
    this.lastCreak = now;
    synth.windmillTick();
  }

  /** The music sits 6 dB lower for as long as the fanfare sounds. */
  private duckFor(seconds: number): void {
    const hold = Symbol("fanfare");
    const release = this.deps.bus().duck("cinematic");
    const timer = setTimeout(() => {
      this.holds.delete(hold);
      release();
    }, seconds * 1000);
    this.holds.set(hold, { release, timer });
  }

  private onGesture = (): void => {
    if (this.deps.settings().muted) return;
    const bus = this.deps.bus();
    if (this.synth !== null && bus.context()?.state === "running") return;
    void bus.unlock().then(() => this.ensureSynth());
  };

  /** Presses are the browser's gesture: the first one anywhere on the page unlocks the bus (unless mute is on). */
  private listen(): void {
    const target = this.deps.eventTarget();
    if (target === null || this.listening) return;
    this.listening = true;
    for (const type of GESTURES) target.addEventListener(type, this.onGesture, { capture: true, passive: true });
  }

  private load(): void {
    if (this.factory !== null || this.loading !== null) return;
    this.loading = this.deps.loadSynth().then(
      (factory) => {
        this.factory = factory;
        this.ensureSynth();
      },
      (error: unknown) => {
        this.loading = null;
        throw error;
      },
    );
    void this.loading.catch(() => undefined);
  }

  /** Builds the synth on the bus's context as soon as there is one (after the first press) and the synth's code is here. */
  private ensureSynth(): void {
    if (this.synth !== null || this.factory === null || this.refs === 0) return;
    const bus = this.deps.bus();
    const context = bus.context();
    const events = bus.busInput("sfx");
    const beds = bus.busInput("ambient");
    if (context === null || events === null || beds === null) return;
    const synth = this.factory({ context: context as unknown as BaseAudioContext, events, beds });
    synth.unlock();
    this.synth = synth;
  }

  private stop(): void {
    const target = this.deps.eventTarget();
    if (target !== null && this.listening) for (const type of GESTURES) target.removeEventListener(type, this.onGesture, { capture: true });
    this.listening = false;
    for (const { release, timer } of this.holds.values()) {
      clearTimeout(timer);
      release();
    }
    this.holds.clear();
    this.synth?.dispose();
    this.synth = null;
    this.lastCreak = -Infinity;
  }
}

/** The hub over given parts (tests pass fakes). */
export function createWorldAudioHub(deps: WorldAudioDeps): { acquire(options?: AcquireOptions): WorldAudio } {
  const hub = new Hub(deps);
  return { acquire: (options = {}) => hub.acquire(options) };
}

async function loadBrowserSynth(): Promise<SynthFactory> {
  const synthModule = await import("@/components/world/blocky/shared/audio.mjs");
  return (io) => synthModule.createAudio({}, io) as unknown as Synth;
}

let shared: { acquire(options?: AcquireOptions): WorldAudio } | null = null;

/** A browser with no Web Audio (and the server render) has nothing to sound: the bus answers "unsupported" there too. */
const NO_SOUND: WorldAudio = Object.freeze({ play: () => undefined, windmillTick: () => undefined, update: () => undefined, arm: () => undefined, release: () => undefined });

/** Takes a handle on the page's one world sound; give it back with release() when the stage or screen goes. */
export function acquireWorldAudio(options: AcquireOptions = {}): WorldAudio {
  if (typeof window === "undefined" || typeof window.AudioContext !== "function") return NO_SOUND;
  shared ??= createWorldAudioHub({
    bus: getAudioBus,
    loadSynth: loadBrowserSynth,
    settings: getSettings,
    now: () => performance.now(),
    eventTarget: () => window,
  });
  if (process.env.NODE_ENV !== "production") (window as unknown as { __fbAudioLog?: unknown }).__fbAudioLog = LOG;
  return shared.acquire(options);
}
