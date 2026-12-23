/**
 * Runs pressed again on unchanged code (owner order 2026-12-23): the clearest sign of being stuck. Each press counts as 1 of the 2 wrong
 * runs of the stuck rule (lib/ui/stuck.ts) and nowhere else: in memory only, no request, no XP, no notRightRuns, nothing in the save.
 */
import { useSyncExternalStore } from "react";

const counts = new Map<string, number>();
const listeners = new Set<() => void>();

export function bumpSameRun(taskId: string): void {
  counts.set(taskId, (counts.get(taskId) ?? 0) + 1);
  for (const listener of listeners) listener();
}

export function sameRunsOf(taskId: string): number {
  return counts.get(taskId) ?? 0;
}

export function resetSameRuns(): void {
  counts.clear();
  for (const listener of listeners) listener();
}

export function useSameRuns(taskId: string): number {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    () => sameRunsOf(taskId),
    () => 0,
  );
}
