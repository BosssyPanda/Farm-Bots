/*
 * Save export and import (AGENTS.md §5.6): the file is `{format: "farmbots-save", schema, exportedAt, sha256,
 * save}`, at most 2 MB. Import verifies the SHA-256 (Web Crypto, no dependency), migrates older schemas,
 * refuses newer ones and answers a preview (what would change); the UI confirms, then commitImport writes.
 * Editable browser saves are accepted: the checksum catches damage, not tampering (no server signing).
 */

import { utf8Length } from "@/lib/runner/contract";
import { type KeyValueStore, migrate, writeSave } from "./storage";
import { type Result, type Save, EXPORT_FORMAT, MAX_EXPORT_BYTES, PRE_IMPORT_BACKUP_KEY, SAVE_KEY, fail, ok } from "./types";

export interface ExportFile {
  readonly format: typeof EXPORT_FORMAT;
  readonly schema: number;
  readonly exportedAt: string;
  readonly sha256: string;
  readonly save: Save;
  /** Beside-the-save state the game keeps in its own browser keys (the Basics tutorial, the island greetings). Optional: an older file has none; the checksum covers the save only. */
  readonly extras?: unknown;
}

const HEX64 = /^[0-9a-f]{64}$/;

/** Lowercase hex SHA-256 of the text's UTF-8 bytes. */
export async function sha256Hex(text: string): Promise<string> {
  const digest = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** The text a save is hashed as: its JSON, exactly as stored in the file's `save` key. */
function checksumText(save: unknown): string {
  return JSON.stringify(save);
}

/** The export file's text for a save. Refused when it would pass the 2 MB cap. */
export async function exportSave(save: Save, now: Date, extras?: unknown): Promise<Result<string>> {
  const file: ExportFile = {
    format: EXPORT_FORMAT,
    schema: save.schema,
    exportedAt: now.toISOString(),
    sha256: await sha256Hex(checksumText(save)),
    save,
    ...(extras === undefined ? {} : { extras }),
  };
  const text = JSON.stringify(file);
  if (utf8Length(text) > MAX_EXPORT_BYTES) {
    return fail("too-large", "This save is larger than the 2 MB export limit.");
  }
  return ok(text);
}

/** What a save holds, in numbers the confirm dialog can show. */
export interface SaveSummary {
  readonly saveId: string;
  readonly updatedAt: number;
  readonly objectivesPassed: number;
  readonly conceptsMastered: number;
  readonly drills: number;
  readonly codeSlots: number;
}

export function summarize(save: Save): SaveSummary {
  return {
    saveId: save.saveId,
    updatedAt: save.updatedAt,
    objectivesPassed: Object.values(save.progress.objectives).filter((o) => o.status === "passed").length,
    conceptsMastered: Object.values(save.progress.concepts).filter((c) => c.mastered).length,
    drills: Object.keys(save.practice).length,
    codeSlots: Object.keys(save.code).length,
  };
}

export interface ImportPreview {
  /** The save that would replace the current one, migrated to the current schema. */
  readonly incoming: Save;
  /** The schema the file had: differs from the current one when a migration ran. */
  readonly fromSchema: number;
  readonly exportedAt: string;
  /** The current save's numbers; null when there is none. */
  readonly current: SaveSummary | null;
  readonly next: SaveSummary;
  /** Objectives the player has passed now that the file has not: replacing would lose them. */
  readonly passesLost: ReadonlyArray<string>;
  /** Objectives the file has passed that the current save has not. */
  readonly passesGained: ReadonlyArray<string>;
  /** True when the file is the same save (same id) and not older than the current one. */
  readonly sameSaveNewer: boolean;
}

function passedIds(save: Save): ReadonlySet<string> {
  return new Set(Object.keys(save.progress.objectives).filter((id) => save.progress.objectives[id].status === "passed"));
}

/**
 * Checks an export file's text and answers what importing it would change. Order: size, JSON, format,
 * checksum, schema (newer refused, older migrated), save validation. Nothing is written.
 */
export async function previewImport(text: string, current: Save | null): Promise<Result<ImportPreview>> {
  if (utf8Length(text) > MAX_EXPORT_BYTES) {
    return fail("too-large", "That file is larger than 2 MB, so it is not a save this game exported.");
  }
  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    return fail("bad-json", "That file is not valid JSON.");
  }
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return fail("bad-format", "That file is not a Farm Bots save.");
  }
  const file = value as Record<string, unknown>;
  const keys = Object.keys(file).sort().join(",");
  if (file.format !== EXPORT_FORMAT || (keys !== "exportedAt,format,save,schema,sha256" && keys !== "exportedAt,extras,format,save,schema,sha256")) {
    return fail("bad-format", "That file is not a Farm Bots save.");
  }
  if (typeof file.exportedAt !== "string" || Number.isNaN(Date.parse(file.exportedAt)) || typeof file.sha256 !== "string" || !HEX64.test(file.sha256)) {
    return fail("bad-format", "That file's header is damaged.");
  }
  if (typeof file.schema !== "number" || !Number.isInteger(file.schema)) {
    return fail("bad-format", "That file's schema number is damaged.");
  }
  if ((await sha256Hex(checksumText(file.save))) !== file.sha256) {
    return fail("bad-checksum", "That file was changed or damaged after it was exported (its checksum does not match).");
  }
  const inner = typeof file.save === "object" && file.save !== null ? (file.save as Record<string, unknown>).schema : undefined;
  if (inner !== file.schema) {
    return fail("bad-format", "That file's schema number does not match its save.");
  }
  const migrated = migrate(file.save);
  if (!migrated.ok) {
    return migrated;
  }
  const incoming = migrated.value.save;
  const before = current === null ? new Set<string>() : passedIds(current);
  const after = passedIds(incoming);
  return ok({
    incoming,
    fromSchema: migrated.value.fromSchema,
    exportedAt: file.exportedAt,
    current: current === null ? null : summarize(current),
    next: summarize(incoming),
    passesLost: [...before].filter((id) => !after.has(id)).sort(),
    passesGained: [...after].filter((id) => !before.has(id)).sort(),
    sameSaveNewer: current !== null && current.saveId === incoming.saveId && incoming.updatedAt >= current.updatedAt,
  });
}

/**
 * Writes a confirmed preview as the live save. The save it replaces is first copied to
 * PRE_IMPORT_BACKUP_KEY, so a wrong import can be undone by hand.
 */
export function commitImport(store: KeyValueStore, preview: ImportPreview): Result<Save> {
  try {
    const existing = store.getItem(SAVE_KEY);
    if (existing !== null) {
      store.setItem(PRE_IMPORT_BACKUP_KEY, existing);
    }
  } catch {
    return fail("storage-failed", "The browser would not store the backup of the current save, so nothing was imported.");
  }
  return writeSave(store, preview.incoming);
}
