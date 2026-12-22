"use client";

/**
 * The island intro (founder answer line 176): the first time a player opens an island with intro words, Bossy greets
 * them in a speech sign over the live world, one line per screen: Next on each, Start on the last, a small Skip on
 * every screen (Escape skips too). Start or Skip marks the island's intro seen; the lesson step under it carries on.
 */
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactElement } from "react";
import { INTRO_COPY, ISLAND_INTROS, introLinesFor, introSeen, markIntroSeen } from "@/lib/ui/islandIntro";
import styles from "./islandIntro.module.css";

/** Islands dismissed this visit, so the intro closes even where storage is blocked. */
const dismissed = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export interface IslandIntroProps {
  readonly islandId: string;
  /** True while the save is not read yet, or when it already has progress on the island: no intro then. */
  readonly returning?: boolean;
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

/** The intro for this island, shown once per player; nothing for an island without intro words, nothing on the server. */
export function IslandIntro({ islandId, returning = false }: IslandIntroProps): ReactElement | null {
  const open = useIslandIntroOpen(islandId, returning);
  // Read only once the intro is up, which is in the browser: a finished Basics tutorial shortens Home Farm's hello.
  const lines = open ? introLinesFor(islandId) : undefined;
  const done = useCallback((): void => {
    markIntroSeen(islandId);
    dismissed.add(islandId);
    for (const listener of listeners) listener();
  }, [islandId]);
  if (!open || lines === undefined) return null;
  return <IntroSign lines={lines} onDone={done} />;
}

/** Forgets this visit's dismissals (tests). */
export function resetIslandIntros(): void {
  dismissed.clear();
}

function IntroSign({ lines, onDone }: { readonly lines: readonly string[]; readonly onDone: () => void }): ReactElement {
  const [index, setIndex] = useState(0);
  const primary = useRef<HTMLButtonElement>(null);
  const last = index === lines.length - 1;

  useEffect(() => {
    primary.current?.focus();
  }, [index]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") onDone();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onDone]);

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" aria-label={INTRO_COPY.speaker}>
      <div className={styles.sign}>
        <p className={styles.speaker}>{INTRO_COPY.speaker}</p>
        <div className={styles.paper}>
          <p className={styles.text} aria-live="polite">
            {lines[index]}
          </p>
        </div>
        <div className={styles.dots} aria-hidden="true">
          {lines.map((line, n) => (
            <span key={line} className={styles.dot} data-on={n === index} />
          ))}
        </div>
        <div className={styles.actions}>
          <button type="button" className={styles.skip} onClick={onDone}>
            {INTRO_COPY.skip}
          </button>
          <button ref={primary} type="button" className={styles.next} onClick={() => (last ? onDone() : setIndex(index + 1))}>
            {last ? INTRO_COPY.start : INTRO_COPY.next}
          </button>
        </div>
      </div>
    </div>
  );
}
