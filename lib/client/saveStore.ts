/*
 * The browser's one SaveV2 (M1 step 10, AGENTS.md §5.6): loads it once through loadSave, holds it in memory,
 * writes every change back to storage and tells subscribers. Plain TypeScript with no React import: a screen
 * reads it with useSyncExternalStore(store.subscribe, store.getSnapshot).
 *
 * - getSnapshot() returns the same object until something changes.
 * - update(action) writes and notifies only when the action returns a new object (applyRun returns the same
 *   one when a reply changes nothing). It never throws.
 * - No save loaded (the stored one would not load, and the player has not chosen to start over): updates are
 *   refused with a typed result. replaceWithFresh() is the player's choice to start over.
 * - Two tabs share one stored save. Before every update the store compares storage with the text it last
 *   wrote; when another tab wrote since, it adopts that save first, so a change is applied on top of the
 *   other tab's progress (last writer wins per action, never per whole save). refresh() does the same on
 *   demand, for a `storage` event.
 */

import {
  type KeyValueStore,
  clearMigrationNotice,
  hasMigrationNotice,
  loadSave,
  newSaveId,
  parseSaveText,
  replaceWithFresh as storageReplaceWithFresh,
  writeSave,
} from "@/lib/save/storage";
import { type SaveError, type SaveV2, SAVE_KEY } from "@/lib/save/types";

/** What a screen reads. Replaced (never mutated) on every change. */
export interface SaveSnapshot {
  /** The loaded save, or null while the stored one would not load. */
  readonly save: SaveV2 | null;
  /** True while the one-time "your old save was not carried over" notice has not been dismissed. */
  readonly oldSaveNotice: boolean;
  /** Set while no save is loaded: why, and where the unreadable text was kept (null when it could not be kept). */
  readonly corrupt: { readonly error: SaveError; readonly backupKey: string | null } | null;
}

export type UpdateResult =
  /** `changed` is false when the action returned the same object: nothing was written. `persisted` is false when storage refused the write (the change is kept in memory). */
  | { readonly ok: true; readonly changed: boolean; readonly persisted: boolean; readonly save: SaveV2 }
  | { readonly ok: false; readonly reason: "no-save" };

export type ReplaceResult = { readonly ok: true } | { readonly ok: false; readonly error: SaveError };

export interface SaveStore {
  getSnapshot(): SaveSnapshot;
  subscribe(listener: () => void): () => void;
  update(action: (save: SaveV2) => SaveV2): UpdateResult;
  /** Adopts another tab's newer write, if any. Returns true when the snapshot changed. */
  refresh(): boolean;
  /** Clears the old-save notice flag and the snapshot's notice. */
  dismissOldSaveNotice(): void;
  /** The player chose to start over: keeps the unreadable text, writes a fresh save. Refused while a save is loaded. */
  replaceWithFresh(): ReplaceResult;
}

export interface SaveStoreOptions {
  readonly kv: KeyValueStore;
  readonly now: () => number;
  /** A saveId for a fresh save; defaults to a random one. */
  readonly newId?: () => string;
}

export function createSaveStore(options: SaveStoreOptions): SaveStore {
  const { kv, now } = options;
  const newId = options.newId ?? newSaveId;
  const listeners = new Set<() => void>();
  let lastText: string | null = null;

  const loaded = loadSave(kv, now(), newId);
  let snapshot: SaveSnapshot;
  if (loaded.kind === "error") {
    snapshot = { save: null, oldSaveNotice: hasMigrationNotice(kv), corrupt: { error: loaded.error, backupKey: loaded.backupKey } };
  } else {
    if (loaded.kind === "loaded" && loaded.migratedFrom !== null) {
      writeSave(kv, loaded.save);
    }
    lastText = JSON.stringify(loaded.save);
    snapshot = { save: loaded.save, oldSaveNotice: hasMigrationNotice(kv), corrupt: null };
  }

  function publish(next: SaveSnapshot): void {
    snapshot = next;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
        // A subscriber's failure must not stop the others or the save.
      }
    }
  }

  function readStored(): string | null {
    try {
      return kv.getItem(SAVE_KEY);
    } catch {
      return null;
    }
  }

  function refresh(): boolean {
    if (snapshot.save === null) {
      return false;
    }
    const stored = readStored();
    if (stored === null || stored === lastText) {
      return false;
    }
    const parsed = parseSaveText(stored);
    if (!parsed.ok) {
      return false;
    }
    lastText = stored;
    if (JSON.stringify(parsed.value.save) === JSON.stringify(snapshot.save)) {
      return false;
    }
    publish({ ...snapshot, save: parsed.value.save });
    return true;
  }

  return {
    getSnapshot: () => snapshot,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    refresh,
    update(action) {
      if (snapshot.save === null) {
        return { ok: false, reason: "no-save" };
      }
      refresh();
      const before = snapshot.save;
      if (before === null) {
        return { ok: false, reason: "no-save" };
      }
      let next: SaveV2;
      try {
        next = action(before);
      } catch {
        // An action that throws is a bug in the caller; the save stays as it was.
        return { ok: true, changed: false, persisted: true, save: before };
      }
      if (next === before) {
        return { ok: true, changed: false, persisted: true, save: before };
      }
      const written = writeSave(kv, next);
      if (written.ok) {
        lastText = JSON.stringify(next);
      }
      publish({ ...snapshot, save: next });
      return { ok: true, changed: true, persisted: written.ok, save: next };
    },
    dismissOldSaveNotice() {
      if (!snapshot.oldSaveNotice) {
        return;
      }
      try {
        clearMigrationNotice(kv);
      } catch {
        // The notice only hides for this page load.
      }
      publish({ ...snapshot, oldSaveNotice: false });
    },
    replaceWithFresh() {
      if (snapshot.save !== null) {
        return { ok: false, error: { code: "rejected", message: "A save is loaded; only an unreadable save can be replaced." } };
      }
      const replaced = storageReplaceWithFresh(kv, now(), newId);
      if (!replaced.ok) {
        return { ok: false, error: replaced.error };
      }
      lastText = JSON.stringify(replaced.value);
      publish({ ...snapshot, save: replaced.value, corrupt: null });
      return { ok: true };
    },
  };
}
