import { describe, expect, it, vi } from "vitest";
import {
  DUCK_GAIN,
  PRESS_CLICK,
  SFX_CAP_PER_SECOND,
  createAudioBus,
  type AudioBusDeps,
  type AudioContextLike,
  type AudioSettings,
} from "@/lib/audio/bus";
import tokens from "@/lib/design/tokens.json";

/** A recording stand-in for the Web Audio graph (jsdom has no AudioContext). */
interface ParamEvent {
  readonly type: "set" | "linear" | "exponential" | "target" | "cancel";
  readonly value: number;
  readonly time: number;
}

class FakeParam {
  readonly events: ParamEvent[] = [];
  constructor(public value: number) {}
  setValueAtTime(value: number, time: number): this {
    this.events.push({ type: "set", value, time });
    this.value = value;
    return this;
  }
  linearRampToValueAtTime(value: number, time: number): this {
    this.events.push({ type: "linear", value, time });
    return this;
  }
  exponentialRampToValueAtTime(value: number, time: number): this {
    this.events.push({ type: "exponential", value, time });
    return this;
  }
  setTargetAtTime(value: number, time: number): this {
    this.events.push({ type: "target", value, time });
    return this;
  }
  cancelScheduledValues(time: number): this {
    this.events.push({ type: "cancel", value: Number.NaN, time });
    return this;
  }
  last(): ParamEvent | undefined {
    return this.events.filter((event) => event.type !== "cancel").at(-1);
  }
}

class FakeNode {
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
  readonly gain = new FakeParam(1);
}

class FakeSource extends FakeNode {
  startedAt: number | null = null;
  stoppedAt: number | null = null;
  onended: (() => void) | null = null;
  start(time: number): void {
    this.startedAt = time;
  }
  stop(time: number): void {
    this.stoppedAt = time;
  }
}

class FakeOscillator extends FakeSource {
  type = "square";
  readonly frequency = new FakeParam(440);
}

class FakeBufferSource extends FakeSource {
  buffer: FakeBuffer | null = null;
}

class FakeBuffer {
  private readonly data: Float32Array;
  constructor(
    readonly numberOfChannels: number,
    readonly length: number,
    readonly sampleRate: number,
  ) {
    this.data = new Float32Array(length);
  }
  getChannelData(): Float32Array {
    return this.data;
  }
}

class FakeFilter extends FakeNode {
  type = "allpass";
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
}

class FakePanner extends FakeNode {
  readonly pan = new FakeParam(0);
}

class FakeContext {
  state: "running" | "suspended" | "closed" = "running";
  currentTime = 10;
  readonly sampleRate = 48_000;
  readonly destination = new FakeNode();
  readonly gains: FakeGain[] = [];
  readonly oscillators: FakeOscillator[] = [];
  readonly sources: FakeBufferSource[] = [];
  readonly filters: FakeFilter[] = [];
  readonly panners: FakePanner[] = [];
  /** Like the browser, resuming takes a tick. */
  readonly resume = vi.fn(() =>
    Promise.resolve().then(() => {
      this.state = "running";
    }),
  );
  createGain(): FakeGain {
    return this.track(this.gains, new FakeGain());
  }
  createOscillator(): FakeOscillator {
    return this.track(this.oscillators, new FakeOscillator());
  }
  createBufferSource(): FakeBufferSource {
    return this.track(this.sources, new FakeBufferSource());
  }
  createBiquadFilter(): FakeFilter {
    return this.track(this.filters, new FakeFilter());
  }
  createStereoPanner(): FakePanner {
    return this.track(this.panners, new FakePanner());
  }
  createBuffer(channels: number, length: number, sampleRate: number): FakeBuffer {
    return new FakeBuffer(channels, length, sampleRate);
  }
  private track<T>(list: T[], node: T): T {
    list.push(node);
    return node;
  }
}

const SETTINGS: AudioSettings = { volumes: { music: 0.6, sfx: 0.8, voice: 1, ambient: 0.5 }, muted: false };

function setup(overrides: Partial<AudioBusDeps> = {}) {
  const context = new FakeContext();
  let nowMs = 1_000;
  const createContext = vi.fn(() => context as unknown as AudioContextLike);
  const bus = createAudioBus({
    createContext,
    now: () => nowMs,
    random: () => 0.5,
    settings: SETTINGS,
    ...overrides,
  });
  return {
    bus,
    context,
    createContext,
    advance(ms: number) {
      nowMs += ms;
    },
  };
}

