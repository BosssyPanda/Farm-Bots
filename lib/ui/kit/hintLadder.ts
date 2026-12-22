/**
 * How many of a challenge's hints are open on its hint note (founder, 2026-12-22): 1 when the note first opens, one more each
 * time Next hint is pressed, up to the challenge's total. The count is kept per challenge for as long as the page is open, so
 * the note keeps its hints through Next challenge, the Lesson button and back; a reload starts over. Nothing is saved.
 */
import { useCallback, useSyncExternalStore } from "react";

const opened = new Map<string, number>();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

/** The hints open for this challenge: 1 until Next hint is pressed. */
export function hintsOpened(challengeId: string): number {
  return opened.get(challengeId) ?? 1;
}

/** Opens the next hint of the challenge; never past `total`. */
export function openNextHint(challengeId: string, total: number): void {
  const now = hintsOpened(challengeId);
  if (now >= total) return;
  opened.set(challengeId, now + 1);
  emit();
}

/** Closes every ladder (a reload does this by itself; tests call it). */
export function resetHintLadders(): void {
  opened.clear();
  emit();
}

export interface HintLadder {
  readonly open: number;
  readonly next: () => void;
}

export function useHintLadder(challengeId: string, total: number): HintLadder {
  const open = useSyncExternalStore(subscribe, () => hintsOpened(challengeId), () => 1);
  const next = useCallback((): void => openNextHint(challengeId, total), [challengeId, total]);
  return { open: Math.min(open, Math.max(total, 1)), next };
}
