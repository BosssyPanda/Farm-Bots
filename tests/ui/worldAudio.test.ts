import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createAudio } from "@/components/world/blocky/shared/audio.mjs";
import { createAudioBus, type AudioBus, type AudioContextLike, type AudioSettings } from "@/lib/audio/bus";
import {
  FANFARE_SECONDS,
  SOUND_ALIASES,
  createWorldAudioHub,
  getAudioLog,
  type BedState,
  type SynthFactory,
  type WorldAudio,
} from "@/lib/audio/worldAudio";

/** A recording stand-in for the Web Audio graph, with everything the world's synth builds (jsdom has no AudioContext). */
/** Anything a signal can run through: a node, or a parameter that feeds its node (a source wired to a gain's `gain`). */
interface Linked {
  readonly outputs: Linked[];
}

class FakeParam implements Linked {
  readonly outputs: Linked[];
  constructor(
    public value: number,
    owner?: Linked,
  ) {
    this.outputs = owner === undefined ? [] : [owner];
  }
  setValueAtTime(value: number): this {
    this.value = value;
    return this;
  }
  linearRampToValueAtTime(): this {
    return this;
  }
  exponentialRampToValueAtTime(): this {
    return this;
  }
  setTargetAtTime(): this {
    return this;
  }
  cancelScheduledValues(): this {
    return this;
  }
}

class FakeNode implements Linked {
  readonly outputs: FakeNode[] = [];
  connect(node: FakeNode): FakeNode {
    this.outputs.push(node);
    return node;
  }
  disconnect(): void {
    this.outputs.length = 0;
  }
}

class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1, this);
}

class FakeSource extends FakeNode {
  started = false;
  stopped = false;
  onended: (() => void) | null = null;
  readonly detune = new FakeParam(0, this);
  readonly frequency = new FakeParam(440, this);
  readonly playbackRate = new FakeParam(1, this);
  type = "sine";
  loop = false;
  buffer: unknown = null;
  start(): void {
    this.started = true;
  }
  stop(): void {
    this.stopped = true;
  }
  setPeriodicWave(): void {}
}

class FakeFilter extends FakeNode {
  type = "lowpass";
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
}

class FakeCompressor extends FakeNode {
  readonly threshold = new FakeParam(-24);
  readonly knee = new FakeParam(30);
  readonly ratio = new FakeParam(12);
  readonly attack = new FakeParam(0.003);
  readonly release = new FakeParam(0.25);
}

class FakePanner extends FakeNode {
  readonly pan = new FakeParam(0);
}