/** The bus gain node for a name: the graph is master <- music(duck) / sfx / voice / ambient. */
function busGain(context: FakeContext, index: number): FakeGain {
  return context.gains[index];
}

describe("audio bus: lifecycle", () => {
  it("creates no AudioContext until unlock() runs inside a user gesture", () => {
    const { bus, createContext } = setup();
    expect(bus.playSfx("press")).toBe("locked");
    expect(createContext).not.toHaveBeenCalled();
  });

  it("creates one context on unlock and reuses it", async () => {
    const { bus, createContext } = setup();
    await expect(bus.unlock()).resolves.toBe("running");
    await expect(bus.unlock()).resolves.toBe("running");
    expect(createContext).toHaveBeenCalledTimes(1);
  });

  it("resumes a suspended context and stays locked until it runs", async () => {
    const { bus, context } = setup();
    context.state = "suspended";
    const unlocking = bus.unlock();
    expect(bus.playSfx("press")).toBe("locked");
    await expect(unlocking).resolves.toBe("running");
    expect(context.resume).toHaveBeenCalledTimes(1);
    expect(bus.playSfx("press")).toBe("played");
  });

  it("asks the browser again on a later press when an earlier resume never settled (a key that is no gesture)", async () => {
    const { bus, context } = setup();
    context.state = "suspended";
    context.resume.mockImplementationOnce(() => new Promise<void>(() => undefined));
    void bus.unlock();
    await expect(bus.unlock()).resolves.toBe("running");
    expect(context.resume).toHaveBeenCalledTimes(2);
  });

  it("reports a browser without Web Audio as unsupported", async () => {
    const { bus } = setup({ createContext: () => null });
    await expect(bus.unlock()).resolves.toBe("unsupported");
    expect(bus.playSfx("press")).toBe("unsupported");
  });

  it("reports a context that cannot be created as failed, with the reason", async () => {
    const { bus } = setup({
      createContext: () => {
        throw new Error("too many AudioContexts");
      },
    });
    await expect(bus.unlock()).resolves.toBe("failed");
    expect(bus.stats().lastError).toBe("too many AudioContexts");
    expect(bus.playSfx("press")).toBe("unsupported");
  });
});

describe("audio bus: graph, volumes, mute", () => {
  it("routes four buses through a master gain into the speakers", async () => {
    const { bus, context } = setup();
    await bus.unlock();
    const master = bus.busInput("master");
    expect(master).not.toBeNull();
    expect((master as unknown as FakeGain).outputs).toContain(context.destination);
    for (const name of ["music", "sfx", "voice", "ambient"] as const) {
      expect(bus.busInput(name)).not.toBeNull();
    }
    expect(context.gains).toHaveLength(6);
  });

  it("applies the settings volumes, and mute silences the master", async () => {
    const { bus } = setup();
    await bus.unlock();
    const gainOf = (name: "music" | "sfx" | "voice" | "ambient" | "master") =>
      (bus.busInput(name) as unknown as FakeGain).gain;
    expect(gainOf("sfx").last()?.value).toBe(0.8);
    expect(gainOf("music").last()?.value).toBe(0.6);
    expect(gainOf("master").last()?.value).toBe(1);
    bus.applySettings({ ...SETTINGS, muted: true });
    expect(gainOf("master").last()?.value).toBe(0);
    bus.applySettings({ ...SETTINGS, volumes: { ...SETTINGS.volumes, voice: 0.25 } });
    expect(gainOf("voice").last()?.value).toBe(0.25);
    expect(gainOf("master").last()?.value).toBe(1);
  });

  it("plays nothing while muted or with the sfx bus at zero", async () => {
    const { bus } = setup({ settings: { ...SETTINGS, muted: true } });
    await bus.unlock();
    expect(bus.playSfx("press")).toBe("muted");
    bus.applySettings({ volumes: { ...SETTINGS.volumes, sfx: 0 }, muted: false });
    expect(bus.playSfx("press")).toBe("muted");
    expect(bus.stats().played).toBe(0);
  });
});

