"use client";
/**
 * When the results card opens on a pass (the approved sample, look-6362a5d/main.js run:win): the celebration
 * plays first ([world]'s pull-back to the win framing and the fireworks), and the card slides in
 * RESULTS_DELAY_MS after the session enters "result", once the first fireworks have burst. Under reduced
 * motion the camera cuts to the win pose and there are no fireworks, so the card opens at once.
 *
 * The delay keys on the passed run (one object for the whole result). A new run and Close both end the
 * result, so the key changes and the timer is cleared; unmount (leaving the page) clears it too, so no timer
 * outlives the page. A card once open stays open for its run, even if the motion setting changes under it.
 */
import { useEffect, useState } from "react";

/** look-6362a5d/main.js: `ctx.timeline.at(2.8, () => ui.showResults(...))` after run:win. */
export const RESULTS_DELAY_MS = 2800;

/** True when the results card for `passedRun` is open; false while there is none or its delay runs. */
export function useResultsDelay(passedRun: object | null, reduced: boolean): boolean {
  const [opened, setOpened] = useState<object | null>(null);
  // Reduced motion opens at once; remembering it keeps the card open if the setting changes back to full.
  if (passedRun !== null && reduced && opened !== passedRun) setOpened(passedRun);
  useEffect(() => {
    if (passedRun === null || reduced || opened === passedRun) return undefined;
    const timer = window.setTimeout(() => setOpened(passedRun), RESULTS_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [passedRun, reduced, opened]);
  return passedRun !== null && (reduced || opened === passedRun);
}
