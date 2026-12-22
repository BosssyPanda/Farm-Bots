"use client";

/**
 * The island intro (founder answer line 176): the first time a player opens an island with intro words, Bossy greets
 * them, one line per screen: Next on each, Start on the last, a small Skip on every screen (Escape skips too). Start or Skip
 * marks the island's intro seen. Since design.md change 3 the greeting is the clipboard's top sheet on the lesson screen
 * (components/screens/explain/GreetingSheet.tsx, driven by LessonStepScreen); this module holds what decides whether it is up.
 */
import { useCallback, useSyncExternalStore } from "react";
import { ISLAND_INTROS, introLinesFor, introSeen, markIntroSeen } from "@/lib/ui/islandIntro";

/** Islands dismissed this visit, so the intro closes even where storage is blocked. */
const dismissed = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** True while the island's intro is up: it has words, the player has not seen it and has no progress there. */
export function useIslandIntroOpen(islandId: string, returning: boolean): boolean {
  const seen = useSyncExternalStore(
    subscribe,
    () => dismissed.has(islandId) || introSeen(islandId),
    () => true,
  );
  return !seen && !returning && ISLAND_INTROS[islandId] !== undefined;
}

export interface IslandIntroState {
  readonly lines: readonly string[];
  /** Start or Skip: marks the island's intro seen and closes it. */
  readonly done: () => void;
}

/** The intro for this island, shown once per player; null for an island without intro words, once seen, and on the server. */
export function useIslandIntro(islandId: string, returning: boolean): IslandIntroState | null {
  const open = useIslandIntroOpen(islandId, returning);
  // Read only once the intro is up, which is in the browser: a finished Basics tutorial shortens Home Farm's hello.
  const lines = open ? introLinesFor(islandId) : undefined;
  const done = useCallback((): void => {
    markIntroSeen(islandId);
    dismissed.add(islandId);
    for (const listener of listeners) listener();
  }, [islandId]);
  return lines !== undefined ? { lines, done } : null;
}

/** Forgets this visit's dismissals (tests). */
export function resetIslandIntros(): void {
  dismissed.clear();
}
