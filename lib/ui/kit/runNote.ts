/**
 * mirror of backend's runNote; replaced at the reconcile.
 *
 * Backend's lib/client/runNote.ts (brief-kit-notpassed.md, "Backend's contract") turns a run reply into the
 * one note the clipboard shows. The kit's reason line and its code mark read only this shape, so the
 * reconcile swaps the source (FIXTURE strings in fixtures/ui/ until then) for runNote with no screen change.
 * Assumed here, to confirm at the reconcile: `file` and `codeLine` are null when the note has no place in
 * the code.
 */
import type { RunResponseV2 } from "@/lib/ui/runTypes";

export type RunNoteReason =
  | "checks-failed"
  | "structure-check"
  | "compile-error"
  | "not-allowed"
  | "crash"
  | "out-of-moves"
  | "time-limit"
  | "memory-limit"
  | "locked"
  | "too-many-runs"
  | "runs-used-up"
  | "offline"
  | "server-error";

export interface NotYetNote {
  readonly kind: "not-yet";
  readonly reason: RunNoteReason;
  /** The plain draft sentence for the reason line. */
  readonly line: string;
  /** With codeLine, places the compile-error mark. */
  readonly file: string | null;
  readonly codeLine: number | null;
}

export type RunNote =
  | { readonly kind: "passed" }
  /** No verdict, as on the free plot: no tag, and the status returns to ready. */
  | { readonly kind: "ran" }
  | NotYetNote;

/** runNote's signature: the FIXTURE source until the reconcile, then backend's function. */
export type RunNoteSource = (response: RunResponseV2) => RunNote;
