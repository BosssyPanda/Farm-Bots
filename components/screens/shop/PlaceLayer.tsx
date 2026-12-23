"use client";
/**
 * Placing in the world (owner pick "Catalogue", 2026-12-23): the clipboard folds away, the view goes to Home Farm, the free places glow
 * as wooden pegs on the ground, and a click (or Tab and Enter) puts the thing down with a small hop of dust. A click on something that
 * stands shows 2 small signs, Turn and Take away. Done brings the clipboard back. The world draws the pegs and says where each place is
 * on the screen (shared/pegs.mjs); this layer lays real buttons over those spots, so the mouse and the keyboard work the same, and a
 * list for screen readers repeats them.
 */
import { useEffect, useMemo, useState, type ReactElement } from "react";
import { announcePut, setGhost, setPegSink, setPegs, type PegScreen, type PegSite } from "@/components/world/blocky/shared/pegs.mjs";
import { decorationById } from "@/content/economy/shop";
import { freeSlotsFor, putOnFarm, takeAway, turnPlaced, unplacedCopies } from "@/lib/game/shop";
import { requestCamera } from "@/lib/stores/cockpit";
import type { Result, Save } from "@/lib/save/types";
import { SHOP_COPY } from "./copy";
import styles from "./shop.module.css";

interface Site {
  readonly slot: number;
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly d: number;
  readonly h: number;
}

export interface PlaceLayerProps {
  readonly save: Save;
  readonly itemId: string;
  readonly apply: (rule: (current: Save, now: number) => Result<Save>) => boolean;
  readonly onDone: () => void;
  readonly onPut: (message: string) => void;
}

export function PlaceLayer({ save, itemId, apply, onDone, onPut }: PlaceLayerProps): ReactElement {
  const [sites, setSites] = useState<readonly Site[]>([]);
  const [screens, setScreens] = useState<readonly PegScreen[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const name = decorationById(itemId)?.name ?? itemId;

  useEffect(() => {
    let live = true;
    void import("@/components/world/blocky/decor/index.mjs").then((decor) => {
      if (live) setSites(decor.PLACES as readonly Site[]);
    });
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    // Nearer, looking down, the island about 85% of the window wide; Done sends the camera back to the hero view.
    requestCamera("place");
    setPegSink((list) => setScreens([...list]));
    return () => {
      setPegSink(null);
      setPegs([]);
      setGhost(null);
      requestCamera("reset");
    };
  }, []);

  // Only the places this thing fits on (a quarter turn allowed) are offered.
  const free = useMemo(() => freeSlotsFor(save, itemId, sites), [save, itemId, sites]);
  const standing = save.cosmetics.placed;
  const shown = useMemo<PegSite[]>(() => {
    const out: PegSite[] = [];
    for (const site of sites) {
      if (free.includes(site.slot)) out.push({ ...site, kind: "free" });
      else if (standing.some((piece) => piece.slot === site.slot)) out.push({ ...site, kind: "standing" });
    }
    return out;
  }, [sites, free, standing]);
  useEffect(() => {
    setPegs(shown);
  }, [shown]);

  const left = unplacedCopies(save, itemId);
  const spotOf = (slot: number): { readonly x: number; readonly y: number } => {
    const site = sites.find((entry) => entry.slot === slot);
    return site === undefined ? { x: slot * 4 - 10, y: 0 } : { x: site.x, y: site.y };
  };
  const putDown = (slot: number): void => {
    if (left <= 0) return;
    announcePut(slot);
    setGhost(null);
    if (apply((current, at) => putOnFarm(current, itemId, slot, at, spotOf(slot)))) onPut(SHOP_COPY.placedAt(name, slot));
  };
  const standingName = (slot: number): string => {
    const piece = standing.find((entry) => entry.slot === slot);
    return piece === undefined ? "" : (decorationById(piece.item)?.name ?? piece.item);
  };
  const chosenSpot = chosen === null ? undefined : screens.find((entry) => entry.slot === chosen && entry.kind === "standing");

  return (
    <div className={styles.placeLayer} data-kit-part="placeLayer">
      <p className={styles.placeNote} role="status" aria-live="polite">
        {left > 0 ? SHOP_COPY.placingNow(name) : SHOP_COPY.bought(name)}
      </p>
      {screens.map((spot) =>
        spot.kind === "free" ? (
          <button
            key={`f${spot.slot}`}
            type="button"
            className={styles.pegHit}
            style={{ left: spot.x, top: spot.y }}
            aria-label={SHOP_COPY.freePlace(spot.slot)}
            disabled={left <= 0}
            onClick={() => putDown(spot.slot)}
            onPointerEnter={() => setGhost({ slot: spot.slot, item: itemId })}
            onPointerLeave={() => setGhost(null)}
            onFocus={() => setGhost({ slot: spot.slot, item: itemId })}
            onBlur={() => setGhost(null)}
          >
            <span className={styles.pegRing} aria-hidden="true" />
          </button>
        ) : (
          <button key={`s${spot.slot}`} type="button" className={styles.pegHit} data-standing="true" style={{ left: spot.x, top: spot.y }} aria-label={SHOP_COPY.standingLabel(standingName(spot.slot), spot.slot)} onClick={() => setChosen(spot.slot)}>
            <span className={styles.pegRing} aria-hidden="true" />
          </button>
        ),
      )}
      {chosenSpot !== undefined && (
        <div className={styles.signs} style={{ left: chosenSpot.x, top: chosenSpot.y }}>
          <button type="button" className={styles.sign} onClick={() => apply((current, at) => turnPlaced(current, chosenSpot.slot, at))}>
            {SHOP_COPY.turn}
          </button>
          <button
            type="button"
            className={styles.sign}
            onClick={() => {
              apply((current, at) => takeAway(current, chosenSpot.slot, at));
              setChosen(null);
            }}
          >
            {SHOP_COPY.takeAway}
          </button>
        </div>
      )}
      {/* The same places as a list, for a screen reader and for a keyboard when the world draws nothing. */}
      <ul className={styles.srList} aria-label={SHOP_COPY.placePanelTitle(name)}>
        {free.map((slot) => (
          <li key={slot}>
            <button type="button" disabled={left <= 0} onClick={() => putDown(slot)}>
              {SHOP_COPY.freePlace(slot)}
            </button>
          </li>
        ))}
        {standing.map((piece) => (
          <li key={`p${piece.slot}`}>
            <span>{SHOP_COPY.placedAt(decorationById(piece.item)?.name ?? piece.item, piece.slot)}</span>
            <button type="button" onClick={() => apply((current, at) => turnPlaced(current, piece.slot, at))}>
              {SHOP_COPY.turn}
            </button>
            <button type="button" onClick={() => apply((current, at) => takeAway(current, piece.slot, at))}>
              {SHOP_COPY.takeAway}
            </button>
          </li>
        ))}
      </ul>
      <button type="button" className={styles.doneBtn} onClick={onDone}>
        {SHOP_COPY.done}
      </button>
    </div>
  );
}
