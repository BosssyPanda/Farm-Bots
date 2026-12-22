"use client";
/**
 * The map's steering (the owner's pick "Drag and scroll"; drag belongs to the 3D canvas).
 * Wheel: 1 notch or 1 trackpad swipe, up-down or sideways, is exactly 1 flight. The trackpad's run-out keeps firing wheel
 * events for about a second, so after a flight is asked the wheel is deaf until the flight has ended AND the wheel
 * was quiet for WHEEL_QUIET_MS (every wheel event, heard or not, restarts that quiet time).
 * Keys: Right and Down go to the next island, Left and Up back, 1 to 9 go straight to that island (unless Settings turned the single-key shortcuts off), Enter plays the island on show
 * (onPlay); never while a text field has the focus. No key works twice: a held key (repeat) is ignored, and Enter is left to
 * whatever has the focus when that is a button, link or field (it presses itself), so the Play link and the Enter key never both fire.
 */
import { useEffect, useRef } from "react";
import { useMapView, type MapWay } from "@/lib/stores/mapView";
import { getSettings } from "@/lib/stores/settings";

export const WHEEL_QUIET_MS = 150;
/** Deltas below this are noise (a resting finger), not a swipe. */
const WHEEL_MIN_DELTA = 4;

const TEXT_FIELD = "input, textarea, select, [contenteditable]:not([contenteditable='false'])";
const WHEEL_SKIP = `${TEXT_FIELD}, [role='dialog']`;

const isIn = (target: EventTarget | null, selector: string): boolean => target instanceof Element && target.closest(selector) !== null;

/** The wheel's way: the stronger axis decides; positive (down or right) is further along. */
export function wheelWay(deltaX: number, deltaY: number): MapWay | null {
  const delta = Math.abs(deltaY) >= Math.abs(deltaX) ? deltaY : deltaX;
  if (Math.abs(delta) < WHEEL_MIN_DELTA) return null;
  return delta > 0 ? 1 : -1;
}

const KEY_WAY: Readonly<Record<string, MapWay>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

const NATIVE_ENTER = "a, button, input, select, textarea, summary, [role='button'], [role='link'], [role='tab'], [role='menuitem'], [contenteditable]:not([contenteditable='false'])";

/** The island of a digit key "1" to "9" among `order`, or null. */
export function digitIsland<T>(key: string, order: ReadonlyArray<T>): T | null {
  if (!/^[1-9]$/.test(key)) return null;
  return order[Number(key) - 1] ?? null;
}

export function useMapSteering(onPlay: () => void): void {
  const play = useRef(onPlay);
  useEffect(() => {
    play.current = onPlay;
  });
  useEffect(() => {
    let deaf = false;
    let lastWheel = Number.NEGATIVE_INFINITY;
    const onWheel = (event: WheelEvent): void => {
      const now = event.timeStamp;
      const quiet = now - lastWheel;
      lastWheel = now;
      if (isIn(event.target, WHEEL_SKIP)) return;
      // A pinch on a trackpad arrives as a wheel event with ctrlKey set (and cmd-scroll zooms): that is zoom, not a flight.
      if (event.ctrlKey || event.metaKey) return;
      const { phase, step } = useMapView.getState();
      if (deaf) {
        if (phase === "here" && quiet >= WHEEL_QUIET_MS) deaf = false;
        else return;
      }
      if (phase === "entering") return;
      const way = wheelWay(event.deltaX, event.deltaY);
      if (way === null) return;
      deaf = true;
      step(way);
    };
    const onKey = (event: KeyboardEvent): void => {
      if (event.repeat || event.defaultPrevented) return;
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      if (isIn(event.target, TEXT_FIELD)) return;
      const { phase, step, goTo, order } = useMapView.getState();
      if (phase === "entering") return;
      if (event.key === "Enter") {
        if (isIn(event.target, NATIVE_ENTER)) return;
        event.preventDefault();
        play.current();
        return;
      }
      const island = getSettings().singleKeys ? digitIsland(event.key, order) : null;
      if (island !== null) {
        event.preventDefault();
        goTo(island);
        return;
      }
      const way = KEY_WAY[event.key];
      if (way === undefined) return;
      event.preventDefault();
      step(way);
    };
    window.addEventListener("wheel", onWheel, { passive: true });
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("keydown", onKey);
    };
  }, []);
}
