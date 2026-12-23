/**
 * Progress as a file: what the Settings screen's Save and Load buttons call. Saving writes the save store's
 * save as an export file (lib/save/transfer.ts); loading checks a chosen file, hands the screen a preview to
 * ask about, and only then replaces the save. A file that fails any check is "refused" and changes nothing.
 *
 * The file also carries the Basics tutorial state and the island greeting marks (kept in their own browser keys
 * beside the save), so a player on another computer is not sent through the tutorial again. Both are optional:
 * an older file has neither and still loads, and a part that does not read is dropped, never repaired.
 */
import type { ImportPreview } from "@/lib/save/transfer";
import { exportSave, previewImport } from "@/lib/save/transfer";
import { BASICS_KEY, parseBasicsState, type BasicsState } from "@/lib/ui/basics/progress";
import { INTRO_SEEN_KEY, introsSeen } from "@/lib/ui/islandIntro";
import type { SaveStore } from "./saveStore";

/** The two browser keys the file carries. Reading needs getItem, writing needs setItem. */
export type ExtraStorage = Pick<Storage, "getItem" | "setItem">;

export interface FileExtras {
  readonly basics: BasicsState | null;
  readonly introSeen: readonly string[] | null;
}

const NO_EXTRAS: FileExtras = { basics: null, introSeen: null };

function browserStorage(): ExtraStorage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export type SaveFileResult = { readonly ok: true; readonly value: { readonly name: string; readonly text: string } } | { readonly ok: false };

/** "aetherscript-progress-2026-12-23.json": the day in UTC. */
export function saveFileName(now: Date): string {
  return `aetherscript-progress-${now.toISOString().slice(0, 10)}.json`;
}

function extrasOf(storage: Pick<Storage, "getItem"> | null): Record<string, unknown> | undefined {
  if (storage === null) return undefined;
  const out: Record<string, unknown> = {};
  try {
    const basics = parseBasicsState(storage.getItem(BASICS_KEY));
    if (basics !== null) out.basics = basics;
    const seen = introsSeen(storage);
    if (seen.length > 0) out.introSeen = seen;
  } catch {
    // A browser that refuses reading: the file carries the save alone.
  }
  return Object.keys(out).length === 0 ? undefined : out;
}

/** The file to download; not ok while no save is loaded or the save is too large to export. */
export async function buildSaveFile(store: SaveStore, now: Date, storage: Pick<Storage, "getItem"> | null = browserStorage()): Promise<SaveFileResult> {
  const save = store.getSnapshot().save;
  if (save === null) return { ok: false };
  const text = await exportSave(save, now, extrasOf(storage));
  return text.ok ? { ok: true, value: { name: saveFileName(now), text: text.value } } : { ok: false };
}

export type PrepareLoad = { readonly kind: "ask"; readonly preview: ImportPreview; readonly extras: FileExtras } | { readonly kind: "refused" };

function readExtras(text: string): FileExtras {
  try {
    const raw = (JSON.parse(text) as { extras?: unknown }).extras;
    if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return NO_EXTRAS;
    const { basics, introSeen } = raw as { basics?: unknown; introSeen?: unknown };
    return {
      basics: basics === undefined ? null : parseBasicsState(JSON.stringify(basics)),
      introSeen: Array.isArray(introSeen) ? introSeen.filter((id): id is string => typeof id === "string") : null,
    };
  } catch {
    return NO_EXTRAS;
  }
}

/** Checks a chosen file's text against the current save. Writes nothing. */
export async function prepareLoad(text: string, store: SaveStore): Promise<PrepareLoad> {
  const preview = await previewImport(text, store.getSnapshot().save);
  return preview.ok ? { kind: "ask", preview: preview.value, extras: readExtras(text) } : { kind: "refused" };
}

/** Replaces the progress on this computer with the previewed file (the old save is kept as a backup), then the tutorial state and greeting marks the file carried. */
export function confirmLoad(store: SaveStore, preview: ImportPreview, extras: FileExtras = NO_EXTRAS, storage: ExtraStorage | null = browserStorage()): { readonly ok: boolean } {
  const done = store.importSave(preview);
  if (!done.ok) return { ok: false };
  try {
    if (storage !== null && extras.basics !== null) storage.setItem(BASICS_KEY, JSON.stringify(extras.basics));
    if (storage !== null && extras.introSeen !== null && extras.introSeen.length > 0) storage.setItem(INTRO_SEEN_KEY, JSON.stringify({ v: 1, seen: extras.introSeen }));
  } catch {
    // Storage refused the extras: the progress is loaded, the tutorial may be offered again.
  }
  return { ok: true };
}
