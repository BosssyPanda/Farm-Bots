// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { fitsRow, heightsOf, MAX_BLOCKS, MIN_BLOCKS, parseIntArray, planRow, ROW_SLOTS } from "@/components/world/islands/market-town/rowData";
import { slotsAfter } from "@/components/world/islands/market-town/marketReplay";
import type { IslandReply } from "@/components/world/host/islandScene";
import type { Frame, ReplayRun } from "@/lib/sim/types";

const DIR = path.join(process.cwd(), "fixtures", "engine", "market-town");

/** The 13 captured real engine runs of Market Town's reference solutions (fixtures/engine/market-town). */
function runOf(id: string): ReplayRun {
  return (JSON.parse(readFileSync(path.join(DIR, `${id}.json`), "utf8")) as { run: ReplayRun }).run;
}

describe("array literals the engine sends (run.call.args, run.call.returned)", () => {
  it("reads int arrays, spaces and all", () => {
    expect(parseIntArray("{37, 43,24,36}")).toEqual([37, 43, 24, 36]);
    expect(parseIntArray("{-5, 7}")).toEqual([-5, 7]);
    expect(parseIntArray("{}")).toEqual([]);
  });

  it("refuses what is not an int array: names, grids, scalars, doubles", () => {
    expect(parseIntArray('{"melon", "pumpkin"}')).toBeNull();
    expect(parseIntArray("{{1, 2}, {3}}")).toBeNull();
    expect(parseIntArray("71811")).toBeNull();
    expect(parseIntArray("{1.5, 2}")).toBeNull();
  });
});

describe("what fits the 12 stalls", () => {
  it("takes 1 to 12 whole numbers, each 0 to 99", () => {
    expect(fitsRow([0])).toBe(true);
    expect(fitsRow(Array.from({ length: ROW_SLOTS }, (_, k) => 99 - k))).toBe(true);
    expect(fitsRow([])).toBe(false);
    expect(fitsRow(Array.from({ length: ROW_SLOTS + 1 }, () => 1))).toBe(false);
    expect(fitsRow([-1, 3])).toBe(false);
    expect(fitsRow([100])).toBe(false);
  });

  it("scales heights by rank from 1 to 8 blocks, and puts equal numbers at 4", () => {
    expect(heightsOf([10, 20, 30])).toEqual([MIN_BLOCKS, 5, MAX_BLOCKS]);
    expect(heightsOf([7, 7, 7])).toEqual([4, 4, 4]);
    expect(heightsOf([11, 19, 11, 21])).toEqual([1, 7, 1, 8]);
  });
});

function replyOf(id: string): IslandReply {
  const run = runOf(id);
  return { start: run.start, call: run.call ?? null, frames: run.frames };
}

describe("which array the Row shows for each of the 13 real runs", () => {
  const ids = readdirSync(DIR).filter((name) => name.endsWith(".json") && !name.endsWith(".meta.json")).map((name) => name.replace(".json", ""));

  it("has all 13 challenges captured", () => {
    expect(ids).toHaveLength(13);
  });

  it("shelf: tidy-the-stalls puts the real shelf and its end on the Row", () => {
    expect(planRow(replyOf("tidy-the-stalls"))).toEqual({ kind: "row", source: "shelf", start: [11, 19, 11, 21], end: [11, 11, 19, 21] });
  });

  it("ledger: fast-market puts the real ledger on the Row, with no end", () => {
    expect(planRow(replyOf("fast-market"))).toEqual({ kind: "row", source: "ledger", start: [9, 16, 24, 31], end: null });
  });

  it("argument array: field-stats shows the array as passed, nothing after it", () => {
    expect(planRow(replyOf("field-stats"))).toEqual({ kind: "row", source: "argument", start: [54, 47, 45, 59, 41, 82], end: null });
  });

  it("an int[] the method returned becomes the Row's end (growing-list)", () => {
    const plan = planRow(replyOf("growing-list"));
    expect(plan).toMatchObject({ kind: "row", source: "argument", start: [96, 46, 82, 93, 94], end: [96, 82, 93, 94] });
  });

  it("goes quiet, never invents, when the case does not fit", () => {
    expect(planRow(replyOf("find-the-crop")).kind).toBe("none");
    expect(planRow(replyOf("clamp-the-signal")).kind).toBe("none");
    expect(planRow(replyOf("count-the-steps")).kind).toBe("none");
    expect(planRow(replyOf("grid-totals")).kind).toBe("none");
  });

  it("says why it is quiet", () => {
    const plan = planRow(replyOf("count-the-steps"));
    expect(plan).toMatchObject({ kind: "none", why: expect.stringContaining("no whole-number array argument") });
  });

  it("every run either shows a row that fits, or is quiet", () => {
    for (const id of ids) {
      const plan = planRow(replyOf(id));
      if (plan.kind === "row") {
        expect(fitsRow(plan.start)).toBe(true);
        if (plan.end !== null) expect(fitsRow(plan.end)).toBe(true);
      }
    }
  });
});

describe("the stacks after the swap frames up to a frame", () => {
  const frames = runOf("tidy-the-stalls").frames as ReadonlyArray<Frame>;

  it("starts in order and moves only on swap frames", () => {
    expect(slotsAfter(frames, 4, -1)).toEqual([0, 1, 2, 3]);
    expect(slotsAfter(frames, 4, 1)).toEqual([0, 1, 2, 3]);
    expect(slotsAfter(frames, 4, 2)).toEqual([0, 2, 1, 3]);
    expect(slotsAfter(frames, 4, frames.length - 1)).toEqual([0, 2, 1, 3]);
  });

  it("ends on the engine's own end shelf", () => {
    const start = [11, 19, 11, 21];
    const slots = slotsAfter(frames, 4, frames.length - 1);
    expect(slots.map((stack) => start[stack])).toEqual([11, 11, 19, 21]);
  });
});
