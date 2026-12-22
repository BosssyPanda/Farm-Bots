/**
 * What the player typed into a server-run lesson step's own part (the token, the lines or the file), kept per step for as
 * long as the page is open, so Back and Next step do not lose it (founder brief, 2026-12-22). Memory only: a reload starts
 * the steps over, as it does the hints. Nothing is saved.
 */
const drafts = new Map<string, string>();

/** The text kept for the step, or null when the player has not typed in it yet. */
export function draftOf(stepId: string): string | null {
  return drafts.get(stepId) ?? null;
}

export function keepDraft(stepId: string, text: string): void {
  drafts.set(stepId, text);
}

/** Forgets every draft (a reload does this by itself; tests call it). */
export function resetStepDrafts(): void {
  drafts.clear();
}
