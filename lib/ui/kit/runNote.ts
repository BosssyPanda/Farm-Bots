/**
 * The run note's shape as the kit reads it. Backend's lib/client/runNote.ts (pin 24ead1e) turns a run reply into
 * the one note the clipboard shows, and the kit calls it directly on both kits (useKitRun); backend's RunNote has
 * this same shape, which the type check holds the kit to. The kit's reason line and its code mark read only
 * this shape. `file` and `codeLine` are null when the note has no place in the code.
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
  | "server-error"
  | "same-code";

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

/** runNote's signature: backend's function, or a test's stand-in. */
export type RunNoteSource = (response: RunResponseV2) => RunNote;
