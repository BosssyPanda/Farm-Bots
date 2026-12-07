"use client";

import { useEffect } from "react";

/**
 * Calls `onFrame(elapsedMs)` once per animation frame while `active`. The first frame only records the
 * time, so the first call reports a real gap. Stops on its own when `active` turns false or on unmount.
 */
export function useAnimationFrameLoop(active: boolean, onFrame: (elapsedMs: number) => void): void {
  useEffect(() => {
    if (!active) return undefined;
    let previous: number | null = null;
    let handle = 0;
    const tick = (now: number): void => {
      if (previous !== null) onFrame(now - previous);
      previous = now;
      handle = requestAnimationFrame(tick);
    };
    handle = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(handle);
  }, [active, onFrame]);
}
