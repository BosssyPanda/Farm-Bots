/**
 * Progress as a file: what the Settings screen's Save and Load buttons call. Saving writes the save store's
 * save as an export file (lib/save/transfer.ts); loading checks a chosen file, hands the screen a preview to
 * ask about, and only then replaces the save. A file that fails any check is "refused" and changes nothing.
 */
import type { ImportPreview } from "@/lib/save/transfer";
import { exportSave, previewImport } from "@/lib/save/transfer";
import type { SaveStore } from "./saveStore";

export type SaveFileResult = { readonly ok: true; readonly value: { readonly name: string; readonly text: string } } | { readonly ok: false };

/** "aetherscript-progress-2026-12-23.json": the day in UTC. */
export function saveFileName(now: Date): string {
  return `aetherscript-progress-${now.toISOString().slice(0, 10)}.json`;
}

/** The file to download; not ok while no save is loaded or the save is too large to export. */
export async function buildSaveFile(store: SaveStore, now: Date): Promise<SaveFileResult> {
  const save = store.getSnapshot().save;
  if (save === null) return { ok: false };
  const text = await exportSave(save, now);
  return text.ok ? { ok: true, value: { name: saveFileName(now), text: text.value } } : { ok: false };
}

export type PrepareLoad = { readonly kind: "ask"; readonly preview: ImportPreview } | { readonly kind: "refused" };

/** Checks a chosen file's text against the current save. Writes nothing. */
export async function prepareLoad(text: string, store: SaveStore): Promise<PrepareLoad> {
  const preview = await previewImport(text, store.getSnapshot().save);
  return preview.ok ? { kind: "ask", preview: preview.value } : { kind: "refused" };
}

/** Replaces the progress on this computer with the previewed file (the old save is kept as a backup). */
export function confirmLoad(store: SaveStore, preview: ImportPreview): { readonly ok: boolean } {
  return { ok: store.importSave(preview).ok };
}
