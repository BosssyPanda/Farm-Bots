/**
 * Settings store (AGENTS.md 6.3-6.4): the motion override (System | Reduce | Full),
 * one volume per audio bus, mute, and the text size. Read by useMotionPolicy(),
 * lib/audio/bus.ts and the AppShell (components/screens/TextScaleSync.tsx).
 *
 * Those four groups persist in this browser (brief-ui-w3b step 7): lib/ui/prefsSync.ts loads
 * them when a new screen mounts and saves every change through lib/ui/prefsStorage.ts.
 * prefsStatus says where they came from; "unreadable" means a saved value exists that this
 * version cannot read, so the defaults are in use until the player's next change replaces it;
 * "unavailable" means this browser refuses storage, so changes last until reload.
 */
import { create } from "zustand";
import { MUSIC_DEFAULT_VOLUME } from "@/lib/audio/musicConfig";
import {
  AUDIO_BUSES,
  MOTION_OVERRIDES,
  TEXT_SCALES,
  isMotionOverride,
  isTextScale,
  isVolume,
  type AudioBusName,
  type BusVolumes,
  type MotionOverride,
  type PlayerPrefs,
  type TextScale,
} from "@/lib/ui/prefsSchema";

export { AUDIO_BUSES, MOTION_OVERRIDES, TEXT_SCALES };
export type { AudioBusName, BusVolumes, MotionOverride, PlayerPrefs, TextScale };

export const PREFS_STATUSES = ["stored", "default", "unreadable", "unavailable"] as const;
export type PrefsStatus = (typeof PREFS_STATUSES)[number];

export interface SettingsState extends PlayerPrefs {
  /**
   * "stored": read from or saved to this browser; "default": nothing saved yet; "unreadable": see the
   * file comment; "unavailable": the browser refuses storage, so changes last until reload.
   */
  readonly prefsStatus: PrefsStatus;
}

/** DRAFT defaults (not a founder ruling): voice loudest, ambient quietest. */
export const DEFAULT_SETTINGS: SettingsState = {
  motion: "system",
  volumes: { music: MUSIC_DEFAULT_VOLUME, sfx: 0.8, voice: 1, ambient: 0.5 },
  muted: false,
  textScale: 100,
  singleKeys: true,
  prefsStatus: "default",
};

export const useSettingsStore = create<SettingsState>()(() => DEFAULT_SETTINGS);

export function setMotionOverride(motion: MotionOverride): void {
  if (!isMotionOverride(motion)) {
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

export function setTextScale(percent: number): void {
  if (!isTextScale(percent)) throw new RangeError(`text size ${percent}% is not one of ${TEXT_SCALES.join(", ")}`);
  useSettingsStore.setState({ textScale: percent });
}

export function setSingleKeys(singleKeys: boolean): void {
  useSettingsStore.setState({ singleKeys });
}

/** Just the persisted groups, copied: what prefsStorage writes. */
export function pickPrefs(state: PlayerPrefs): PlayerPrefs {
  return { motion: state.motion, volumes: { ...state.volumes }, muted: state.muted, textScale: state.textScale, singleKeys: state.singleKeys };
}

export function samePrefs(a: PlayerPrefs, b: PlayerPrefs): boolean {
  return (
    a.motion === b.motion &&
    a.muted === b.muted &&
    a.textScale === b.textScale &&
    a.singleKeys === b.singleKeys &&
    AUDIO_BUSES.every((bus) => a.volumes[bus] === b.volumes[bus])
  );
}

/** Applies preferences read from this browser, all at once, and marks them stored. */
export function applyStoredPrefs(prefs: PlayerPrefs): void {
  if (!isMotionOverride(prefs.motion)) throw new RangeError(`stored motion "${prefs.motion}" is not an override`);
  if (!isTextScale(prefs.textScale)) throw new RangeError(`stored text size ${prefs.textScale} is not a text size`);
  if (typeof prefs.muted !== "boolean") throw new RangeError("stored mute must be true or false");
  if (typeof prefs.singleKeys !== "boolean") throw new RangeError("stored single-key shortcuts must be true or false");
  for (const bus of AUDIO_BUSES) {
    if (!isVolume(prefs.volumes[bus])) throw new RangeError(`stored ${bus} volume ${prefs.volumes[bus]} is not between 0 and 1`);
  }
  useSettingsStore.setState({ ...pickPrefs(prefs), prefsStatus: "stored" });
}

export function setPrefsStatus(prefsStatus: PrefsStatus): void {
  if (!PREFS_STATUSES.includes(prefsStatus)) throw new RangeError(`"${prefsStatus}" is not a preferences status`);
  useSettingsStore.setState({ prefsStatus });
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
export const selectSingleKeys = (state: SettingsState): boolean => state.singleKeys;
export const selectTextScale = (state: SettingsState): TextScale => state.textScale;
export const selectPrefsStatus = (state: SettingsState): PrefsStatus => state.prefsStatus;

export function selectBusVolume(bus: AudioBusName): (state: SettingsState) => number {
  return (state) => state.volumes[bus];
}
