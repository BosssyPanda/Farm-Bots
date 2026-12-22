// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ISLAND_FIELD } from "@/components/world/islands/base/layout";
import { emptyIslandReplay, islandFieldFor, pickIslandReplay } from "@/components/world/islands/islandReplay";
import { FarmModel, START_INDEX } from "@/lib/sim/farmModel";
import { emptyStart } from "@/lib/sim/types";

const modelOn = (width: number, height: number): FarmModel => new FarmModel([], emptyStart({ width, height }));

describe("an island scene's replays", () => {
  it("uses a run's two replays when both are given, on the whole socket for a 12 x 8 plot", () => {
    const clock = modelOn(12, 8);
    const display = modelOn(12, 8);
    expect(pickIslandReplay(clock, display)).toEqual({ clock, display, field: ISLAND_FIELD });
  });

  it("asks for the empty plot when neither is given", () => {
    expect(pickIslandReplay(undefined, undefined)).toBeNull();
  });

  it("refuses half a run, and two replays of different plots", () => {
    const model = modelOn(12, 8);
    const message = "an island scene needs both replays of a run (clock and display), or neither";
    expect(() => pickIslandReplay(model, undefined)).toThrow(message);
    expect(() => pickIslandReplay(undefined, model)).toThrow(message);
    expect(() => pickIslandReplay(model, modelOn(10, 6))).toThrow("the clock's 12 x 8 plot differs from the display's 10 x 6");
  });

  it("sizes the field from the run's start, keeping tile (0, 0) at the socket's north-west corner", () => {
    const small = modelOn(10, 6);
    expect(pickIslandReplay(small, modelOn(10, 6))?.field).toEqual({ originX: ISLAND_FIELD.originX, originZ: ISLAND_FIELD.originZ, plot: { width: 10, height: 6 } });
    expect(islandFieldFor({ width: 1, height: 1 }).plot).toEqual({ width: 1, height: 1 });
  });

  it("islandFieldFor refuses a plot the 12 x 8 socket cannot hold", () => {
    expect(() => islandFieldFor({ width: 13, height: 8 })).toThrow("the run's 13 x 8 plot does not fit the island's 12 x 8 field socket");
  });

  it("takes a lesson step larger than the socket as given, from the socket's corner (the lesson strip draws it)", () => {
    expect(pickIslandReplay(modelOn(6, 10), modelOn(6, 10))?.field).toEqual({ originX: ISLAND_FIELD.originX, originZ: ISLAND_FIELD.originZ, plot: { width: 6, height: 10 } });
  });

  it("builds an empty 12 x 8 plot: no frames, every tile untouched, two separate models", () => {
    const empty = emptyIslandReplay(ISLAND_FIELD.plot);
    expect(empty.clock).not.toBe(empty.display);
    expect(empty.field).toBe(ISLAND_FIELD);
    for (const model of [empty.clock, empty.display]) {
      expect(model.plot).toEqual({ width: 12, height: 8 });
      expect(model.frameCount).toBe(0);
      expect(model.index).toBe(START_INDEX);
      expect(model.cropAt(11, 7)).toBe("NONE");
    }
  });
});
