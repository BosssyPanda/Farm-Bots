/**
 * The game music's current pass, kept between page loads and visits (founder answer line 175: no song plays twice
 * until every song has played once). It holds the songs not yet played in this pass and the song played last,
 * under its own storage key. Anything missing, unreadable or naming a song that is not in the list reads as a
 * fresh pass; nothing here throws.
 */
export const MUSIC_PASS_KEY = "farmbots.music-pass.v1";

export interface MusicPassState {
  /** Songs of this pass that have not started yet, in play order. */
  readonly remaining: readonly string[];
  /** The song that started last, or null. */
  readonly last: string | null;
}

export interface MusicPassStore {
  load(): MusicPassState | null;
  save(state: MusicPassState): void;
}

/** Reads a stored pass: known songs only, each once, in stored order; null when there is nothing usable. */
export function parseMusicPass(raw: string | null, tracks: readonly string[]): MusicPassState | null {
  if (raw === null) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const { v, remaining, last } = parsed as { v?: unknown; remaining?: unknown; last?: unknown };
  if (v !== 1 || !Array.isArray(remaining)) return null;
  const known = new Set(tracks);
  const kept: string[] = [];
  for (const song of remaining) {
    if (typeof song === "string" && known.has(song) && !kept.includes(song)) kept.push(song);
  }
  return { remaining: kept, last: typeof last === "string" && known.has(last) ? last : null };
}

/** The pass in browser storage; where storage is blocked it loads nothing and saves nothing. */
export function browserMusicPassStore(tracks: readonly string[], storage: () => Pick<Storage, "getItem" | "setItem"> | null = defaultStorage): MusicPassStore {
  return {
    load(): MusicPassState | null {
      try {
        return parseMusicPass(storage()?.getItem(MUSIC_PASS_KEY) ?? null, tracks);
      } catch {
        return null;
      }
    },
    save(state: MusicPassState): void {
      try {
        storage()?.setItem(MUSIC_PASS_KEY, JSON.stringify({ v: 1, remaining: [...state.remaining], last: state.last }));
      } catch {
        // Storage full or blocked: the pass still holds for this visit.
      }
    },
  };
}

function defaultStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}