class FakeContext {
  state: "running" | "suspended" = "running";
  currentTime = 10;
  readonly sampleRate = 8_000;
  readonly destination = new FakeNode();
  readonly sources: FakeSource[] = [];
  /** Every gain and limiter made, for the question "is anything still wired to a bus". */
  readonly nodes: FakeNode[] = [];
  readonly resume = vi.fn(() => Promise.resolve());
  createGain(): FakeGain {
    const node = new FakeGain();
    this.nodes.push(node);
    return node;
  }
  createOscillator(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBufferSource(): FakeSource {
    const source = new FakeSource();
    this.sources.push(source);
    return source;
  }
  createBiquadFilter(): FakeFilter {
    return new FakeFilter();
  }
  createDynamicsCompressor(): FakeCompressor {
    const node = new FakeCompressor();
    this.nodes.push(node);
    return node;
  }
  createStereoPanner(): FakePanner {
    return new FakePanner();
  }
  createPeriodicWave(): object {
    return {};
  }
  createBuffer(_channels: number, length: number, sampleRate: number): { duration: number; getChannelData: () => Float32Array } {
    const data = new Float32Array(length);
    return { duration: length / sampleRate, getChannelData: () => data };
  }
}

const DEFAULTS: AudioSettings = { volumes: { music: 0.6, sfx: 0.8, voice: 1, ambient: 0.5 }, muted: false };
const SKY: BedState = { night: 0, rain: 0.3, wind: 0.5, waterfallDist: 20, zoom: 0.5 };

function setup(initial: AudioSettings = DEFAULTS) {
  const context = new FakeContext();
  let nowMs = 1_000;
  const settings = { current: initial };
  const createContext = vi.fn(() => context as unknown as AudioContextLike);
  const bus: AudioBus = createAudioBus({ createContext, now: () => nowMs, random: () => 0.5, settings: initial });
  const target = new EventTarget();
  const updates: BedState[] = [];
  const factory: SynthFactory = (io) => {
    const synth = createAudio({}, io);
    return { ...synth, update: (dt: number, state: BedState) => (updates.push(state), synth.update(dt, state)) } as unknown as ReturnType<SynthFactory>;
  };
  const hub = createWorldAudioHub({
    bus: () => bus,
    loadSynth: () => Promise.resolve(factory),
    settings: () => settings.current,
    now: () => nowMs,
    eventTarget: () => target as unknown as Pick<Window, "addEventListener" | "removeEventListener">,
  });
  return {
    bus,
    context,
    createContext,
    updates,
    hub,
    target,
    change(next: AudioSettings) {
      settings.current = next;
      bus.applySettings(next);
    },
    advance(ms: number) {
      nowMs += ms;
    },
    /** The first press: the page's gesture listener unlocks the bus and the synth comes up on its context. */
    async press() {
      target.dispatchEvent(new Event("pointerdown"));
      await vi.advanceTimersByTimeAsync(0);
    },
    async ready(options?: { armed?: boolean }): Promise<WorldAudio> {
      const handle = hub.acquire(options);
      await vi.advanceTimersByTimeAsync(0);
      return handle;
    },
  };
}

/** Whether a node reaches `goal` through the graph's connections. */
function reaches(from: Linked, goal: Linked, seen = new Set<Linked>()): boolean {
  if (from === goal) return true;
  if (seen.has(from)) return false;
  seen.add(from);
  return from.outputs.some((next) => reaches(next, goal, seen));
}

function busNode(bus: AudioBus, name: "sfx" | "ambient"): FakeNode {
  const node = bus.busInput(name);
  if (node === null) throw new Error(`the ${name} bus does not exist yet`);
  return node as unknown as FakeNode;
}

function setHidden(hidden: boolean): void {
  Object.defineProperty(document, "hidden", { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event("visibilitychange"));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  setHidden(false);
  vi.useRealTimers();
});

describe("world sound: one context, nothing before the first press", () => {
  it("opens no context and sounds nothing until the player presses or types", async () => {
    const { bus, context, createContext, ready } = setup();
    const audio = await ready();
    audio.play("pop");
    audio.update(0.05, SKY);
    expect(createContext).not.toHaveBeenCalled();
    expect(context.sources).toHaveLength(0);
    expect(bus.stats().played).toBe(0);
    audio.release();
  });

  it("opens the bus's one context on the first press and builds the synth on it", async () => {
    const { bus, context, createContext, ready, press } = setup();
    const audio = await ready();
    await press();
    audio.play("pop");
    expect(createContext).toHaveBeenCalledTimes(1);
    expect(bus.stats().played).toBe(1);
    expect(context.sources.length).toBeGreaterThan(0);
    // A second handle (a screen's) and a second press change nothing: still the one context.
    const second = await ready();
    await press();
    expect(createContext).toHaveBeenCalledTimes(1);
    second.release();
    audio.release();
  });

  it("sounds a harvest in a row 1 step higher each time (the pluck's step reaches the synth)", async () => {
    const { context, ready, press } = setup();
    const audio = await ready();
    await press();
    const tones: number[] = [];
    for (const step of [0, 1, 2, 3, 11]) {
      const from = context.sources.length;
      audio.play("pluck", { step });
      tones.push(context.sources[from]?.frequency.value ?? 0);
    }
    expect(tones).toEqual([...tones].sort((a, b) => a - b));
    expect(new Set(tones).size).toBe(tones.length);
    audio.release();
  });

  it("opens no context on a press while mute is on", async () => {
    const { createContext, ready, press } = setup({ ...DEFAULTS, muted: true });
    const audio = await ready();
    await press();
    expect(createContext).not.toHaveBeenCalled();
    audio.release();
  });

  it("stays silent until arm(): the warm-up's sounds never play", async () => {
    const { bus, ready, press } = setup();
    const audio = await ready({ armed: false });
    await press();
    audio.play("firework");
    audio.update(0.05, SKY);
    expect(bus.stats().played).toBe(0);
    audio.arm();
    audio.play("firework");
    expect(bus.stats().played).toBe(1);
    audio.release();
  });
});

describe("world sound: which bus carries what", () => {
  it("sends events to the sfx bus and the beds to the ambient bus, never crossed", async () => {
    const { bus, context, ready, press } = setup();
    const audio = await ready();
    await press();
    audio.play("pop");
    const events = [...context.sources];
    expect(events.length).toBeGreaterThan(0);
    for (const source of events) {
      expect(reaches(source, busNode(bus, "sfx"))).toBe(true);
      expect(reaches(source, busNode(bus, "ambient"))).toBe(false);
    }
    audio.update(0.05, SKY);
    const beds = context.sources.filter((source) => !events.includes(source));
    expect(beds.length).toBeGreaterThan(0);
    for (const source of beds) {
      expect(reaches(source, busNode(bus, "ambient"))).toBe(true);
      expect(reaches(source, busNode(bus, "sfx"))).toBe(false);
    }
    audio.release();
  });

  it("keeps a limiter in front of each bus", async () => {
    const { bus, context, ready, press } = setup();
    const audio = await ready();
    await press();
    audio.play("firework");
    const first = context.sources[0];
    let node: FakeNode = first;
    let compressors = 0;
    while (node !== busNode(bus, "sfx")) {
      if (node instanceof FakeCompressor) compressors += 1;
      const next: FakeNode | undefined = node.outputs[0];
      if (next === undefined) break;
      node = next;
    }
    expect(compressors).toBe(1);
    audio.release();
  });
});

describe("world sound: mute, sliders and the tab", () => {
  it("is silent while muted, and a slider at 0 silences its own bus only", async () => {
    const { bus, change, context, ready, press } = setup();
    const audio = await ready();
    await press();
    change({ ...DEFAULTS, muted: true });
    audio.play("pop");
    audio.update(0.05, SKY);
    expect(bus.stats().played).toBe(0);
    expect(context.sources).toHaveLength(0);

    change({ ...DEFAULTS, volumes: { ...DEFAULTS.volumes, sfx: 0 } });
    audio.play("pop");
    expect(bus.stats().played).toBe(0);
    audio.update(0.05, SKY);
    expect(context.sources.length).toBeGreaterThan(0);

    const beds = context.sources.length;
    change({ ...DEFAULTS, volumes: { ...DEFAULTS.volumes, ambient: 0 } });
    audio.update(0.05, SKY);
    expect(context.sources).toHaveLength(beds);
    await vi.advanceTimersByTimeAsync(400);
    expect(context.sources.every((source) => source.stopped)).toBe(true);
    audio.play("pop");
    expect(bus.stats().played).toBe(1);
    audio.release();
  });

  it("stops the beds when the tab is hidden and brings them back when it is shown", async () => {
    const { context, ready, press } = setup();
    const audio = await ready();
    await press();
    audio.update(0.05, SKY);
    const beds = [...context.sources];
    expect(beds.length).toBeGreaterThan(0);
    expect(beds.some((source) => source.stopped)).toBe(false);
    setHidden(true);
    await vi.advanceTimersByTimeAsync(400);
    expect(beds.every((source) => source.stopped)).toBe(true);
    audio.update(0.05, SKY);
    expect(context.sources).toHaveLength(beds.length);
    setHidden(false);
    audio.update(0.05, SKY);
    expect(context.sources.length).toBeGreaterThan(beds.length);
    audio.release();
  });

  it("stops the beds, the voices and the press listener when the last handle is released", async () => {
    const { bus, context, ready, press, target } = setup();
    const first = await ready();
    const second = await ready();
    await press();
    first.update(0.05, SKY);
    first.play("fanfare");
    expect(bus.stats().ducking).toBe(true);
    first.release();
    await vi.advanceTimersByTimeAsync(400);
    // The stage that drove the beds is gone, so they stop; the screen's handle still sounds events.
    expect(context.sources.every((source) => source.stopped)).toBe(true);
    const before = bus.stats().played;
    second.play("pop");
    expect(bus.stats().played).toBe(before + 1);
    second.release();
    expect(bus.stats().ducking).toBe(false);
    await vi.advanceTimersByTimeAsync(400);
    expect(context.sources.every((source) => source.stopped || source.outputs.length === 0)).toBe(true);
    const used = bus.stats().played;
    target.dispatchEvent(new Event("pointerdown"));
    second.play("pop");
    expect(bus.stats().played).toBe(used);
  });
});

describe("world sound: who drives the beds", () => {
  it("silences the beds when the last stage that updated them is released, though answer screens still hold handles", async () => {
    const { context, ready, press } = setup();
    const stage = await ready();
    const screen = await ready();
    await press();
    stage.update(0.05, SKY);
    const beds = [...context.sources];
    expect(beds.length).toBeGreaterThan(0);
    stage.release();
    await vi.advanceTimersByTimeAsync(400);
    expect(beds.every((source) => source.stopped)).toBe(true);
    screen.release();
  });

  it("lets only the newest of two running islands drive the beds, and the older one again once it is alone", async () => {
    const { updates, ready, press } = setup();
    const old = await ready();
    const fresh = await ready();
    await press();
    old.update(0.05, { ...SKY, night: 0.1 });
    fresh.update(0.05, { ...SKY, night: 0.9 });
    old.update(0.05, { ...SKY, night: 0.1 });
    fresh.update(0.05, { ...SKY, night: 0.9 });
    expect(updates.map((state) => state.night)).toEqual([0.1, 0.9, 0.9]);
    fresh.release();
    old.update(0.05, { ...SKY, night: 0.1 });
    expect(updates.map((state) => state.night)).toEqual([0.1, 0.9, 0.9, 0.1]);
    old.release();
  });

  it("takes the synth off the buses after the fades when the last handle is released", async () => {
    const { bus, context, ready, press } = setup();
    const audio = await ready();
    await press();
    audio.update(0.05, SKY);
    audio.play("pop");
    const buses = [busNode(bus, "sfx"), busNode(bus, "ambient")];
    const wired = (): number => context.nodes.filter((node) => buses.some((target) => node.outputs.includes(target as FakeNode))).length;
    expect(wired()).toBeGreaterThan(0);
    audio.release();
    await vi.advanceTimersByTimeAsync(700);
    expect(wired()).toBe(0);
  });
});

describe("world sound: names, pitch and the cap", () => {
  it("never throws on a name the synth lacks, and keeps the island names the owner reads", async () => {
    const { bus, ready, press } = setup();
    const audio = await ready();
    await press();
    const before = getAudioLog().length;
    for (const name of ["nope", "constructor", "__proto__", "toString", "", "gull", "foghorn", "lap", "shiphorn"]) {
      expect(() => audio.play(name)).not.toThrow();
    }
    expect(bus.stats().played).toBe(0);
    const entries = getAudioLog().slice(before);
    expect(entries.filter((entry) => entry.status === "silent").map((entry) => entry.name)).toEqual(["gull", "foghorn", "lap", "shiphorn"]);
    expect(entries.filter((entry) => entry.status === "unknown")).toHaveLength(5);
    expect(Object.keys(SOUND_ALIASES).sort()).toEqual(["chain", "cratethud", "creak", "foghorn", "gull", "knock", "lap", "shipbell", "shiphorn", "tick"]);
    audio.release();
  });

  it("maps an island's own name to the nearest approved sound", async () => {
    const { bus, ready, press } = setup();
    const audio = await ready();
    await press();
    const before = getAudioLog().length;
    for (const name of ["cratethud", "shipbell", "chain", "tick", "knock"]) audio.play(name, { delay: 0 });
    audio.play("creak");
    const entries = getAudioLog().slice(before);
    expect(entries.map((entry) => `${entry.name}>${entry.sound}`)).toEqual([
      "cratethud>pop",
      "shipbell>bell",
      "chain>crackle",
      "tick>click",
      "knock>click",
      "creak>windmillTick",
    ]);
    expect(entries.every((entry) => entry.status === "played")).toBe(true);
    expect(bus.stats().played).toBe(6);
    audio.release();
  });

  it("varies each repeat's pitch by at most 5 percent, and not always by the same amount", async () => {
    const { context, ready, press, advance } = setup();
    const audio = await ready();
    await press();
    const shifts: number[] = [];
    for (let i = 0; i < 10; i += 1) {
      const before = context.sources.length;
      audio.play("pop");
      for (const source of context.sources.slice(before)) shifts.push(source.detune.value || Math.log2(source.playbackRate.value) * 1200);
      advance(200);
    }
    expect(shifts.length).toBeGreaterThan(10);
    const widest = Math.max(...shifts.map((cents) => Math.abs(cents)));
    expect(2 ** (widest / 1200)).toBeLessThanOrEqual(1.05);
    expect(new Set(shifts.map((cents) => cents.toFixed(2))).size).toBeGreaterThan(5);
    audio.release();
  });

  it("drops the 13th event inside a second, never queues it, and counts it", async () => {
    const { bus, context, ready, press, advance } = setup();
    const audio = await ready();
    await press();
    for (let i = 0; i < 12; i += 1) audio.play("click");
    const sounding = context.sources.length;
    audio.play("click");
    expect(context.sources).toHaveLength(sounding);
    expect(bus.stats()).toMatchObject({ played: 12, dropped: 1 });
    advance(1_100);
    audio.play("click");
    expect(bus.stats().played).toBe(13);
    audio.release();
  });

  it("counts a windmill tick once per 400 ms, so the turning sails do not eat the cap", async () => {
    const { bus, ready, press, advance } = setup();
    const audio = await ready();
    await press();
    audio.windmillTick();
    advance(100);
    audio.windmillTick();
    advance(400);
    audio.windmillTick();
    expect(bus.stats()).toMatchObject({ played: 2, dropped: 0 });
    audio.release();
  });
});

describe("world sound: the fanfare ducks the music", () => {
  it("holds the duck for as long as the fanfare sounds, then lets go", async () => {
    const { bus, ready, press } = setup();
    const audio = await ready();
    await press();
    audio.play("fanfare", { delay: 0.15 });
    expect(bus.stats().ducking).toBe(true);
    await vi.advanceTimersByTimeAsync((0.15 + FANFARE_SECONDS) * 1000 - 50);
    expect(bus.stats().ducking).toBe(true);
    await vi.advanceTimersByTimeAsync(100);
    expect(bus.stats().ducking).toBe(false);
    audio.release();
  });

  it("does not duck when the fanfare itself is silent (muted)", async () => {
    const { bus, change, ready, press } = setup();
    const audio = await ready();
    await press();
    change({ ...DEFAULTS, muted: true });
    audio.play("fanfare");
    expect(bus.stats().ducking).toBe(false);
    audio.release();
  });
});

describe("world sound: the two answer tones", () => {
  it("are 2 rising notes for right and 1 low note for wrong, on the sfx bus", async () => {
    const { bus, context, ready, press, advance } = setup();
    const audio = await ready();
    await press();
    audio.play("right");
    const right = [...context.sources];
    expect(right).toHaveLength(2);
    expect(right[0].frequency.value).toBeLessThan(right[1].frequency.value);
    advance(200);
    audio.play("wrong");
    const wrong = context.sources.slice(right.length);
    expect(wrong).toHaveLength(1);
    expect(wrong[0].frequency.value).toBeLessThan(right[0].frequency.value);
    for (const source of [...right, ...wrong]) expect(reaches(source, busNode(bus, "sfx"))).toBe(true);
    audio.release();
  });
});
