"use client";
/**
 * Measures how much of the world the docked chrome and panels cover at each window edge and
 * writes it to the cockpit store (selectWorldInsets), where [world]'s stage reads it to frame
 * the scene in the part the player can see (brief-ui-w3b step 4). Floating panels cover
 * nothing by contract: all zeros. A ResizeObserver re-measures on every size change (window
 * resize, text size, the 1024 px switch); the arrangement and the slots re-run the effect.
 * Leaving the screen resets the insets to zero.
 *
 * A screen that draws its own HUD over the world (the kit island screen, AppShell worldInsets="screen")
 * publishes what it covers itself with usePublishWorldInsets; the shell then measures nothing.
 */
import { useLayoutEffect, type RefObject } from "react";
import type { ShellArrangement } from "@/lib/design/theme.mjs";
import type { PlotSize } from "@/lib/sim/types";
import type { WrongTile } from "@/lib/runner/contract";
import { NO_WORLD_INSETS, requestCamera, setAskedTiles, setFieldPlot, setFieldView, setWorldInsets, setWrongTiles, type AskedTile, type WorldInsets } from "@/lib/stores/cockpit";

/** Who reports the world insets: the shell, from its docked chrome and panels, or the screen, from its own HUD. */
export type WorldInsetSource = "panels" | "screen";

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

/**
 * `layout` names which of the targets exist, e.g. "header,left", so a slot appearing re-observes.
 * Under source "screen" the shell measures and writes nothing: the screen publishes its own.
 */
export function useWorldInsets(arrangement: ShellArrangement, targets: InsetTargets, layout: string, source: WorldInsetSource = "panels"): void {
  useLayoutEffect(() => {
    if (source === "screen") return undefined;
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
  }, [arrangement, targets, layout, source]);
}

/** A screen's own insets: written while mounted (null writes zeros), reset to zero when it goes. */
export function usePublishWorldInsets(insets: WorldInsets | null): void {
  const top = insets?.top ?? 0;
  const right = insets?.right ?? 0;
  const bottom = insets?.bottom ?? 0;
  const left = insets?.left ?? 0;
  useLayoutEffect(() => {
    setWorldInsets({ top, right, bottom, left });
  }, [top, right, bottom, left]);
  useLayoutEffect(() => () => setWorldInsets(NO_WORLD_INSETS), []);
}

/**
 * A lesson step or a challenge is open (design.md change 1): the island camera takes the field close-up and holds
 * it, no drift, while the screen is mounted; `plot` is the tiles the open step uses, when it has its own. `key` names what is open (a step id, a challenge id); each new key asks
 * the camera for the field again, so after Reset view the next step returns to it. Leaving the screen lets go.
 */
export function usePublishFieldView(key: string, plot: PlotSize | null = null): void {
  const width = plot?.width ?? 0;
  const height = plot?.height ?? 0;
  useLayoutEffect(() => {
    setFieldView(true);
    return () => setFieldView(false);
  }, []);
  // The step's own field (a Predict, Fill or Watch step has one; a server-run step or a challenge shows the island's): the stage tills it at once.
  useLayoutEffect(() => {
    setFieldPlot(width > 0 && height > 0 ? { width, height } : null);
    return () => setFieldPlot(null);
  }, [width, height]);
  useLayoutEffect(() => {
    requestCamera("field");
  }, [key]);
}

/**
 * The tiles a failed run got wrong, as plain data for the world (design.md change 6): the screen passes them once the run
 * has ended (null while a run is out, after a pass, or when the engine named none), and they go when the screen does.
 */
export function usePublishWrongTiles(tiles: ReadonlyArray<WrongTile> | null): void {
  useLayoutEffect(() => {
    setWrongTiles(tiles);
  }, [tiles]);
  useLayoutEffect(() => () => setWrongTiles(null), []);
}

/** The tiles the open lesson question names (lib/ui/askedTiles.ts), or null for none or once the step is solved: they get the orange frame with their pair. They go when the screen does. */
export function usePublishAskedTiles(tiles: ReadonlyArray<AskedTile> | null): void {
  useLayoutEffect(() => {
    setAskedTiles(tiles);
  }, [tiles]);
  useLayoutEffect(() => () => setAskedTiles(null), []);
}
