/**
 * Sky store: the time of day and weather the world shows. [ui]'s Sky plate writes it; the world reads it
 * (the frame loop with `useSkyStore.getState()`, components with the hooks). The values are the sample's
 * own `data-value`s (look-samples commit 6362a5d, index.html), and it opens on golden hour, the opening
 * sky of the founder-approved sample. Nothing is persisted: each visit opens on golden hour.
 */
import { create } from "zustand";

export const SKY_TIMES = ["golden", "day", "dusk", "night"] as const;
export type SkyTime = (typeof SKY_TIMES)[number];

export const SKY_WEATHERS = ["clear", "rain"] as const;
export type SkyWeather = (typeof SKY_WEATHERS)[number];

export interface SkyValues {
  readonly time: SkyTime;
  /** True: the sky cycles through the day on its own (the sample's 120 s cycle). */
  readonly cycle: boolean;
  readonly weather: SkyWeather;
}

export interface SkyState extends SkyValues {
  readonly setTime: (time: SkyTime) => void;
  readonly setCycle: (cycle: boolean) => void;
  readonly setWeather: (weather: SkyWeather) => void;
}

function checkOneOf<T extends string>(value: T, allowed: ReadonlyArray<T>, what: string): T {
  if (!allowed.includes(value)) throw new RangeError(`sky ${what} "${value}" is not one of ${allowed.join(", ")}`);
  return value;
}

export function setTime(time: SkyTime): void {
  useSkyStore.setState({ time: checkOneOf(time, SKY_TIMES, "time") });
}

export function setCycle(cycle: boolean): void {
  if (typeof cycle !== "boolean") throw new TypeError(`sky cycle must be true or false, not ${String(cycle)}`);
  useSkyStore.setState({ cycle });
}

export function setWeather(weather: SkyWeather): void {
  useSkyStore.setState({ weather: checkOneOf(weather, SKY_WEATHERS, "weather") });
}

/** The opening sky, and what a test resets to. */
export const SKY_START: SkyState = Object.freeze({ time: "golden", cycle: false, weather: "clear", setTime, setCycle, setWeather });

export const useSkyStore = create<SkyState>()(() => SKY_START);

export const selectSkyTime = (state: SkyValues): SkyTime => state.time;
export const selectSkyCycle = (state: SkyValues): boolean => state.cycle;
export const selectSkyWeather = (state: SkyValues): SkyWeather => state.weather;

export function useSkyTime(): SkyTime {
  return useSkyStore(selectSkyTime);
}

export function useSkyCycle(): boolean {
  return useSkyStore(selectSkyCycle);
}

export function useSkyWeather(): SkyWeather {
  return useSkyStore(selectSkyWeather);
}
