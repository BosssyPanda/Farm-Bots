/*
 * The browser's one save (M1 step 10, AGENTS.md §5.6): loads it once through loadSave, holds it in memory,
 * writes every change back to storage and tells subscribers. Plain TypeScript with no React import: a screen
 * reads it with useSyncExternalStore(store.subscribe, store.getSnapshot).
 *
 * - getSnapshot() returns the same object until something changes.
 * - update(action) writes and notifies only when the action returns a new object (applyRun returns the same
 *   one when a reply changes nothing). It never throws.
 * - No save loaded (the stored one would not load, and the player has not chosen to start over): updates are
 *   refused with a typed result. replaceWithFresh() is the player's choice to start over.
 * - Reconcile (lib/game/reconcile.ts) runs on every save the store takes in: after the load, after an import and
 *   when it adopts another tab's write. A change it makes is written back at once.
 * - Two tabs share one stored save. Before every update the store compares storage with the text it last
 *   wrote; when another tab wrote since, it adopts that save first, so a change is applied on top of the
 *   other tab's progress (last writer wins per action, never per whole save). refresh() does the same on
 *   demand, for a `storage` event.
 */

import { reconcile } from "@/lib/game/reconcile";
import { dayKey } from "@/lib/game/clock";
import { noteMisses } from "@/lib/game/practice";
import type { ConceptRegistry } from "@/lib/game/registry";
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
import { type ImportPreview, commitImport } from "@/lib/save/transfer";
import { type SaveError, type Save, SAVE_KEY } from "@/lib/save/types";

/** What a screen reads. Replaced (never mutated) on every change. */
export interface SaveSnapshot {
  /** The loaded save, or null while the stored one would not load. */
  readonly save: Save | null;
  /** True while the one-time "your old save was not carried over" notice has not been dismissed. */
  readonly oldSaveNotice: boolean;
  /** Set while no save is loaded: why, and where the unreadable text was kept (null when it could not be kept). */
  readonly corrupt: { readonly error: SaveError; readonly backupKey: string | null } | null;
  /**
   * True while storage holds a save this store did not write and cannot read (for example a newer deploy's
   * schema in another tab). Updates are refused, so nothing is overwritten; screens ask the player to reload.
   */
  readonly conflict: boolean;
  /** True after storage refused a write (the progress lives in memory only); false again after a write succeeds. */
  readonly writeFailed: boolean;
}

export type UpdateResult =
  /** `changed` is false when the action returned the same object: nothing was written. `persisted` is false when storage refused the write (the change is kept in memory). */
  | { readonly ok: true; readonly changed: boolean; readonly persisted: boolean; readonly save: Save }
  | { readonly ok: false; readonly reason: "no-save" | "storage-conflict" | "action-failed" };

export type ReplaceResult = { readonly ok: true } | { readonly ok: false; readonly error: SaveError };

export interface SaveStore {
  getSnapshot(): SaveSnapshot;
  subscribe(listener: () => void): () => void;
  update(action: (save: Save) => Save): UpdateResult;
  /** Adopts another tab's newer write, if any. Returns true when the snapshot changed. */
  refresh(): boolean;
  /** Clears the old-save notice flag and the snapshot's notice. */
  dismissOldSaveNotice(): void;
  /** The player chose to start over: keeps the unreadable text, writes a fresh save. Refused while a save is loaded. */
  replaceWithFresh(): ReplaceResult;
  /** Writes a confirmed import preview as the live save (the replaced save is backed up), reconciled. */
  importSave(preview: ImportPreview): ReplaceResult;
}

export interface SaveStoreOptions {
  readonly kv: KeyValueStore;
  readonly now: () => number;
  /** The content registry reconcile reads (lib/game/catalogRegistry.ts in the app). */
  readonly registry: ConceptRegistry;
  /** Islands this copy keeps open whatever the progress (every copy that is not the public site); default none. */
  readonly alwaysOpen?: ReadonlyArray<string>;
  /** A saveId for a fresh save; defaults to a random one. */
  readonly newId?: () => string;
  /** Receives every error the store catches (a throwing action, listener or storage call). Default: rethrow in a microtask. */
  readonly onError?: (error: unknown) => void;
}

