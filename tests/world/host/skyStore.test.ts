import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  SKY_START,
  SKY_TIMES,
  SKY_WEATHERS,
  setCycle,
  setTime,
  setWeather,
  useSkyCycle,
  useSkyStore,
  useSkyTime,
  useSkyWeather,
  type SkyTime,
  type SkyWeather,
} from "@/lib/stores/sky";

afterEach(() => useSkyStore.setState(SKY_START));

describe("sky store: the Sky plate writes it, the world reads it", () => {
  it("opens on golden hour, no cycle, clear sky (the sample's first data-values)", () => {
    const { time, cycle, weather } = useSkyStore.getState();
    expect({ time, cycle, weather }).toEqual({ time: "golden", cycle: false, weather: "clear" });
  });

  it("offers the sample's four times and two weathers, in the plate's order", () => {
    expect(SKY_TIMES).toEqual(["golden", "day", "dusk", "night"]);
    expect(SKY_WEATHERS).toEqual(["clear", "rain"]);
  });

  it("changes one field per setter and replaces the state object", () => {
    const before = useSkyStore.getState();
    setTime("night");
    setCycle(true);
    setWeather("rain");
    const after = useSkyStore.getState();
    expect({ time: after.time, cycle: after.cycle, weather: after.weather }).toEqual({ time: "night", cycle: true, weather: "rain" });
    expect(after).not.toBe(before);
    expect(before.time).toBe("golden");
  });

  it("refuses values the plate does not offer, naming the allowed ones", () => {
    expect(() => setTime("noon" as SkyTime)).toThrow(/golden, day, dusk, night/);
    expect(() => setWeather("snow" as SkyWeather)).toThrow(/clear, rain/);
    expect(() => setCycle("yes" as unknown as boolean)).toThrow(TypeError);
    expect(useSkyStore.getState().time).toBe("golden");
  });

  it("re-renders each hook when its own field changes", () => {
    const time = renderHook(() => useSkyTime());
    const cycle = renderHook(() => useSkyCycle());
    const weather = renderHook(() => useSkyWeather());
    act(() => {
      setTime("dusk");
      setCycle(true);
      setWeather("rain");
    });
    expect([time.result.current, cycle.result.current, weather.result.current]).toEqual(["dusk", true, "rain"]);
  });
});
