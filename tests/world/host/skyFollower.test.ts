import { describe, expect, it } from "vitest";
import { createSkyFollower, type SkyTarget } from "@/components/world/host/skyFollower";
import type { SkyValues } from "@/lib/stores/sky";

function fakeEnv() {
  const calls: string[] = [];
  const target: SkyTarget = {
    setPreset: (preset, instant = false) => {
      calls.push(`preset:${preset}:${instant ? "cut" : "blend"}`);
    },
    setCycle: (on, now) => {
      calls.push(`cycle:${on ? "on" : "off"}@${now}`);
    },
    setWeather: (weather, instant = false) => {
      calls.push(`weather:${weather}:${instant ? "cut" : "ease"}`);
    },
  };
  return { target, calls };
}

const GOLDEN: SkyValues = { time: "golden", cycle: false, weather: "clear" };

describe("the block island follows the kit's Sky popover (look-samples commit 6362a5d, main.js ui:time, ui:cycle, ui:weather)", () => {
  it("opens on the sky chosen before the island was up, at once, applied once", () => {
    const { target, calls } = fakeEnv();
    const sky = createSkyFollower(target);
    const chosen: SkyValues = { time: "night", cycle: false, weather: "rain" };
    expect(sky.follow(chosen, false, 0)).toBe(true);
    expect(sky.follow(chosen, false, 1)).toBe(false);
    expect(calls).toEqual(["preset:night:cut", "weather:rain:cut"]);
  });

  it("leaves an island on its own opening light when nobody chose a time (the store's default), but keeps a chosen one", () => {
    const untouched = fakeEnv();
    createSkyFollower(untouched.target, "morning").follow(GOLDEN, false, 0);
    expect(untouched.calls).toEqual(["weather:clear:cut"]);
    const chosen = fakeEnv();
    createSkyFollower(chosen.target, "morning").follow({ ...GOLDEN, time: "dusk" }, false, 0);
    expect(chosen.calls).toEqual(["preset:dusk:cut", "weather:clear:cut"]);
    const home = fakeEnv();
    createSkyFollower(home.target, "golden").follow(GOLDEN, false, 0);
    expect(home.calls).toEqual(["preset:golden:cut", "weather:clear:cut"]);
  });

  it("blends to a new time once, and turns a running cycle off first", () => {
    const { target, calls } = fakeEnv();
    const sky = createSkyFollower(target);
    sky.follow({ ...GOLDEN, cycle: true }, false, 0);
    calls.length = 0;
    sky.follow({ time: "night", cycle: true, weather: "clear" }, false, 5);
    expect(calls).toEqual(["cycle:off@5", "preset:night:blend"]);
    sky.follow({ time: "night", cycle: true, weather: "clear" }, false, 6);
    expect(calls).toHaveLength(2);
  });

  it("starts and stops the cycle, and eases the weather, once per change", () => {
    const { target, calls } = fakeEnv();
    const sky = createSkyFollower(target);
    sky.follow(GOLDEN, false, 0);
    calls.length = 0;
    sky.follow({ ...GOLDEN, cycle: true }, false, 2);
    sky.follow({ ...GOLDEN, cycle: false }, false, 3);
    sky.follow({ ...GOLDEN, weather: "rain" }, false, 4);
    expect(calls).toEqual(["cycle:on@2", "cycle:off@3", "weather:rain:ease"]);
  });

  it("cuts time and weather under reduced motion", () => {
    const { target, calls } = fakeEnv();
    const sky = createSkyFollower(target);
    sky.follow(GOLDEN, true, 0);
    calls.length = 0;
    sky.follow({ time: "dusk", cycle: false, weather: "rain" }, true, 1);
    expect(calls).toEqual(["preset:dusk:cut", "weather:rain:cut"]);
  });
});
