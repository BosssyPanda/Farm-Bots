/*
 * Save storage (AGENTS.md §5.6): the live save in localStorage under `farmbots.save.v2`, read and written
 * through a small interface so tests run without a browser.
 *
 * - First load with v1 keys and no v2 save: a fresh save, a one-time notice flag (NOTICE_KEY) the UI reads
 *   and clears, and the v1 keys copied once to backup keys (kept one release; never overwritten, never
 *   deleted here).
 * - A stored save that will not load (bad JSON, bad shape, a newer schema, no migration) is never replaced
 *   or dropped: loadSave answers a typed error and keeps the text in a corrupt-backup key. The live key stays
 *   as it was until the UI calls replaceWithFresh (the player chose to start over).
 * - Migration: `migrate` walks `MIGRATIONS` one schema at a time up to SAVE_SCHEMA; a newer schema is refused.
 *   Schema 2 migrates to 3 (MIGRATIONS[2]); no schema before 2 existed in this format, so it is unsupported.
 *   The storage key stays `farmbots.save.v2`: the `schema` field is the version. The game (lib/client/saveStore.ts)
 *   runs reconcile (lib/game/reconcile.ts) on what loads.
 */

import { type Result, type Save, type SaveError, CORRUPT_BACKUP_PREFIX, NOTICE_KEY, SAVE_KEY, SAVE_SCHEMA, V1_BACKUP_PREFIX, V1_CODE_PREFIX, V1_KEYS, fail, ok } from "./types";
import { createEmptySave, defaultGroups, parseSave } from "./schema";
import { parseSaveV2 } from "./schemaV2";

/** The slice of localStorage the save layer uses. */
export interface KeyValueStore {
  getItem(key: string): string | null;
  /** Throws when the store refuses the write (quota, private mode): the save layer turns it into a typed error. */
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
  keys(): ReadonlyArray<string>;
}

/** A store in memory, for tests and for runs with no browser storage. */
export function createMemoryStore(initial: Readonly<Record<string, string>> = {}): KeyValueStore {
  const data = new Map<string, string>(Object.entries(initial));
  return {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
    keys: () => [...data.keys()],
  };
}

/** localStorage as a KeyValueStore, or null when there is none (server render) or it refuses to open. */
export function browserStore(): KeyValueStore | null {
  try {
    if (typeof window === "undefined" || !window.localStorage) {
      return null;
    }
    const storage = window.localStorage;
    return {
      getItem: (key) => storage.getItem(key),
      setItem: (key, value) => storage.setItem(key, value),
      removeItem: (key) => storage.removeItem(key),
      keys: () => Array.from({ length: storage.length }, (_, index) => storage.key(index)).filter((key): key is string => key !== null),
    };
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------------------------------
// Migration
// ---------------------------------------------------------------------------------------------------

/** One step: schema N to N + 1, on the unvalidated JSON value. */
export type Migration = (value: Readonly<Record<string, unknown>>) => unknown;

/**
 * Schema 2 to 3 (universe brief v2, item U1). Carries saveId, updatedAt, progress, code, practice and
 * settings; drops world, economy and research (empty slots no build ever wrote to); every new group starts at
 * its default (Home Farm open, goal 60) and `openedAt` is `updatedAt`. The input is checked with the schema 2
 * parser first, so a damaged schema 2 save fails here instead of migrating garbage. The game's reconcile pass
 * (opening islands, paying XP owed for passes already made) runs after the load.
 */
function migrate2to3(value: Readonly<Record<string, unknown>>): unknown {
  const old = parseSaveV2(value);
  if (!old.ok) {
    throw new Error(old.error.message);
  }
  const { saveId, updatedAt, progress, code, practice, settings } = old.value;
  return { schema: 3, saveId, updatedAt, openedAt: updatedAt, progress, code, practice, settings, ...defaultGroups() };
}

export const MIGRATIONS: Readonly<Record<number, Migration>> = { 2: migrate2to3 };

export interface Migrated {
  readonly save: Save;
  /** The schema the value had before migration; equal to SAVE_SCHEMA when none ran. */
  readonly fromSchema: number;
}

/** Migrates an unvalidated value to the current schema and validates it. Newer schemas are refused. */
export function migrate(value: unknown, migrations: Readonly<Record<number, Migration>> = MIGRATIONS, target: number = SAVE_SCHEMA): Result<Migrated> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return fail("invalid", "The save is not an object.");
  }
  let current: unknown = value;
  const schema = (value as Record<string, unknown>).schema;
  if (typeof schema !== "number" || !Number.isInteger(schema) || schema < 1) {
    return fail("invalid", "The save has no schema number.", "save.schema");
  }
  if (schema > target) {
    return fail("newer-schema", `This save was written by a newer version of the game (schema ${schema}); this one reads up to schema ${target}.`, "save.schema");
  }
  for (let from = schema; from < target; from++) {
    const step = migrations[from];
    if (step === undefined) {
      return fail("unsupported-schema", `There is no way to read a schema ${from} save.`, "save.schema");
    }
    try {
      current = step(current as Record<string, unknown>);
    } catch {
      return fail("invalid", `Migrating the save from schema ${from} failed.`, "save.schema");
    }
    if (typeof current !== "object" || current === null || (current as Record<string, unknown>).schema !== from + 1) {
      return fail("invalid", `Migrating from schema ${from} did not produce schema ${from + 1}.`, "save.schema");
    }
  }
  const parsed = parseSave(current);
  return parsed.ok ? ok({ save: parsed.value, fromSchema: schema }) : parsed;
}

