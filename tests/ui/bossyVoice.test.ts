import { describe, expect, it, vi } from "vitest";
import type { AudioBus } from "@/lib/audio/bus";
import { MIN_VOICE_GAP_MS, createBossyVoice } from "@/lib/audio/bossyVoice";

/** A fake bus: records what would be played; no real audio exists in this test. */
function fakeBus(state: "running" | "suspended" = "running") {
  const started: number[] = [];
  const connected: unknown[] = [];
  const voiceNode = { name: "voice" };
  const context = {
    state,
    createBuffer: (_c: number, length: number) => ({ length, copyToChannel: vi.fn() }),
    createBufferSource: () => ({ buffer: null as unknown, connect: (node: unknown) => connected.push(node), start: () => started.push(1) }),
  };
  const bus = { context: () => context, busInput: (name: string) => (name === "voice" ? voiceNode : null) } as unknown as AudioBus;
  return { bus, started, connected, voiceNode, context };
}

function voice(overrides: Partial<Parameters<typeof createBossyVoice>[0]> = {}) {
  const fake = fakeBus();
  let now = 10_000;
  const made = createBossyVoice({ bus: () => fake.bus, now: () => now, random: () => 0.3, muted: () => false, volume: () => 1, character: "bear", ...overrides });
  return { ...fake, made, at: (ms: number) => void (now = ms), now: () => now };
}

describe("Bossy's voice in the game", () => {
  it("plays on the voice bus", () => {
    const v = voice();
    expect(v.made.play("right")).toBe("played");
    expect(v.started).toHaveLength(1);
    expect(v.connected).toEqual([v.voiceNode]);
  });
  it("at most 1 every 1.2 s, and never 2 at once: a sooner moment is dropped, not queued", () => {
    const v = voice();
    expect(v.made.play("hello")).toBe("played");
    v.at(10_050);
    expect(["busy", "too-soon"]).toContain(v.made.play("win"));
    v.at(10_000 + MIN_VOICE_GAP_MS - 1);
    expect(v.made.play("win")).not.toBe("played");
    expect(v.started).toHaveLength(1);
    v.at(10_000 + MIN_VOICE_GAP_MS + 1);
    expect(v.made.play("win")).toBe("played");
    expect(v.started).toHaveLength(2);
  });
  it("obeys Mute and the Voice slider", () => {
    const muted = voice({ muted: () => true });
    expect(muted.made.play("right")).toBe("muted");
    expect(muted.started).toHaveLength(0);
    const quiet = voice({ volume: () => 0 });
    expect(quiet.made.play("right")).toBe("muted");
    expect(quiet.started).toHaveLength(0);
  });
  it("is silent before the first press or key (the bus is not unlocked)", () => {
    const none = createBossyVoice({ bus: () => ({ context: () => null, busInput: () => null }) as unknown as AudioBus, now: () => 0, random: () => 0.5, muted: () => false, volume: () => 1, character: "bear" });
    expect(none.play("right")).toBe("locked");
    const asleep = fakeBus("suspended");
    const sleeping = createBossyVoice({ bus: () => asleep.bus, now: () => 0, random: () => 0.5, muted: () => false, volume: () => 1, character: "bear" });
    expect(sleeping.play("right")).toBe("locked");
  });
});
