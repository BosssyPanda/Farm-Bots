/*
 * Bossy's voice (owner pick "short made-up sounds when he reacts"): the sounds, made in code, no files, no speech.
 * Pure DSP: a plan of 1 to 4 syllables for a character and a moment, rendered to samples by a small voice model (a pitch glide through
 * two vowel-like resonances, a soft attack and a round tail). Pure so it can run offline: the tests and the owner's listening page
 * check level, length and spectrum by numbers without playing anything. The game plays the rendered samples on the voice bus
 * (lib/audio/bossyVoice.ts).
 */

export type VoiceMoment = "right" | "notYet" | "win" | "hello";
export type VoiceCharacter = "bear" | "bird" | "robot";

export const VOICE_MOMENTS: ReadonlyArray<VoiceMoment> = ["right", "notYet", "win", "hello"];
export const VOICE_CHARACTERS: ReadonlyArray<VoiceCharacter> = ["bear", "bird", "robot"];
export const VOICE_SAMPLE_RATE = 22050;
/** The most one sound lasts, in seconds. */
export const MAX_VOICE_SECONDS = 1.2;
/** Peak of a rendered sound (the voice bus and its slider scale it; the sfx press click peaks at 0.28). */
export const VOICE_PEAK = 0.2;

/** One syllable: when it starts and how long it lasts (s), the pitch it glides between (Hz), two vowel resonances (Hz), its weight 0..1. */
export interface Syllable {
  readonly at: number;
  readonly dur: number;
  readonly f0: number;
  readonly f1: number;
  readonly formants: readonly [number, number];
  readonly weight: number;
}

interface Timbre {
  /** Harmonics summed (more = brighter and buzzier). */
  readonly harmonics: number;
  /** Rolloff of the harmonics: amplitude of harmonic n is n^-rolloff. */
  readonly rolloff: number;
  readonly vibratoHz: number;
  readonly vibratoDepth: number;
  /** Low-pass cut for the whole voice, Hz: nothing above is ever heard. */
  readonly cutoff: number;
}

const TIMBRES: Readonly<Record<VoiceCharacter, Timbre>> = {
  // A warm low hum, like a big friendly bear.
  bear: { harmonics: 10, rolloff: 1.4, vibratoHz: 5, vibratoDepth: 0.006, cutoff: 1400 },
  // A soft round chirp, never above 900 Hz.
  bird: { harmonics: 4, rolloff: 1.8, vibratoHz: 9, vibratoDepth: 0.012, cutoff: 1800 },
  // A gentle humming toy: a hollow tone with a little wobble.
  robot: { harmonics: 6, rolloff: 1.1, vibratoHz: 3, vibratoDepth: 0.004, cutoff: 1600 },
};

interface Shape {
  /** Pitches of the syllables, as multiples of the character's base pitch. */
  readonly pitches: ReadonlyArray<readonly [number, number]>;
  readonly durs: ReadonlyArray<number>;
  readonly gap: number;
}

const SHAPES: Readonly<Record<VoiceMoment, Shape>> = {
  right: { pitches: [[1.0, 1.1], [1.3, 1.5]], durs: [0.13, 0.2], gap: 0.03 },
  notYet: { pitches: [[1.15, 1.05], [0.95, 0.8]], durs: [0.17, 0.26], gap: 0.05 },
  win: { pitches: [[1.0, 1.2], [1.25, 1.45], [1.5, 1.3], [1.7, 1.45]], durs: [0.12, 0.12, 0.12, 0.26], gap: 0.03 },
  hello: { pitches: [[1.1, 1.3], [1.2, 0.95]], durs: [0.13, 0.22], gap: 0.04 },
};

const BASE: Readonly<Record<VoiceCharacter, number>> = { bear: 150, bird: 520, robot: 230 };
const VOWELS: ReadonlyArray<readonly [number, number]> = [[520, 1100], [440, 1000], [600, 1250]];

