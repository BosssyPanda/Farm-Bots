/**
 * Bossy's voice in the game: a short made-up sound when he reacts, on the VOICE bus of lib/audio/bus.ts, so the Mute and the Voice slider
 * in Settings reach it. The samples come from lib/audio/bossyVoiceSynth.ts (made in code, no files, no speech).
 * Limits: at most 1 sound at a time, at most 1 every 1.2 s (a moment that comes sooner is dropped, never queued), softer than the other
 * sounds (peak 0.2), nothing before the player's first press or key (the bus is not unlocked), nothing while muted or at Voice 0.
 * Reduced motion does not change it.
 */
import { getAudioBus, type AudioBus } from "./bus";
import { VOICE_SAMPLE_RATE, planVoice, renderVoice, seeded, type VoiceCharacter, type VoiceMoment } from "./bossyVoiceSynth";
import { getSettings } from "@/lib/stores/settings";

/** The character the game speaks with: the owner's pick on the listening page (the other two stay 1 line away). */
export const BOSSY_CHARACTER: VoiceCharacter = "bear";
export const MIN_VOICE_GAP_MS = 1200;

export type VoiceStatus = "played" | "busy" | "too-soon" | "muted" | "locked";

export interface VoiceDeps {
  readonly bus: () => AudioBus;
  readonly now: () => number;
  readonly random: () => number;
  readonly muted: () => boolean;
  readonly volume: () => number;
  readonly character: VoiceCharacter;
}

export interface BossyVoice {
  play(moment: VoiceMoment): VoiceStatus;
}

export function createBossyVoice(deps: VoiceDeps): BossyVoice {
  let lastStart = -Infinity;
  let endsAt = -Infinity;
  return {
    play(moment) {
      if (deps.muted() || deps.volume() <= 0) return "muted";
      const bus = deps.bus();
      const context = bus.context();
      const destination = bus.busInput("voice");
      if (context === null || destination === null || context.state !== "running") return "locked";
      const now = deps.now();
      if (now < endsAt) return "busy";
      if (now - lastStart < MIN_VOICE_GAP_MS) return "too-soon";
      const seed = Math.floor(deps.random() * 4294967296);
      const stream = seeded(seed);
      const samples = renderVoice(deps.character, planVoice(deps.character, moment, stream));
      const buffer = context.createBuffer(1, samples.length, VOICE_SAMPLE_RATE);
      buffer.copyToChannel(samples, 0);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(destination);
      source.start();
      lastStart = now;
      endsAt = now + (samples.length / VOICE_SAMPLE_RATE) * 1000;
      return "played";
    },
  };
}

let shared: BossyVoice | null = null;

/** The game's Bossy voice, on the app's one audio bus and the settings store. */
export function playBossyVoice(moment: VoiceMoment): VoiceStatus {
  shared ??= createBossyVoice({
    bus: getAudioBus,
    now: () => performance.now(),
    random: Math.random,
    muted: () => getSettings().muted,
    volume: () => getSettings().volumes.voice,
    character: BOSSY_CHARACTER,
  });
  // A sound is never worth a broken verdict: if the audio side throws (no Web Audio, a partial bus), the moment is silent.
  try {
    return shared.play(moment);
  } catch {
    return "locked";
  }
}
