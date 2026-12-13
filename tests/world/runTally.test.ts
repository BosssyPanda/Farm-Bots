// @vitest-environment node
import { describe, expect, it } from "vitest";
import { START_INDEX } from "@/lib/sim/farmModel";
import { RUN_PHASE_WORDS, cropsAt, phaseAt, tallyRun } from "@/lib/sim/runTally";
import type { Frame, TileState } from "@/lib/sim/types";
import { realHarvestRun } from "./helpers/realRuns";

const NONE: TileState = { crop: "NONE", plantedAt: -1, moisture: 0 };
const wheatAt = (t: number): TileState => ({ crop: "WHEAT", plantedAt: t, moisture: 0 });
const frame = (a: string, x: number, y: number, t: number, d: Frame["d"] = {}): Frame => ({ t, a, x, y, d, w: {} }) as Frame;

describe("tallyRun on backend's real harvest-til-done reply (handoff 4)", () => {
  const frames = realHarvestRun().frames;
  const tally = tallyRun(frames);
  const harvestFrames = frames.flatMap((f, i) => (f.a === "harvest" && Object.keys(f.d).length > 0 ? [i] : []));

  it("counts exactly the harvest frames that took a crop", () => {
    expect(harvestFrames).toEqual([1, 4, 7, 10, 13, 16]);
    expect(cropsAt(tally, START_INDEX)).toBe(0);
    expect(frames.map((_, i) => cropsAt(tally, i))).toEqual([0, 1, 1, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5, 6, 6, 6, 6]);
  });

  it("names the phase from the first harvest, and win only at the end of a passed run", () => {
    expect([phaseAt(tally, START_INDEX, true), phaseAt(tally, 0, true), phaseAt(tally, 1, true), phaseAt(tally, 18, true)]).toEqual([
      null,
      null,
      "harvest",
      "harvest",
    ]);
    expect([phaseAt(tally, 19, true), phaseAt(tally, 19, false), phaseAt(tally, 19, null)]).toEqual(["win", null, null]);
  });

  it("keeps the sample's step for each taken tile: its order in the row's pass", () => {
    expect(harvestFrames.map((i) => tally.step[i])).toEqual([0, 1, 2, 3, 4, 5]);
    expect(harvestFrames.map((i) => [tally.col[i], tally.row[i]])).toEqual([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]]);
  });
});

describe("tallyRun on hand-made frames", () => {
  it("phases follow the latest tile-changing plant or harvest; untaken actions change nothing", () => {
    const frames = [
      frame("plant", 0, 0, 2, { "0,0": wheatAt(0) }),
      frame("plant", 0, 0, 4),
      frame("move", 1, 0, 5),
      frame("plant", 1, 0, 7, { "1,0": wheatAt(5) }),
      frame("harvest", 2, 0, 9),
      frame("harvest", 0, 0, 11, { "0,0": NONE }),
      frame("compare", 0, 0, 12),
      frame("plant", 0, 1, 14, { "0,1": wheatAt(12) }),
      frame("end", 0, 1, 14),
    ];
    const tally = tallyRun(frames);
    expect(frames.map((_, i) => phaseAt(tally, i, null))).toEqual(["plant", "plant", "plant", "plant", "plant", "harvest", "harvest", "plant", null]);
    expect(frames.map((_, i) => cropsAt(tally, i))).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1]);
    expect([tally.step[0], tally.step[3], tally.step[5], tally.step[7]]).toEqual([0, 1, 0, 0]);
  });

  it("restarts the harvest step when the drone changes row", () => {
    const frames = [
      frame("harvest", 0, 0, 2, { "0,0": NONE }),
      frame("harvest", 1, 0, 4, { "1,0": NONE }),
      frame("move", 1, 1, 5),
      frame("harvest", 1, 1, 7, { "1,1": NONE }),
      frame("end", 1, 1, 7),
    ];
    const tally = tallyRun(frames);
    expect([tally.step[0], tally.step[1], tally.step[3]]).toEqual([0, 1, 0]);
  });

  it("treats the last stored frame as the end, even when frames were cut", () => {
    const tally = tallyRun([frame("harvest", 0, 0, 2, { "0,0": NONE })]);
    expect(phaseAt(tally, 0, true)).toBe("win");
    expect(tallyRun([]).frameCount).toBe(0);
    expect(cropsAt(tallyRun([]), START_INDEX)).toBe(0);
  });

  it("throws for an index outside the run instead of clamping it", () => {
    const tally = tallyRun([frame("end", 0, 0, 0)]);
    expect(() => cropsAt(tally, 1)).toThrow(RangeError);
    expect(() => phaseAt(tally, -2, null)).toThrow(RangeError);
  });

  it("uses the sample's phase words", () => {
    expect(RUN_PHASE_WORDS).toEqual(["plant", "grow", "harvest", "win"]);
  });
});
