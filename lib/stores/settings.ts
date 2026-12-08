/**
 * Settings store (AGENTS.md 6.3-6.4): the motion override (System | Reduce | Full),
 * one volume per audio bus, and mute. Read by useMotionPolicy() and lib/audio/bus.ts.
 *
 * In memory only: lib/save (M1.9) will persist it. Until then a reload resets
 * every setting to DEFAULT_SETTINGS.
 */
import { create } from "zustand";

export const MOTION_OVERRIDES = ["system", "reduce", "full"] as const;
export type MotionOverride = (typeof MOTION_OVERRIDES)[number];

export const AUDIO_BUSES = ["music", "sfx", "voice", "ambient"] as const;
export type AudioBusName = (typeof AUDIO_BUSES)[number];
export type BusVolumes = Readonly<Record<AudioBusName, number>>;

export interface SettingsState {
  readonly motion: MotionOverride;
  /** 0 (silent) to 1 (full), per bus. */
  readonly volumes: BusVolumes;
  readonly muted: boolean;
}

/** DRAFT defaults (not a founder ruling): voice loudest, ambient quietest. */
export const DEFAULT_SETTINGS: SettingsState = {
  motion: "system",
  volumes: { music: 0.6, sfx: 0.8, voice: 1, ambient: 0.5 },
  muted: false,
};

export const useSettingsStore = create<SettingsState>()(() => DEFAULT_SETTINGS);

export function setMotionOverride(motion: MotionOverride): void {
  if (!MOTION_OVERRIDES.includes(motion)) {
    throw new RangeError(`motion override "${motion}" is not one of ${MOTION_OVERRIDES.join(", ")}`);
  }
  useSettingsStore.setState({ motion });
}

export function setBusVolume(bus: AudioBusName, volume: number): void {
  if (!AUDIO_BUSES.includes(bus)) throw new RangeError(`"${bus}" is not an audio bus`);
  if (!Number.isFinite(volume)) throw new RangeError(`volume for ${bus} must be a finite number, got ${volume}`);
  const clamped = Math.min(1, Math.max(0, volume));
  useSettingsStore.setState((state) => ({ volumes: { ...state.volumes, [bus]: clamped } }));
}

export function setMuted(muted: boolean): void {
  useSettingsStore.setState({ muted });
}

export function toggleMuted(): void {
  useSettingsStore.setState((state) => ({ muted: !state.muted }));
}

export function resetSettings(): void {
  useSettingsStore.setState(DEFAULT_SETTINGS, true);
}

export function getSettings(): SettingsState {
  return useSettingsStore.getState();
}

export function subscribeSettings(listener: (state: SettingsState, previous: SettingsState) => void): () => void {
  return useSettingsStore.subscribe(listener);
}

export const selectMotionOverride = (state: SettingsState): MotionOverride => state.motion;
export const selectMuted = (state: SettingsState): boolean => state.muted;
export const selectVolumes = (state: SettingsState): BusVolumes => state.volumes;

export function selectBusVolume(bus: AudioBusName): (state: SettingsState) => number {
  return (state) => state.volumes[bus];
}
