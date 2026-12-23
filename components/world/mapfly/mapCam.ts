/**
 * The world map's camera while the player looks at an island (the owner's pick of 22 Dec 2026: "your island, close up",
 * "drag and scroll"): the island fills the window, a slow drone shot goes round its landmark (2.5 degrees a second, rising
 * and sinking a little), a drag turns it all the way round and up or down between -8 and 50 degrees and runs out softly, the
 * drone shot comes back 6 seconds after the last touch, and the wheel does nothing here (the signs use it to go to the next
 * island). The close pose is the island's own hero view, brought in until its land fills 92 % of the window's width.
 */
import type { RigPose } from "@/components/world/blocky/shared/camera.mjs";
import { DEG, clamp, smooth, type Orbit } from "./camPose";

export const MAP_ELEVATION = Object.freeze({ min: -8 * DEG, max: 50 * DEG });
/** The drone shot, and how long it waits after a touch (the brief). */
export const DRONE = Object.freeze({ azimuthPerSecond: 2.5 * DEG, rise: 1.4, risePeriod: 13, tilt: 1.4 * DEG, tiltPeriod: 17, returnAfter: 6, returnOver: 1.5 });
const DRAG = Object.freeze({ azimuthPerPx: 0.3 * DEG, elevationPerPx: 0.22 * DEG, thresholdPx: 3, runOutPerSecond: 2.4, smoothing: 18 });
const LAND_FILL = 0.92;
const MIN_SPAN = 46;
const TAN_HALF_FOV = Math.tan(15 * DEG);
/** The land's depth (rock and tower) the close view must also fit above the signs, as a share of the span. */
const HEIGHT_PER_SPAN = 0.74;
/** What the signs at the bottom cover, in px (the brief: about 190). */
export const SIGN_AREA_PX = 190;
/** The top band of the window that stays sky for the daily goal's arc, sun and sign (components/world/mapfly/dailySun.ts): islands are framed below it. */
export const SKY_BAND_PX = 110;

/** The island's close view: its hero view's target and angles, at the distance where the land fills the window's width (and its height fits above the signs). */
export function closeOrbit(hero: RigPose, viewW: number, viewH: number): Orbit {
  // A hero view of a tall landmark names a narrow span; the land under it is as wide as the others', so the view never stands closer than 46 m of width.
  const span = Math.max(hero.span ?? 48, MIN_SPAN);
  const aspect = viewW / Math.max(1, viewH);
  const byWidth = span / (2 * TAN_HALF_FOV * aspect * LAND_FILL);
  const free = Math.max(0.5, (viewH - SIGN_AREA_PX - SKY_BAND_PX) / viewH);
  const byHeight = (span * HEIGHT_PER_SPAN) / (2 * TAN_HALF_FOV * free);
  return { tx: hero.tx, ty: hero.ty, tz: hero.tz, distance: Math.max(byWidth, byHeight), azimuth: hero.azimuth, elevation: clamp(hero.elevation, MAP_ELEVATION.min, MAP_ELEVATION.max) };
}

export interface MapCam {
  /** The orbit on show, with the drone shot's rise and tilt on top. */
  readonly orbit: Orbit;
  /** Stands the camera on this close view at once. */
  reset(close: Orbit): void;
  /** The window changed size: only the distance follows the new close view; the turn the player gave stays. */
  refit(close: Orbit): void;
  /** `drone` false (reduced motion): no drone shot, a drag still works. */
  update(dt: number, drone: boolean): void;
  /** True while a finger of the player is on the island or its run-out is still turning it. */
  readonly touched: boolean;
  /** Drags may start: the pointer events are listened to on this canvas until the returned stop. */
  listen(canvas: HTMLCanvasElement, onTouch: () => void, enabled: () => boolean): () => void;
}

