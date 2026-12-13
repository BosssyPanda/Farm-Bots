// @vitest-environment node
import { describe, expect, it } from "vitest";
import { WIN_TO_END_SECONDS, eventsBetween, runEndEvents, runStartEvents, type BusEvent } from "@/components/world/host/replayBus";
import type { FieldPlacement } from "@/components/world/cursor/pick";
import { START_INDEX } from "@/lib/sim/farmModel";
import { tallyRun } from "@/lib/sim/runTally";
import type { Frame, TileState } from "@/lib/sim/types";
import { realHarvestRun } from "../helpers/realRuns";

const PLACEMENT: FieldPlacement = { originX: -6, originZ: 1, plot: { width: 8, height: 3 } };
const types = (events: ReadonlyArray<BusEvent>): string[] => events.map((event) => event.type);
const wheatAt = (t: number): TileState => ({ crop: "WHEAT", plantedAt: t, moisture: 0 });
const frame = (a: string, x: number, y: number, t: number, d: Frame["d"] = {}): Frame => ({ t, a, x, y, d, w: {} }) as Frame;

describe("replayBus on backend's real harvest-til-done reply (handoff 4)", () => {
  const frames = realHarvestRun().frames;
  const tally = tallyRun(frames);
  const last = frames.length - 1;
  const whole = [...runStartEvents(), ...eventsBetween(tally, START_INDEX, last, PLACEMENT), ...runEndEvents(true).now];

  it("emits the sample's order: start, count 0, harvest phase, a pop and a count per crop, win", () => {
    const harvest = ["tile:harvest", "count"];
    expect(types(whole)).toEqual(["run:start", "count", "run:phase", ...Array.from({ length: 6 }, () => harvest).flat(), "run:phase", "run:win"]);
    expect(whole.filter((event) => event.type === "run:phase").map((event) => event.payload)).toEqual([{ phase: "harvest" }, { phase: "win" }]);
  });

  it("counts exactly the frames that harvested a crop", () => {
    const takenFrames = frames.filter((f) => f.a === "harvest" && Object.keys(f.d).length > 0).length;
    const counts = whole.flatMap((event) => (event.type === "count" ? [event.payload.wheat] : []));
    expect(takenFrames).toBe(6);
    expect(counts).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(whole.filter((event) => event.type === "tile:harvest")).toHaveLength(takenFrames);
  });

  it("gives each harvest the tile, its centre in metres and its step, like shared/demo.js", () => {
    const pops = whole.flatMap((event) => (event.type === "tile:harvest" ? [event.payload] : []));
    expect(pops[0]).toEqual({ c: 0, r: 0, x: -5.5, z: 1.5, step: 0 });
    expect(pops[5]).toEqual({ c: 5, r: 0, x: -0.5, z: 1.5, step: 5 });
  });

  it("never emits run:line (founder ruling: no moving highlight)", () => {
    expect(types(whole)).not.toContain("run:line");
  });

  it("gives the same events when the clock advances in small steps", () => {
    const stepped = [5, 6, 13, last].reduce<{ from: number; events: BusEvent[] }>(
      (acc, to) => ({ from: to, events: [...acc.events, ...eventsBetween(tally, acc.from, to, PLACEMENT)] }),
      { from: START_INDEX, events: [] },
    );
    expect(stepped.events).toEqual(eventsBetween(tally, START_INDEX, last, PLACEMENT));
  });
});

describe("replayBus on hand-made frames", () => {
  it("announces the plant phase once, then plucks each planted tile with its column as the step", () => {
    const frames = [frame("plant", 0, 0, 2, { "0,0": wheatAt(0) }), frame("move", 1, 0, 3), frame("plant", 1, 0, 5, { "1,0": wheatAt(3) }), frame("end", 1, 0, 5)];
    const events = eventsBetween(tallyRun(frames), START_INDEX, frames.length - 1, PLACEMENT);
    expect(types(events)).toEqual(["run:phase", "tile:plant", "tile:plant"]);
    expect(events[2]).toEqual({ type: "tile:plant", payload: { c: 1, r: 0, x: -4.5, z: 1.5, step: 1 } });
  });

  it("emits nothing for moves, scans, untaken actions or shelf frames", () => {
    const frames = [frame("move", 1, 0, 1), frame("scan", 1, 0, 1), frame("harvest", 1, 0, 3), frame("compare", 1, 0, 4), frame("end", 1, 0, 4)];
    expect(eventsBetween(tallyRun(frames), START_INDEX, frames.length - 1, PLACEMENT)).toEqual([]);
  });

  it("ends a passed run with win now and run:end 9 s later; any other run ends at once", () => {
    expect(runEndEvents(true)).toEqual({
      now: [{ type: "run:phase", payload: { phase: "win" } }, { type: "run:win", payload: {} }],
      later: { afterSeconds: WIN_TO_END_SECONDS, events: [{ type: "run:end", payload: {} }] },
    });
    expect(WIN_TO_END_SECONDS).toBe(9);
    expect(runEndEvents(false)).toEqual({ now: [{ type: "run:end", payload: {} }], later: null });
  });

  it("refuses a backwards or out-of-range span instead of guessing", () => {
    const tally = tallyRun([frame("end", 0, 0, 0)]);
    expect(() => eventsBetween(tally, 0, START_INDEX, PLACEMENT)).toThrow(RangeError);
    expect(() => eventsBetween(tally, START_INDEX, 1, PLACEMENT)).toThrow(RangeError);
  });
});
