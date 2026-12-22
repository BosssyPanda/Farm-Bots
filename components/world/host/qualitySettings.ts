/**
 * What each quality tier (lib/stores/quality.ts) switches on the block island. High is exactly the approved
 * picture; medium and lite take away the most expensive things first and keep every building, every block,
 * Bossy and the stage. A frame's cost is read with `window.__blocky.frameCost()` on the dev page.
 */
import { BLOCKY_CANVAS } from "./blockyCanvas";
import type { QualityTier } from "@/lib/stores/quality";

export interface RenderSettings {
  /** The highest device pixel ratio drawn; the canvas's own ratio still wins when it is lower. */
  readonly maxDpr: number;
  /** The key light's shadow map, in texels per side. */
  readonly shadowSize: number;
  /** The shadow map is drawn again every this many frames. */
  readonly shadowEvery: number;
  /** Bloom's blur levels; 0 leaves the glow pass out. */
  readonly bloomLevels: number;
  /** Edge smoothing pass. */
  readonly fxaa: boolean;
}

/**
 * The order the switches go, from the measurements on this Mac (Home Farm / Market Town, ms per frame at 1440x900,
 * best of 6 rounds, base 12.0 / 12.3): pixel ratio 1.5 to 1.0 saves 6.1 / 5.0; bloom 5.4 / 2.3; edge smoothing 3.0 / 3.6;
 * shadow casters 2.3 / 3.2. Clouds, animals and lamp glows moved the time by less than the noise (under 1 ms), so they stay.
 */
export const RENDER_SETTINGS: Readonly<Record<QualityTier, RenderSettings>> = Object.freeze({
  high: Object.freeze({ maxDpr: BLOCKY_CANVAS.maxDpr, shadowSize: 2048, shadowEvery: 2, bloomLevels: 7, fxaa: true }),
  medium: Object.freeze({ maxDpr: 1.25, shadowSize: 2048, shadowEvery: 3, bloomLevels: 7, fxaa: false }),
  lite: Object.freeze({ maxDpr: 1, shadowSize: 1024, shadowEvery: 4, bloomLevels: 0, fxaa: false }),
});

export function settingsFor(tier: QualityTier): RenderSettings {
  return RENDER_SETTINGS[tier];
}

/** A dev page's knobs (window.__blocky.tune), for measuring one switch at a time; null in the game. */
let tuning: Partial<RenderSettings> | null = null;
const listeners = new Set<() => void>();

export function setTuning(next: Partial<RenderSettings> | null): void {
  tuning = next;
  for (const listener of listeners) listener();
}

export function subscribeTuning(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTuning(): Partial<RenderSettings> | null {
  return tuning;
}
