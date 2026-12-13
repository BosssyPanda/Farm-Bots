/**
 * Connects the settings store to this browser's saved preferences (brief-ui-w3b step 7): one read
 * when the first new screen mounts, then a write of the four groups on every change. Storage
 * access itself lives in prefsStorage.ts.
 *
 * - Stored and valid: applied to the store, prefsStatus "stored".
 * - Nothing stored: the defaults stay, prefsStatus "default"; the first change writes.
 * - Unreadable (bad or newer): the defaults stay and prefsStatus is "unreadable". Loading never
 *   writes, so the saved value stays until the player's first settings change replaces it; the
 *   Settings status line says so beforehand (lead ruling, wave 3c: no reset button).
 * - The browser refuses storage (no localStorage, a read or a write that throws: blocked site data,
 *   quota): prefsStatus is "unavailable" (lead ruling, wave 3d), so the Settings line says changes
 *   last until reload. After a refused write the next change tries again and reads "stored" when it
 *   lands; where there is no storage at all, nothing is ever written.
 */
import {
  applyStoredPrefs,
  pickPrefs,
  samePrefs,
  setPrefsStatus,
  subscribeSettings,
  type PlayerPrefs,
  type PrefsStatus,
} from "@/lib/stores/settings";
import { browserPrefsStorage, readPrefs, writePrefs, type PrefsStorage } from "./prefsStorage";

/** Loads, then saves every change until the returned function stops it. */
export function startPrefs(storage: PrefsStorage | null): () => void {
  const read = readPrefs(storage);
  if (read.status === "stored") applyStoredPrefs(read.prefs);
  else setPrefsStatus(read.status);
  if (storage === null) return () => undefined;
  return subscribeSettings((state, previous) => {
    if (samePrefs(state, previous)) return;
    const next: PrefsStatus = saved(storage, state) ? "stored" : "unavailable";
    if (state.prefsStatus !== next) setPrefsStatus(next);
  });
}

function saved(storage: PrefsStorage, state: PlayerPrefs): boolean {
  try {
    writePrefs(storage, pickPrefs(state));
    return true;
  } catch {
    return false;
  }
}

let stop: (() => void) | null = null;

/** Once per page: later screens share the store, so a second read could undo unsaved changes. */
export function connectPrefs(storage: PrefsStorage | null = browserPrefsStorage()): void {
  if (stop === null) stop = startPrefs(storage);
}

/** For tests: forgets the connection so the next connectPrefs reads again. */
export function disconnectPrefs(): void {
  stop?.();
  stop = null;
}
