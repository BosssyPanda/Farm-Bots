/**
 * Music on or off (Settings, Sound), remembered between visits under its own key, beside the
 * stored preferences (lib/ui/prefsStorage.ts), whose fields stay as they are.
 */
import { create } from "zustand";
import { MUSIC_ON_BY_DEFAULT } from "@/lib/audio/musicConfig";

export const MUSIC_PREF_KEY = "farmbots.music.v1";

export interface MusicPrefState {
  readonly on: boolean;
}

export const useMusicStore = create<MusicPrefState>()(() => ({ on: MUSIC_ON_BY_DEFAULT }));

export function selectMusicOn(state: MusicPrefState): boolean {
  return state.on;
}

function browserStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** Sets music on or off and stores the choice; where storage is blocked it lasts this visit. */
export function setMusicOn(on: boolean, storage: Pick<Storage, "setItem"> | null = browserStorage()): void {
  useMusicStore.setState({ on });
  try {
    storage?.setItem(MUSIC_PREF_KEY, JSON.stringify({ v: 1, on }));
  } catch {
    // Storage full or blocked: the choice still holds for this visit.
  }
}

/** Reads the stored choice; anything missing or malformed leaves the default. */
export function loadMusicPref(storage: Pick<Storage, "getItem"> | null = browserStorage()): void {
  let raw: string | null = null;
  try {
    raw = storage?.getItem(MUSIC_PREF_KEY) ?? null;
  } catch {
    return;
  }
  if (raw === null) return;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (typeof parsed === "object" && parsed !== null && (parsed as { v?: unknown }).v === 1 && typeof (parsed as { on?: unknown }).on === "boolean") {
      useMusicStore.setState({ on: (parsed as { on: boolean }).on });
    }
  } catch {
    // Not JSON: keep the default.
  }
}

export function resetMusicPref(): void {
  useMusicStore.setState({ on: MUSIC_ON_BY_DEFAULT });
}