describe("audio bus: the 40 ms press click", () => {
  it("is a falling sine body plus a filtered noise tick, ending at 40 ms", async () => {
    const { bus, context } = setup({ random: () => 0.5 });
    await bus.unlock();
    const start = context.currentTime;
    expect(bus.playSfx("press", { pan: -0.4 })).toBe("played");

    const [body] = context.oscillators;
    expect(body.type).toBe("sine");
    expect(body.frequency.events).toEqual([
      { type: "set", value: PRESS_CLICK.bodyStartHz, time: start },
      { type: "exponential", value: PRESS_CLICK.bodyEndHz, time: start + PRESS_CLICK.bodyDropS },
    ]);
    const bodyGain = context.gains[6];
    expect(bodyGain.gain.events).toEqual([
      { type: "set", value: 0, time: start },
      { type: "linear", value: PRESS_CLICK.bodyPeak, time: start + PRESS_CLICK.attackS },
      { type: "exponential", value: PRESS_CLICK.floor, time: start + tokens.feel.pressSoundMs / 1000 },
    ]);
    expect(body.startedAt).toBe(start);
    expect(body.stoppedAt).toBeCloseTo(start + tokens.feel.pressSoundMs / 1000 + PRESS_CLICK.tailS, 10);

    const [tick] = context.sources;
    expect(tick.buffer?.length).toBe(Math.round(PRESS_CLICK.noiseS * context.sampleRate));
    const [filter] = context.filters;
    expect(filter.type).toBe("lowpass");
    expect(filter.frequency.value).toBe(PRESS_CLICK.noiseCutoffHz);

    const [panner] = context.panners;
    expect(panner.pan.value).toBe(-0.4);
    expect(panner.outputs).toContain(bus.busInput("sfx"));
  });

  it("jitters pitch by up to 5 % by default and clamps pan", async () => {
    const { bus, context } = setup({ random: () => 0.999_999 });
    await bus.unlock();
    bus.playSfx("press", { pan: 3 });
    const startHz = context.oscillators[0].frequency.events[0].value;
    expect(startHz).toBeCloseTo(PRESS_CLICK.bodyStartHz * 1.05, 2);
    expect(context.panners[0].pan.value).toBe(1);
  });

  it("drops sounds past 12 per second and counts them", async () => {
    const { bus, advance } = setup();
    await bus.unlock();
    const results = Array.from({ length: SFX_CAP_PER_SECOND + 3 }, () => bus.playSfx("press"));
    expect(results.filter((status) => status === "played")).toHaveLength(SFX_CAP_PER_SECOND);
    expect(results.slice(SFX_CAP_PER_SECOND)).toEqual(["capped", "capped", "capped"]);
    expect(bus.stats()).toMatchObject({ played: SFX_CAP_PER_SECOND, dropped: 3 });
    advance(1_000);
    expect(bus.playSfx("press")).toBe("played");
  });

  it("throws on a pitch jitter outside 0..0.5 rather than playing something odd", async () => {
    const { bus } = setup();
    await bus.unlock();
    expect(() => bus.playSfx("press", { pitchJitter: 2 })).toThrow(RangeError);
  });
});

describe("audio bus: ducking", () => {
  it("lowers music by 6 dB while any cinematic or Bossy line plays", async () => {
    const { bus, context } = setup();
    await bus.unlock();
    expect(DUCK_GAIN).toBeCloseTo(10 ** (-6 / 20), 10);
    const duck = busGain(context, 2);
    const releaseCinematic = bus.duck("cinematic");
    expect(duck.gain.last()?.value).toBeCloseTo(DUCK_GAIN, 10);
    const releaseLine = bus.duck("bossy-line");
    releaseCinematic();
    releaseCinematic();
    expect(duck.gain.last()?.value).toBeCloseTo(DUCK_GAIN, 10);
    expect(bus.stats().ducking).toBe(true);
    releaseLine();
    expect(duck.gain.last()?.value).toBe(1);
    expect(bus.stats().ducking).toBe(false);
  });

  it("remembers a duck that started before the context existed", async () => {
    const { bus, context } = setup();
    const release = bus.duck("cinematic");
    await bus.unlock();
    expect(busGain(context, 2).gain.last()?.value).toBeCloseTo(DUCK_GAIN, 10);
    release();
    expect(busGain(context, 2).gain.last()?.value).toBe(1);
  });
});
