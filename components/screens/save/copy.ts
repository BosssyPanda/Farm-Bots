/**
 * DRAFT copy for the save store's states (brief-ui-w3d step 4; brief-common rule 8): none of it is
 * founder-approved yet. The states themselves are typed in lib/ui/saveStatus.ts.
 */
import type { SaveActionStatus, UpdateRefusal } from "@/lib/ui/saveStatus";

export const SAVE_COPY = {
  /** oldSaveNotice: shown once, until the player dismisses it. */
  oldSave: "Your old save was not carried over to this version, so your progress starts fresh.",
  dismiss: "Dismiss",
  /** save null with corrupt: play is blocked until the player starts over (import comes later). */
  corrupt: "Your save could not be read, so play is paused. You can start over with a fresh save.",
  backupKept: "A copy of the unreadable save is kept in this browser.",
  backupLost: "The unreadable save could not be kept, so starting over replaces it for good.",
  reason: (message: string): string => `Details: ${message}`,
  startOver: "Start over",
  startOverFailed: (message: string): string => `Starting over did not work: ${message}`,
  /** conflict: storage holds a save this tab cannot read; nothing is overwritten. */
  conflict: "Another tab saved progress that this tab cannot read, so nothing here is being saved. Reload the page to continue.",
  reload: "Reload",
  /** writeFailed: progress lives in memory until a write succeeds. */
  writeFailed: "This browser refused to save your progress. It is kept until you close this tab, and saving resumes once the browser allows it.",
  /** update() refusals: nothing was written. */
  refused: {
    "no-save": "Nothing was saved, because no save is loaded.",
    "storage-conflict": "Nothing was saved, because another tab has a save this tab cannot read. Reload the page.",
    "action-failed": "Nothing was saved, because something went wrong on our side.",
  } satisfies Readonly<Record<UpdateRefusal, string>>,
  rejected: (message: string): string => `Nothing was saved: ${message}`,
} as const;

/** The words for a save change's status; null when it was saved. */
export function saveActionMessage(status: SaveActionStatus): string | null {
  switch (status.kind) {
    case "saved":
      return null;
    case "refused":
      return SAVE_COPY.refused[status.reason];
    case "rejected":
      return SAVE_COPY.rejected(status.error.message);
  }
}
