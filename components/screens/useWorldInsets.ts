"use client";
/**
 * Measures how much of the world the docked chrome and panels cover at each window edge and
 * writes it to the cockpit store (selectWorldInsets), where [world]'s stage reads it to frame
 * the scene in the part the player can see (brief-ui-w3b step 4). Floating panels cover
 * nothing by contract: all zeros. A ResizeObserver re-measures on every size change (window
 * resize, text size, the 1024 px switch); the arrangement and the slots re-run the effect.
 * Leaving the screen resets the insets to zero.
 */
import { useLayoutEffect, type RefObject } from "react";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import { NO_WORLD_INSETS, setWorldInsets, type WorldInsets } from "@/lib/stores/cockpit";

export interface InsetTargets {
  /** The fixed top bar; the chrome is docked in both arrangements, but counts only when docked. */
  readonly header: RefObject<HTMLElement | null>;
  readonly left: RefObject<HTMLElement | null>;
  readonly right: RefObject<HTMLElement | null>;
}

const heightOf = (element: HTMLElement | null): number => (element ? element.getBoundingClientRect().height : 0);
const widthOf = (element: HTMLElement | null): number => (element ? element.getBoundingClientRect().width : 0);

/** Border-box px; a display: none element (below 1024 px) measures 0. */
export function measureWorldInsets(arrangement: ShellArrangement, targets: InsetTargets): WorldInsets {
  if (arrangement === "floating") return NO_WORLD_INSETS;
  return {
    top: heightOf(targets.header.current),
    right: widthOf(targets.right.current),
    bottom: 0,
    left: widthOf(targets.left.current),
  };
}

/** `layout` names which of the targets exist, e.g. "header,left", so a slot appearing re-observes. */
export function useWorldInsets(arrangement: ShellArrangement, targets: InsetTargets, layout: string): void {
  useLayoutEffect(() => {
    const update = (): void => setWorldInsets(measureWorldInsets(arrangement, targets));
    update();
    const observer = new ResizeObserver(update);
    for (const ref of [targets.header, targets.left, targets.right]) {
      if (ref.current) observer.observe(ref.current);
    }
    return () => {
      observer.disconnect();
      setWorldInsets(NO_WORLD_INSETS);
    };
  }, [arrangement, targets, layout]);
}