/** Parses saved text: JSON, migration, validation. */
export function parseSaveText(text: string): Result<Migrated> {
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return fail("bad-json", "The saved text is not valid JSON.");
  }
  return migrate(value);
}

// ---------------------------------------------------------------------------------------------------
// Load, write, notice
// ---------------------------------------------------------------------------------------------------

export type LoadResult =
  /** A valid save was stored. `migratedFrom` is set when an older schema was migrated (the caller writes it back). */
  | { readonly kind: "loaded"; readonly save: Save; readonly migratedFrom: number | null }
  /** Nothing was stored: a fresh save was written. `v1Found` is true when v1 keys existed (the notice flag is set). */
  | { readonly kind: "fresh"; readonly save: Save; readonly v1Found: boolean }
  /** The stored save would not load. Its text is kept in `backupKey`; the live key is untouched. */
  | { readonly kind: "error"; readonly error: SaveError; readonly backupKey: string | null };

export function hasV1Data(store: KeyValueStore): boolean {
  return store.keys().some((key) => V1_KEYS.includes(key) || key.startsWith(V1_CODE_PREFIX));
}

function copyV1Keys(store: KeyValueStore): void {
  for (const key of store.keys()) {
    if (!(V1_KEYS.includes(key) || key.startsWith(V1_CODE_PREFIX))) {
      continue;
    }
    const backupKey = `${V1_BACKUP_PREFIX}${key}`;
    const text = store.getItem(key);
    if (text !== null && store.getItem(backupKey) === null) {
      store.setItem(backupKey, text);
    }
  }
}

/** Writes the save under SAVE_KEY. A store that refuses the write (quota) gives a typed error. */
export function writeSave(store: KeyValueStore, save: Save): Result<Save> {
  try {
    store.setItem(SAVE_KEY, JSON.stringify(save));
    return ok(save);
  } catch {
    return fail("storage-failed", "The browser would not store the save (storage full or blocked).");
  }
}

function backupCorrupt(store: KeyValueStore, text: string, now: number): string | null {
  try {
    for (const key of store.keys()) {
      if (key.startsWith(CORRUPT_BACKUP_PREFIX) && store.getItem(key) === text) {
        return key;
      }
    }
    const key = `${CORRUPT_BACKUP_PREFIX}${now}`;
    store.setItem(key, text);
    return key;
  } catch {
    return null;
  }
}

/**
 * Loads the save. `newId` supplies a saveId when a fresh save is made (see {@link newSaveId}).
 * Never throws; never drops data.
 */
export function loadSave(store: KeyValueStore, now: number, newId: () => string = newSaveId): LoadResult {
  let text: string | null;
  try {
    text = store.getItem(SAVE_KEY);
  } catch {
    return { kind: "error", error: { code: "storage-failed", message: "The browser would not let the game read its save." }, backupKey: null };
  }
  if (text === null) {
    return startFresh(store, now, newId);
  }
  const parsed = parseSaveText(text);
  if (!parsed.ok) {
    return { kind: "error", error: parsed.error, backupKey: backupCorrupt(store, text, now) };
  }
  return { kind: "loaded", save: parsed.value.save, migratedFrom: parsed.value.fromSchema === SAVE_SCHEMA ? null : parsed.value.fromSchema };
}

function startFresh(store: KeyValueStore, now: number, newId: () => string): LoadResult {
  const v1Found = hasV1Data(store);
  if (v1Found) {
    try {
      copyV1Keys(store);
      store.setItem(NOTICE_KEY, "v1-reset");
    } catch {
      // The save below reports a full store; the notice and backups are best effort.
    }
  }
  const save = createEmptySave(newId(), now);
  writeSave(store, save);
  return { kind: "fresh", save, v1Found };
}

/**
 * The player chose to start over after a load error: writes a fresh save over the live key. The corrupt text
 * is already in its backup key (loadSave kept it); this copies it again if it is not, then replaces it.
 */
export function replaceWithFresh(store: KeyValueStore, now: number, newId: () => string = newSaveId): Result<Save> {
  const text = store.getItem(SAVE_KEY);
  if (text !== null) {
    backupCorrupt(store, text, now);
  }
  return writeSave(store, createEmptySave(newId(), now));
}

/** True while the one-time "your old save was not carried over" notice has not been cleared. */
export function hasMigrationNotice(store: KeyValueStore): boolean {
  return store.getItem(NOTICE_KEY) !== null;
}

export function clearMigrationNotice(store: KeyValueStore): void {
  store.removeItem(NOTICE_KEY);
}

/** A save id: 32 hex characters from the platform's cryptographic random source. */
export function newSaveId(): string {
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}