export function createSaveStore(options: SaveStoreOptions): SaveStore {
  const { kv, now } = options;
  const newId = options.newId ?? newSaveId;
  const onError =
    options.onError ??
    ((error: unknown): void => {
      queueMicrotask(() => {
        throw error;
      });
    });
  const listeners = new Set<() => void>();
  let lastText: string | null = null;

  const { registry } = options;
  const alwaysOpen = options.alwaysOpen ?? [];
  const loaded = loadSave(kv, now(), newId);
  let snapshot: SaveSnapshot;
  if (loaded.kind === "error") {
    snapshot = { save: null, oldSaveNotice: hasMigrationNotice(kv), corrupt: { error: loaded.error, backupKey: loaded.backupKey }, conflict: false, writeFailed: false };
  } else {
    const reconciled = reconcile(loaded.save, registry, now(), alwaysOpen);
    if ((loaded.kind === "loaded" && loaded.migratedFrom !== null) || reconciled !== loaded.save) {
      writeSave(kv, reconciled);
    }
    lastText = JSON.stringify(reconciled);
    snapshot = { save: reconciled, oldSaveNotice: hasMigrationNotice(kv), corrupt: null, conflict: false, writeFailed: false };
  }

  function publish(next: SaveSnapshot): void {
    snapshot = next;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        onError(error); // a subscriber's failure must not stop the others or the save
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

  /** Compares storage with what this store last wrote. "conflict": it holds text this store cannot read. */
  function sync(): "same" | "adopted" | "conflict" {
    if (snapshot.save === null) {
      return "same";
    }
    const stored = readStored();
    if (stored === null || stored === lastText) {
      return "same";
    }
    const parsed = parseSaveText(stored);
    if (!parsed.ok) {
      if (!snapshot.conflict) {
        publish({ ...snapshot, conflict: true });
      }
      return "conflict";
    }
    lastText = stored;
    const adopted = reconcile(parsed.value.save, registry, now(), alwaysOpen);
    if (adopted !== parsed.value.save && writeSave(kv, adopted).ok) {
      lastText = JSON.stringify(adopted);
    }
    const changed = JSON.stringify(adopted) !== JSON.stringify(snapshot.save);
    if (changed || snapshot.conflict) {
      publish({ ...snapshot, save: adopted, conflict: false });
    }
    return changed ? "adopted" : "same";
  }

  function refresh(): boolean {
    return sync() === "adopted";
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
      if (sync() === "conflict") {
        return { ok: false, reason: "storage-conflict" };
      }
      const before = snapshot.save;
      if (before === null) {
        return { ok: false, reason: "no-save" };
      }
      let next: Save;
      try {
        next = action(before);
      } catch (error) {
        onError(error);
        return { ok: false, reason: "action-failed" };
      }
      if (next === before) {
        return { ok: true, changed: false, persisted: true, save: before };
      }
      // Practice: a step that ended on its 2nd try or later (or with Show me) is put on the list of what comes back (lib/game/practice.ts).
      next = noteMisses(before, next, registry, dayKey(now(), -new Date(now()).getTimezoneOffset()));
      const written = writeSave(kv, next);
      if (written.ok) {
        lastText = JSON.stringify(next);
      }
      publish({ ...snapshot, save: next, writeFailed: !written.ok });
      return { ok: true, changed: true, persisted: written.ok, save: next };
    },
    dismissOldSaveNotice() {
      if (!snapshot.oldSaveNotice) {
        return;
      }
      try {
        clearMigrationNotice(kv);
      } catch (error) {
        onError(error); // the notice only hides for this page load
      }
      publish({ ...snapshot, oldSaveNotice: false });
    },
    importSave(preview) {
      const incoming = reconcile(preview.incoming, registry, now(), alwaysOpen);
      const committed = commitImport(kv, { ...preview, incoming });
      if (!committed.ok) {
        return { ok: false, error: committed.error };
      }
      lastText = JSON.stringify(incoming);
      publish({ ...snapshot, save: incoming, corrupt: null, conflict: false, writeFailed: false });
      return { ok: true };
    },
    replaceWithFresh() {
      if (snapshot.save !== null) {
        return { ok: false, error: { code: "rejected", message: "A save is loaded; only an unreadable save can be replaced." } };
      }
      const replaced = storageReplaceWithFresh(kv, now(), newId);
      if (!replaced.ok) {
        return { ok: false, error: replaced.error };
      }
      const fresh = reconcile(replaced.value, registry, now(), alwaysOpen);
      if (fresh !== replaced.value) writeSave(kv, fresh);
      lastText = JSON.stringify(fresh);
      publish({ ...snapshot, save: fresh, corrupt: null, conflict: false, writeFailed: false });
      return { ok: true };
    },
  };
}