/** A deterministic random stream (mulberry32): the game seeds it from Math.random, the tests and the listening page from a number. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The syllables of a sound: the same moment is a little different each time (pitch ±5 %, length ±8 %, another vowel). */
export function planVoice(character: VoiceCharacter, moment: VoiceMoment, random: () => number): ReadonlyArray<Syllable> {
  const shape = SHAPES[moment];
  const base = BASE[character] * (1 + (random() * 2 - 1) * 0.05);
  const vowel = VOWELS[Math.floor(random() * VOWELS.length)] ?? VOWELS[0] ?? [520, 1100];
  let at = 0.02;
  return shape.pitches.map(([a, b], index) => {
    const dur = (shape.durs[index] ?? 0.15) * (1 + (random() * 2 - 1) * 0.08);
    const syllable: Syllable = { at, dur, f0: base * a, f1: base * b, formants: [vowel[0], vowel[1]], weight: index === shape.pitches.length - 1 ? 1 : 0.8 };
    at += dur + shape.gap;
    return syllable;
  });
}

/** One biquad (RBJ cookbook) as a function over a sample stream. */
function biquad(kind: "bandpass" | "lowpass", freq: number, q: number): (x: number) => number {
  const w = (2 * Math.PI * Math.min(freq, VOICE_SAMPLE_RATE * 0.45)) / VOICE_SAMPLE_RATE;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const a0 = 1 + alpha;
  const [b0, b1, b2] = kind === "bandpass" ? [alpha / a0, 0, -alpha / a0] : [(1 - cos) / 2 / a0, (1 - cos) / a0, (1 - cos) / 2 / a0];
  const a1 = (-2 * cos) / a0;
  const a2 = (1 - alpha) / a0;
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  return (x) => {
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    return y;
  };
}

/** The soft envelope of a syllable at time `u` seconds in, of `dur`: a 14 ms rise and a round fall. */
function envelope(u: number, dur: number): number {
  const rise = Math.min(1, u / 0.014);
  const fall = Math.max(0, 1 - Math.max(0, u - dur * 0.35) / (dur * 0.65 + 0.05));
  return rise * rise * (3 - 2 * Math.min(1, rise)) * fall * fall;
}

/** Renders the plan to samples at VOICE_SAMPLE_RATE, peak VOICE_PEAK, with a 30 ms tail of silence. */
export function renderVoice(character: VoiceCharacter, plan: ReadonlyArray<Syllable>): Float32Array {
  const timbre = TIMBRES[character];
  const last = plan[plan.length - 1];
  const seconds = Math.min(MAX_VOICE_SECONDS, (last === undefined ? 0 : last.at + last.dur) + 0.05);
  const out = new Float32Array(Math.round(seconds * VOICE_SAMPLE_RATE));
  for (const syllable of plan) {
    const first = biquad("bandpass", syllable.formants[0], 3);
    const second = biquad("bandpass", syllable.formants[1], 4);
    const start = Math.round(syllable.at * VOICE_SAMPLE_RATE);
    const length = Math.round(syllable.dur * VOICE_SAMPLE_RATE);
    let phase = 0;
    for (let n = 0; n < length && start + n < out.length; n += 1) {
      const u = n / VOICE_SAMPLE_RATE;
      const glide = syllable.f0 + (syllable.f1 - syllable.f0) * Math.min(1, u / syllable.dur);
      const wobble = 1 + timbre.vibratoDepth * Math.sin(2 * Math.PI * timbre.vibratoHz * u);
      phase += (2 * Math.PI * glide * wobble) / VOICE_SAMPLE_RATE;
      let source = 0;
      for (let h = 1; h <= timbre.harmonics; h += 1) {
        if (glide * h < VOICE_SAMPLE_RATE * 0.4) source += Math.sin(h * phase) / h ** timbre.rolloff;
      }
      const shaped = source * 0.55 + first(source) * 1.6 + second(source) * 1.0;
      out[start + n] = (out[start + n] ?? 0) + shaped * envelope(u, syllable.dur) * syllable.weight;
    }
  }
  const smooth = biquad("lowpass", timbre.cutoff, 0.707);
  let peak = 0;
  for (let n = 0; n < out.length; n += 1) {
    out[n] = smooth(out[n] ?? 0);
    peak = Math.max(peak, Math.abs(out[n] ?? 0));
  }
  const gain = peak === 0 ? 0 : VOICE_PEAK / peak;
  for (let n = 0; n < out.length; n += 1) out[n] = (out[n] ?? 0) * gain;
  return out;
}

