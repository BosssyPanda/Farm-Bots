"use client";
/**
 * The World Map's signs and steering, over the shared 3D stage (the owner's pick of 22 Dec 2026, "Fly island to island"):
 * 1 living island fills the screen, and everything here is DOM above it. `lib/stores/mapView.ts` is the only contact
 * with the 3D map: this screen calls open, goTo, step, enter and pickFlight and reads at, to, way and phase; the 3D map
 * calls arrived and visit.
 *
 * The layer lets the pointer through everywhere except on a sign (drag belongs to the 3D canvas). It keeps to the bottom
 * 190 px and the two window edges so the island stays free.
 */
import { AnimatePresence } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, type ReactElement } from "react";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { useMapView } from "@/lib/stores/mapView";
import { kitFontVariable } from "@/lib/ui/kitFont";
import { useMotionPolicy } from "@/lib/ui/motionPolicy";
import { cx } from "@/lib/ui/cx";
import { WorldView } from "../WorldView";
import { ArrowPlank } from "./ArrowPlank";
import { DailySunSign } from "./DailySunSign";
import { islandLinkName } from "./copy";
import { IslandRow } from "./IslandRow";
import { Signpost } from "./Signpost";
import { IslandSign, usePlayIsland } from "./IslandSign";
import { isClosed, type MapIsland } from "./mapTypes";
import styles from "./signs.module.css";
import { useMapSteering } from "./useMapSteering";

export type { MapIsland } from "./mapTypes";

export interface WorldMapScreenProps {
  /** In unlock order. */
  readonly islands: readonly MapIsland[];
  /** The save's suggested island (WorldMapFromSave), null while it is not read; only a playable one shows "Next". */
  readonly suggested: IslandId | null;
  /** The save is read (or would not load): until then the map does not open, so the first visit lands on the suggested island. */
  readonly ready?: boolean;
}

function startIsland(islands: readonly MapIsland[], suggested: IslandId | null): IslandId {
  const first = islands[0];
  if (first === undefined) throw new RangeError("the map needs at least 1 island");
  const open = islands.find((island) => !isClosed(island));
  return islands.find((island) => island.id === suggested)?.id ?? open?.id ?? first.id;
}

export function WorldMapScreen({ islands, suggested, ready = true }: WorldMapScreenProps): ReactElement {
  const { at, to, wish, way, phase, goTo } = useMapView();
  const reduced = useMotionPolicy() === "reduce";

  const orderKey = islands.map((island) => island.id).join(",");
  const start = startIsland(islands, suggested);
  const opened = useRef(false);
  useEffect(() => {
    if (!ready || opened.current) return;
    opened.current = true;
    useMapView.getState().open(
      islands.map((island) => island.id),
      start,
    );
    // The map opens once per visit; a later save change must not pull the player back (the island on show stays).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, orderKey]);

  // The 3D map stands the closed islands in mist: it is told which ones the signs call closed.
  const closedKey = islands.filter(isClosed).map((island) => island.id).join(",");
  useEffect(() => {
    useMapView.getState().setClosed(closedKey === "" ? [] : (closedKey.split(",") as IslandId[]));
  }, [closedKey]);

  const byId = useMemo(() => new Map(islands.map((island, index) => [island.id, { island, index }])), [islands]);
  const target = wish ?? to ?? at;
  const targetIndex = target === null ? -1 : (byId.get(target)?.index ?? -1);
  const back = targetIndex > 0 ? islands[targetIndex - 1] : undefined;
  const next = targetIndex >= 0 ? islands[targetIndex + 1] : undefined;
  const shown = at !== null && phase !== "opening" && phase !== "flying" ? byId.get(at) : undefined;
  const playIsland = usePlayIsland();
  // Enter plays the island on show, when nothing with the focus presses itself (useMapSteering).
  useMapSteering(() => {
    if (shown && phase === "here" && !isClosed(shown.island)) playIsland(shown.island.id);
  });
  const suggestedOpen = islands.find((island) => island.id === suggested && !isClosed(island))?.id ?? null;

  // Focus never gets lost when signs change: when the focused sign or arrow leaves, the number of the island on show takes it.
  const buttons = useRef(new Map<IslandId, HTMLButtonElement>());
  const layer = useRef<HTMLDivElement>(null);
  const lastFocus = useRef<Element | null>(null);
  useEffect(() => {
    const node = layer.current;
    if (!node) return undefined;
    const remember = (event: FocusEvent): void => {
      lastFocus.current = event.target instanceof Element ? event.target : null;
    };
    node.addEventListener("focusin", remember);
    return () => node.removeEventListener("focusin", remember);
  }, []);
  useLayoutEffect(() => {
    const lost = lastFocus.current;
    if (lost === null || document.contains(lost) || (document.activeElement !== document.body && document.activeElement !== null)) return;
    lastFocus.current = null;
    if (target !== null) buttons.current.get(target)?.focus({ preventScroll: true });
  });
  // A flight starts while focus is inside the leaving sign (its Play plank): hand the focus over before the sign unmounts.
  useLayoutEffect(() => {
    if (phase !== "flying" || target === null) return;
    const active = document.activeElement;
    if (active instanceof Element && active.closest("[data-island-sign]")) buttons.current.get(target)?.focus({ preventScroll: true });
  }, [phase, target]);

  const setButton = useCallback((id: IslandId, node: HTMLButtonElement | null) => {
    if (node) buttons.current.set(id, node);
    else buttons.current.delete(id);
  }, []);

  const announce = shown
    ? islandLinkName({ ...shown.island, suggested: shown.island.id === suggestedOpen, comingSoon: shown.island.availability === "coming-soon" })
    : "";

  return (
    <WorldView>
      <div ref={layer} className={cx(kitFontVariable, styles.layer)} data-map-layer data-phase={phase}>
        <DailySunSign />
        {back && (
          <ArrowPlank
            way={-1}
            name={back.name}
            label={islandLinkName({ ...back, suggested: back.id === suggestedOpen, comingSoon: back.availability === "coming-soon" })}
            onPress={() => goTo(back.id)}
          />
        )}
        <div className={styles.bottom}>
          <div className={styles.signArea}>
            <AnimatePresence mode="wait" custom={way} initial>
              {shown && <IslandSign key={shown.island.id} island={shown.island} index={shown.index} suggested={shown.island.id === suggestedOpen} way={way} reduced={reduced} />}
            </AnimatePresence>
          </div>
          <IslandRow islands={islands} current={target} suggested={suggestedOpen} onGo={goTo} buttonRef={setButton} />
        </div>
        <Signpost />
        {next && (
          <ArrowPlank
            way={1}
            name={next.name}
            label={islandLinkName({ ...next, suggested: next.id === suggestedOpen, comingSoon: next.availability === "coming-soon" })}
            onPress={() => goTo(next.id)}
          />
        )}
        <p role="status" aria-live="polite" className="sr-only">
          {announce}
        </p>
      </div>
    </WorldView>
  );
}