export function createMapCam(): MapCam {
  const base: Orbit = { tx: 0, ty: 0, tz: 0, distance: 60, azimuth: 0, elevation: 15 * DEG };
  const shown: Orbit = { ...base };
  let rise = 0;
  let tilt = 0;
  let clock = 0;
  let idle = Infinity;
  let velAz = 0;
  let velEl = 0;
  const drag = { id: -1, live: false, x: 0, y: 0, startX: 0, startY: 0, t: 0 };

  const touch = (): void => {
    idle = 0;
  };

  return {
    orbit: shown,
    reset(close) {
      Object.assign(base, close);
      Object.assign(shown, close);
      rise = 0;
      tilt = 0;
      clock = 0;
      idle = Infinity;
      velAz = 0;
      velEl = 0;
    },
    refit(close) {
      base.distance = close.distance;
    },
    update(dt, drone) {
      clock += dt;
      idle += dt;
      if (!drag.live) {
        const k = Math.exp(-dt * DRAG.runOutPerSecond);
        base.azimuth += velAz * dt;
        base.elevation = clamp(base.elevation + velEl * dt, MAP_ELEVATION.min, MAP_ELEVATION.max);
        velAz *= k;
        velEl *= k;
        if (Math.abs(velAz) < 0.002 && Math.abs(velEl) < 0.002) {
          velAz = 0;
          velEl = 0;
        }
      }
      const run = drone ? smooth((idle - DRONE.returnAfter) / DRONE.returnOver) : 0;
      if (run > 0) base.azimuth += DRONE.azimuthPerSecond * run * dt;
      // Rise and tilt come and go with the drone shot, never jump.
      rise += ((drone ? Math.sin((clock * 2 * Math.PI) / DRONE.risePeriod) * DRONE.rise * run : 0) - rise) * Math.min(1, dt * 6);
      tilt += ((drone ? Math.sin((clock * 2 * Math.PI) / DRONE.tiltPeriod + 1.1) * DRONE.tilt * run : 0) - tilt) * Math.min(1, dt * 6);
      shown.tx = base.tx;
      shown.ty = base.ty + rise;
      shown.tz = base.tz;
      shown.distance = base.distance;
      shown.azimuth = base.azimuth;
      shown.elevation = clamp(base.elevation + tilt, MAP_ELEVATION.min, MAP_ELEVATION.max);
    },
    get touched() {
      return drag.live || velAz !== 0 || velEl !== 0 || idle < DRONE.returnAfter;
    },
    listen(canvas, onTouch, enabled) {
      const down = (e: PointerEvent): void => {
        if (e.button !== 0 || drag.id !== -1 || !enabled()) return;
        drag.id = e.pointerId;
        drag.live = false;
        drag.x = drag.startX = e.clientX;
        drag.y = drag.startY = e.clientY;
        drag.t = performance.now();
        try {
          canvas.setPointerCapture(e.pointerId);
        } catch {
          // The drag still works while the pointer is over the canvas.
        }
      };
      const move = (e: PointerEvent): void => {
        if (e.pointerId !== drag.id) return;
        if (!drag.live) {
          if (Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) < DRAG.thresholdPx) return;
          drag.live = true;
        }
        const now = performance.now();
        const seconds = Math.max(0.004, (now - drag.t) / 1000);
        const dAz = -(e.clientX - drag.x) * DRAG.azimuthPerPx;
        const dEl = (e.clientY - drag.y) * DRAG.elevationPerPx;
        drag.x = e.clientX;
        drag.y = e.clientY;
        drag.t = now;
        base.azimuth += dAz;
        base.elevation = clamp(base.elevation + dEl, MAP_ELEVATION.min, MAP_ELEVATION.max);
        // The speed the hand had, smoothed, is the run-out after the let-go.
        const mix = 1 - Math.exp(-seconds * DRAG.smoothing);
        velAz += (dAz / seconds - velAz) * mix;
        velEl += (dEl / seconds - velEl) * mix;
        touch();
        onTouch();
      };
      const up = (e: PointerEvent): void => {
        if (e.pointerId !== drag.id) return;
        // A hand that rested before the let-go leaves no run-out.
        if (performance.now() - drag.t > 90) {
          velAz = 0;
          velEl = 0;
        }
        drag.id = -1;
        drag.live = false;
        touch();
        onTouch();
        if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
      };
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up);
      return () => {
        canvas.removeEventListener("pointerdown", down);
        canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", up);
        canvas.removeEventListener("pointercancel", up);
      };
    },
  };
}
