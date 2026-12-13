/**
 * The save store's states as typed data for the screens (brief-ui-w3d step 4; backend README "What
 * the screens must do with the save store"). None of them happens on the FIXTURE kit's memory store;
 * the real store produces all of them at cutover, so the screens handle each now and none falls back
 * silently. The words live in components/screens/save/copy.ts.
 */
import type { KitActionResult } from "@/lib/ui/run/kit";
import type { SaveError, SaveSnapshot, SaveV2, UpdateResult } from "@/lib/ui/runTypes";

/** Whether play can use the save: not read yet (the server render and hydration), loaded, or not loadable. */
export type SaveGate =
  | { readonly kind: "reading" }
  | { readonly kind: "ready"; readonly save: SaveV2 }
  /** The stored save would not load: play waits until the player starts over. `error` is null only if the store gave no reason. */
  | { readonly kind: "blocked"; readonly error: SaveError | null; readonly backupKey: string | null };

export type SaveNotice =
  | { readonly kind: "corrupt"; readonly error: SaveError | null; readonly backupKey: string | null }
  | { readonly kind: "conflict" }
  | { readonly kind: "write-failed" }
  | { readonly kind: "old-save" };

export type UpdateRefusal = "no-save" | "storage-conflict" | "action-failed";

/** What a save change came to, for the line that reports it. */
export type SaveActionStatus =
  | { readonly kind: "saved"; readonly changed: boolean }
  | { readonly kind: "refused"; readonly reason: UpdateRefusal }
  | { readonly kind: "rejected"; readonly error: SaveError };

const READING: SaveGate = Object.freeze({ kind: "reading" });

/** null means the save has not been read in this render. */
export function saveGate(snapshot: SaveSnapshot | null): SaveGate {
  if (snapshot === null) return READING;
  if (snapshot.save !== null) return { kind: "ready", save: snapshot.save };
  return { kind: "blocked", error: snapshot.corrupt?.error ?? null, backupKey: snapshot.corrupt?.backupKey ?? null };
}

/** The states the screens must show, the heaviest first: a save that would not load, a conflict, a refused write, the old-save notice. */
export function saveNotices(snapshot: SaveSnapshot): readonly SaveNotice[] {
  const gate = saveGate(snapshot);
  const notices: readonly (SaveNotice | null)[] = [
    gate.kind === "blocked" ? { kind: "corrupt", error: gate.error, backupKey: gate.backupKey } : null,
    snapshot.conflict ? { kind: "conflict" } : null,
    snapshot.writeFailed ? { kind: "write-failed" } : null,
    snapshot.oldSaveNotice ? { kind: "old-save" } : null,
  ];
  return notices.filter((notice): notice is SaveNotice => notice !== null);
}

/** A typed status for every answer of update() (and of the kit's actions, which add the reducer's refusal). */
export function saveActionStatus(result: UpdateResult | KitActionResult): SaveActionStatus {
  if (result.ok) return { kind: "saved", changed: result.changed };
  if (result.reason === "rejected") return { kind: "rejected", error: result.error };
  return { kind: "refused", reason: result.reason };
}
