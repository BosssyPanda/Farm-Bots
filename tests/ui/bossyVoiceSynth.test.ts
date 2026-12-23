import { describe, expect, it } from "vitest";
import { MAX_VOICE_SECONDS, VOICE_CHARACTERS, VOICE_MOMENTS, VOICE_PEAK, measureVoice, planVoice, renderVoice, seeded, wavBytes } from "@/lib/audio/bossyVoiceSynth";

describe("Bossy's sounds, measured offline (nothing is played)", () => {
  for (const character of VOICE_CHARACTERS) {
    for (const moment of VOICE_MOMENTS) {
      it(`${character} / ${moment}: 1 to 4 syllables, short, quiet, warm and never shrill`, () => {
        const plan = planVoice(character, moment, seeded(7));
        expect(plan.length).toBeGreaterThanOrEqual(1);
        expect(plan.length).toBeLessThanOrEqual(4);
        const samples = renderVoice(character, plan);
        const m = measureVoice(samples, plan.length);
        expect(m.seconds).toBeLessThanOrEqual(MAX_VOICE_SECONDS);
        expect(m.seconds).toBeGreaterThan(0.15);
        expect(Number.isFinite(m.peakDb) && samples.every(Number.isFinite)).toBe(true);
        // peak at VOICE_PEAK (-14 dBFS), softer than the sfx press click (0.28), no clipping
        expect(Math.max(...samples.map(Math.abs))).toBeCloseTo(VOICE_PEAK, 3);
        expect(m.rmsDb).toBeLessThan(-18);
        // low and warm: the energy sits low, almost none above 3 kHz
        expect(m.centroidHz).toBeLessThan(1500);
        expect(m.above3kShare).toBeLessThan(0.02);
      });
    }
  }
  it("is a little different every time, and the same for the same seed", () => {
    const a = renderVoice("bear", planVoice("bear", "right", seeded(1)));
    const b = renderVoice("bear", planVoice("bear", "right", seeded(2)));
    const again = renderVoice("bear", planVoice("bear", "right", seeded(1)));
    expect(a.length === b.length && a.every((v, n) => v === b[n])).toBe(false);
    expect(again).toEqual(a);
  });
  it("a win has more syllables than a hello; wav bytes have a header and 16-bit samples", () => {
    expect(planVoice("bear", "win", seeded(3)).length).toBe(4);
    const samples = renderVoice("bird", planVoice("bird", "hello", seeded(3)));
    const wav = wavBytes(samples);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe("RIFF");
    expect(wav.length).toBe(44 + samples.length * 2);
  });
});
