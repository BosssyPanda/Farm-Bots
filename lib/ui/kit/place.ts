/**
 * Where the player was on each island, kept for as long as the page is open (design.md change 5: leaving by Map, Menu,
 * Settings or the Title screen never loses the player's place). Memory only, like lib/ui/kit/stepDrafts.ts and the session's
 * editor files: a client-side move away and back finds the same view, the same lesson step and the same challenge; a reload
 * starts the island over from the save, as it always did. Nothing is saved.
 */
export type IslandView =
  | {
      readonly kind: "lesson";
      readonly concept: string;
      /** The challenge Challenge opens, when Next challenge or the Lesson button brought the player here. */
      readonly then: string | null;
      /** The Lesson button brought the player from this challenge: the lesson's ticket shows a Challenge button that goes straight back. */
      readonly back: boolean;
    }
  | { readonly kind: "challenges"; readonly target: string | null };

const memories: Map<string, unknown>[] = [];

/** A map that lives as long as the page and is emptied by resetPlaces (and so by resetStepDrafts). */
export function placeMemory<V>(): Map<string, V> {
  const memory = new Map<string, V>();
  memories.push(memory);
  return memory;
}

const views = placeMemory<IslandView>();
const steps = placeMemory<string>();
const challenges = placeMemory<string>();

export function keepView(islandId: string, view: IslandView): void {
  views.set(islandId, view);
}

/** The view the player left the island in, or null when they have not been here this visit. */
export function viewOf(islandId: string): IslandView | null {
  return views.get(islandId) ?? null;
}

export function keepStepId(islandId: string, stepId: string): void {
  steps.set(islandId, stepId);
}

/** The lesson step the player was on, when it is one of `stepIds`; else null. */
export function stepIdOf(islandId: string, stepIds: readonly string[]): string | null {
  const id = steps.get(islandId);
  return id !== undefined && stepIds.includes(id) ? id : null;
}

export function keepChallengeId(islandId: string, challengeId: string): void {
  challenges.set(islandId, challengeId);
}

/** The challenge the player had open, when it is one of `ids`; else null. */
export function challengeIdOf(islandId: string, ids: readonly string[]): string | null {
  const id = challenges.get(islandId);
  return id !== undefined && ids.includes(id) ? id : null;
}

/** Forgets every place (a reload does this by itself; tests call it). */
export function resetPlaces(): void {
  for (const memory of memories) memory.clear();
}
