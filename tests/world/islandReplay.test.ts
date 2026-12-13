// @vitest-environment node
import { describe, expect, it } from "vitest";
import { ISLAND_FIELD } from "@/components/world/islands/base/layout";
import { emptyIslandReplay, pickIslandReplay } from "@/components/world/islands/islandReplay";
import { FarmModel, START_INDEX } from "@/lib/sim/farmModel";

describe("an island scene's replays", () => {
  it("uses a run's two replays when both are given", () => {
    const clock = new FarmModel([], ISLAND_FIELD.plot);
    const display = new FarmModel([], ISLAND_FIELD.plot);
    expect(pickIslandReplay(clock, display)).toEqual({ clock, display });
  });

  it("asks for the empty plot when neither is given", () => {
    expect(pickIslandReplay(undefined, undefined)).toBeNull();
  });

  it("refuses half a run", () => {
    const model = new FarmModel([], ISLAND_FIELD.plot);
    const message = "an island scene needs both replays of a run (clock and display), or neither";
    expect(() => pickIslandReplay(model, undefined)).toThrow(message);
    expect(() => pickIslandReplay(undefined, model)).toThrow(message);
  });

  it("refuses a run on a plot that is not the island's field socket", () => {
    const small = new FarmModel([], { width: 10, height: 6 });
    expect(() => pickIslandReplay(small, small)).toThrow("the run's 10 x 6 plot does not match the island's 12 x 8 field socket");
  });

  it("builds an empty 12 x 8 plot: no frames, every tile untouched, two separate models", () => {
    const empty = emptyIslandReplay(ISLAND_FIELD.plot);
    expect(empty.clock).not.toBe(empty.display);
    for (const model of [empty.clock, empty.display]) {
      expect(model.plot).toEqual({ width: 12, height: 8 });
      expect(model.frameCount).toBe(0);
      expect(model.index).toBe(START_INDEX);
      expect(model.cropAt(11, 7)).toBe("NONE");
    }
  });
});