/** What a rendered sound measures: peak and RMS (dBFS), length (s), the spectral centroid (Hz) and the share of energy above 3 kHz. */
export interface VoiceMeasure {
  readonly peakDb: number;
  readonly rmsDb: number;
  readonly seconds: number;
  readonly centroidHz: number;
  readonly above3kShare: number;
  readonly syllables: number;
}

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j] ?? 0, re[i] ?? 0];
      [im[i], im[j]] = [im[j] ?? 0, im[i] ?? 0];
    }
  }
  for (let len = 2; len <= n; len <<= 1) {
    const angle = (-2 * Math.PI) / len;
    for (let i = 0; i < n; i += len) {
      for (let k = 0; k < len / 2; k += 1) {
        const wr = Math.cos(angle * k);
        const wi = Math.sin(angle * k);
        const a = i + k;
        const b = i + k + len / 2;
        const tr = (re[b] ?? 0) * wr - (im[b] ?? 0) * wi;
        const ti = (re[b] ?? 0) * wi + (im[b] ?? 0) * wr;
        re[b] = (re[a] ?? 0) - tr;
        im[b] = (im[a] ?? 0) - ti;
        re[a] = (re[a] ?? 0) + tr;
        im[a] = (im[a] ?? 0) + ti;
      }
    }
  }
}

export function measureVoice(samples: Float32Array, syllables: number): VoiceMeasure {
  let peak = 0;
  let sum = 0;
  for (const value of samples) {
    peak = Math.max(peak, Math.abs(value));
    sum += value * value;
  }
  const size = 4096;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  for (let n = 0; n < Math.min(size, samples.length); n += 1) re[n] = (samples[n] ?? 0) * (0.5 - 0.5 * Math.cos((2 * Math.PI * n) / (size - 1)));
  fft(re, im);
  let energy = 0;
  let weighted = 0;
  let high = 0;
  for (let k = 1; k < size / 2; k += 1) {
    const hz = (k * VOICE_SAMPLE_RATE) / size;
    const power = (re[k] ?? 0) ** 2 + (im[k] ?? 0) ** 2;
    energy += power;
    weighted += power * hz;
    if (hz > 3000) high += power;
  }
  return {
    peakDb: 20 * Math.log10(peak || 1e-9),
    rmsDb: 10 * Math.log10(sum / Math.max(1, samples.length) || 1e-12),
    seconds: samples.length / VOICE_SAMPLE_RATE,
    centroidHz: energy === 0 ? 0 : weighted / energy,
    above3kShare: energy === 0 ? 0 : high / energy,
    syllables,
  };
}

/** 16-bit mono WAV bytes of the samples (for the listening page: it holds the sounds as data and plays nothing by itself). */
export function wavBytes(samples: Float32Array): Uint8Array {
  const bytes = new Uint8Array(44 + samples.length * 2);
  const view = new DataView(bytes.buffer);
  const text = (at: number, value: string): void => [...value].forEach((char, i) => view.setUint8(at + i, char.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, VOICE_SAMPLE_RATE, true);
  view.setUint32(28, VOICE_SAMPLE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((value, n) => view.setInt16(44 + n * 2, Math.round(Math.max(-1, Math.min(1, value)) * 32767), true));
  return bytes;
}
