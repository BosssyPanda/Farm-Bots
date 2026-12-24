"use client";

import { usePathname } from "next/navigation";
import { Component, useEffect, useState, useSyncExternalStore, type ReactElement, type ReactNode } from "react";
import { probeWebGL2, useWebGL } from "@/components/world/fallback/webgl";
import { LazyStageCanvas } from "./LazyStageCanvas";
import { IslandLoading } from "./IslandLoading";
import { beginLoading, endBoot, endLoading, markStep, measureMode } from "./loadingHub";
import { useTitleHold } from "@/lib/stores/titleHold";
import type { OpenIslands } from "@/lib/ui/availability";
import { useMapView } from "@/lib/stores/mapView";
import { usePlainStage } from "@/lib/stores/plainStage";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { playableIn, stageViewFor } from "./stageView";

/**
 * The persistent world stage (brief-world-w4 step 0; founder ruling: the world fills the screen). AppShell
 * mounts it once; it draws the World Map on /map and an island on /island/<id> on one full-window canvas
 * that stays mounted between them. Any other route draws nothing and never loads three.js. The WebGL probe
 * starts while the canvas code downloads.
 *
 * Beside the paper of the plain pages (/settings, a closed island) the same stage draws the running island, but only where
 * it can: from 1024 px, with motion not turned down, once the page is usable (idle), and if the 3D world fails the page keeps
 * its still picture. Anywhere else the still stays and no 3D code loads.
 */
export interface WorldStageProps {
  /** The islands with a game screen that this deployment lets players enter, decided on the server (lib/ui/openIslands.ts). */
  readonly openIslands: OpenIslands;
}

const WIDE_QUERY = "(min-width: 1024px)";

function subscribeWide(notify: () => void): () => void {
  const list = window.matchMedia(WIDE_QUERY);
  list.addEventListener("change", notify);
  return () => list.removeEventListener("change", notify);
}

/** True from 1024 px (false on the server and where there is no matchMedia). */
function useWideWindow(): boolean {
  return useSyncExternalStore(
    subscribeWide,
    () => typeof window.matchMedia === "function" && window.matchMedia(WIDE_QUERY).matches,
    () => false,
  );
}

/** The 3D code is fetched when the browser is idle (at the latest after 1.5 s), so the page can be used first. */
function whenIdle(run: () => void): () => void {
  if (typeof window.requestIdleCallback === "function") {
    const cancel = window.cancelIdleCallback;
    const id = window.requestIdleCallback(run, { timeout: 1500 });
    return () => cancel.call(window, id);
  }
  const id = window.setTimeout(run, 200);
  return () => window.clearTimeout(id);
}

interface BoundaryProps {
  /** A plain page's world fails quietly (its still stays); the map and the islands raise it as before. */
  readonly quiet: boolean;
  readonly children: ReactNode;
}

class StageBoundary extends Component<BoundaryProps, { readonly error: unknown; readonly failed: boolean }> {
  state = { error: null as unknown, failed: false };
  static getDerivedStateFromError(error: unknown): { readonly error: unknown; readonly failed: boolean } {
    return { error, failed: true };
  }
  componentDidCatch(error: unknown): void {
    usePlainStage.getState().setReady(false);
    // Quiet for the player (the still stays), but never unseen: the console and the error reporting get it.
    if (this.props.quiet) queueMicrotask(() => reportError(error));
  }
  render(): ReactNode {
    if (!this.state.failed) return this.props.children;
    if (this.props.quiet) return null;
    throw this.state.error;
  }
}

export function WorldStage({ openIslands }: WorldStageProps): ReactElement | null {
  const pathname = usePathname();
  const settingsIsland = usePlainStage((state) => state.island);
  const mapAt = useMapView((state) => state.at);
  const closed = usePlainStage((state) => state.closed);
  const playable = playableIn(openIslands);
  const view = stageViewFor(pathname, (id) => id !== closed && playable(id), settingsIsland ?? mapAt ?? "home-farm");
  const plain = view.kind === "island" && view.plain !== undefined;
  const wide = useWideWindow();
  const reduced = useMotionPolicy() === "reduce";
  const shown = view.kind !== "none" && (!plain || (wide && !reduced));
  const [armed, setArmed] = useState(false);
  // A stage that ran on the map or an island is armed for good: a plain page opening later keeps the canvas without waiting.
  if (shown && !plain && !armed) setArmed(true);
  useEffect(() => (shown && plain ? whenIdle(() => setArmed(true)) : undefined), [shown, plain]);
  useEffect(() => {
    if (shown && (armed || !plain)) void probeWebGL2();
  }, [shown, armed, plain]);
  // The island's loading page (loadingPlan.ts): an island page that opens with nothing drawn yet (a direct open or a reload). Not on the
  // map, not on the flight from the map (its stage is already drawn), not after the title's Play (the title's picture holds then), not beside
  // the paper of a plain page, not below 1024 px (phones get their own page), and not without 3D (the 2D field is the page then).
  const webgl = useWebGL(false);
  const loadingId = shown && wide && !plain && view.kind === "island" && webgl !== false && measureMode() !== "off" ? view.id : null;
  const drawn = usePlainStage((state) => state.ready);
  // A 3D fault takes the stage away (the game's own error page shows): the page's first moment must not stay over it.
  useEffect(() => () => endBoot(), []);
  useEffect(() => {
    // Where no loading page is coming (no 3D, a closed island, measuring without it) the page's own first moment (IslandBoot) goes at once.
    if (loadingId === null && wide) endBoot();
    if (loadingId === null) {
      endLoading();
      return undefined;
    }
    if (!usePlainStage.getState().ready && useTitleHold.getState().image === null) beginLoading(reduced);
    return () => endLoading();
  }, [loadingId, reduced, wide]);
  useEffect(() => {
    if (loadingId !== null && drawn) markStep("drawn");
  }, [loadingId, drawn]);
  if (view.kind === "none" || !shown || (plain && !armed)) return null;
  return (
    <StageBoundary quiet={plain}>
      <LazyStageCanvas view={view} />
      {loadingId !== null ? <IslandLoading islandId={loadingId} /> : null}
    </StageBoundary>
  );
}
