/**
 * The block island follows the kit's Sky popover (lib/stores/sky.ts, written by [ui]; read here, never written),
 * as the sample's handlers do (look-samples commit 6362a5d, main.js ui:time, ui:cycle, ui:weather):
 * - the first values seen are applied at once, so the island opens on the sky chosen before it was up; a time nobody
 *   chose (the store's own opening sky) leaves the island on its own opening light (Market Town opens in the morning);
 * - a cycle change is handled first: on starts the cycle from the sky on show, off keeps the nearest preset;
 * - a time change turns a running cycle off, then blends to the preset (a cut under reduced motion);
 * - a weather change eases the rain in or out (at once under reduced motion).
 */
import { SKY_START, type SkyTime, type SkyValues, type SkyWeather } from "@/lib/stores/sky";

export interface SkyTarget {
  setPreset(preset: SkyTime, instant?: boolean): void;
  setCycle(on: boolean, now: number): void;
  setWeather(weather: SkyWeather, instant?: boolean): void;
}

export interface SkyFollower {
  /** Applies what changed since the last values; returns whether anything did. */
  follow(values: SkyValues, reduced: boolean, now: number): boolean;
}

export function createSkyFollower(target: SkyTarget, opening?: string): SkyFollower {
  let last: SkyValues | null = null;
  let cycling = false;
  return {
    follow(values, reduced, now) {
      const previous = last;
      last = values;
      if (previous === null) {
        if (opening === undefined || opening === values.time || values.time !== SKY_START.time) target.setPreset(values.time, true);
        target.setWeather(values.weather, true);
        if (values.cycle) target.setCycle(true, now);
        cycling = values.cycle;
        return true;
      }
      let changed = false;
      if (values.cycle !== previous.cycle) {
        target.setCycle(values.cycle, now);
        cycling = values.cycle;
        changed = true;
      }
      if (values.time !== previous.time) {
        if (cycling) target.setCycle(false, now);
        cycling = false;
        target.setPreset(values.time, reduced);
        changed = true;
      }
      if (values.weather !== previous.weather) {
        target.setWeather(values.weather, reduced);
        changed = true;
      }
      return changed;
    },
  };
}
