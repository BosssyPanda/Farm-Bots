import { describe, expect, it } from "vitest";
import { farmPay } from "@/lib/game/farmPay";
import { FARM_PAY_FULL_RUNS } from "@/content/economy/params";
import { applyFarmRun } from "@/lib/game/coins";
import { parseEnvelope, type RunRequestV2 } from "@/lib/runner/contract";

const h = (crop: "WHEAT" | "CORN" | "PUMPKIN" | "CARROT" | "SUNFLOWER" | "BERRY" | "PETAL" | "MELON" | "CLOVER" | "GOURD", bonus: "checkerboard" | "row" | "strip" | "unpaid" | "group" | null, plus = 0) => ({ t: 1, x: 0, y: 0, crop, bonus, plus });

describe("farmPay", () => {
  it("adds crop values, the three bonus rules and the press", () => {
    const pay = farmPay({
      harvests: [h("WHEAT", null), h("CARROT", null), h("CORN", null), h("CORN", "checkerboard"), h("PUMPKIN", "row"), h("PUMPKIN", null), h("SUNFLOWER", "strip")],
      packs: [{ t: 9, crops: 13, packs: 2 }],
      deals: [],
    });
    // 2 + 3 + 4 + 8 + (8 + 20) + 8 + (6 + 10) + 2 packs x 5
    expect(pay.coins).toBe(2 + 3 + 4 + 8 + 28 + 8 + 16 + 10);
    expect(pay.harvested).toEqual({ WHEAT: 1, CARROT: 1, CORN: 2, PUMPKIN: 2, SUNFLOWER: 1 });
  });

  it("pays the later crops by their rules: unpaid pays nothing, a group double, clovers add 1 each, and the silo, board and stacker deals", () => {
    const pay = farmPay({
      harvests: [h("BERRY", null), h("BERRY", "unpaid"), h("PETAL", "unpaid", 2), h("MELON", null), h("GOURD", "group"), h("GOURD", null), h("CLOVER", null), h("WHEAT", null, 3)],
      packs: [],
      deals: [{ t: 9, what: "silo", count: 30 }, { t: 9, what: "board", count: 6 }, { t: 9, what: "board", count: 80 }, { t: 9, what: "stacker", count: 5 }],
    });
    // 5 + 0 + 0 + 12 + 30 + 15 + 1 + (2 + 3) + silo 60 + board 34 + 0 + stacker 20
    expect(pay.coins).toBe(5 + 12 + 30 + 15 + 1 + 5 + 60 + 34 + 20);
  });

  it("is zero for a run with no harvest and feeds applyFarmRun", () => {
    expect(farmPay({ harvests: [], packs: [], deals: [] })).toEqual({ harvested: {}, coins: 0 });
    expect(FARM_PAY_FULL_RUNS).toBe(4);
    expect(typeof applyFarmRun).toBe("function");
  });

  it("reads a farm reply and refuses an unknown key in run.farm", () => {
    const request = { v: 2, runId: "r", mode: "farm", objectiveId: "farm", wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "" }], save: {} } as unknown as RunRequestV2;
    const run = (farm: unknown) => ({
      v: 2, runId: "r", objectiveId: "farm", status: "ok", diagnostics: [],
      run: {
        start: { width: 1, height: 1, x: 0, y: 0, d: {}, shelf: null, ledger: null },
        frames: [{ t: 0, a: "end", x: 0, y: 0, d: {}, w: {}, shelf: null }],
        frameCount: 1, framesTruncated: false, ticks: 0, ops: { compares: 0, swaps: 0, probes: 0 }, tickLimit: 600, stdout: "", stdoutTruncated: false,
        runtimeError: null, watchNamesDropped: 0, call: null, wrongTiles: null, farm,
      },
      verdict: null, meta: { engineHash: "0123456789abcdef", elapsedMs: 1, frameBytes: 1 },
    });
    const good = { field: { tick: 5, width: 1, height: 1, tiles: [{ crop: "SUNFLOWER", plantedAt: 3, growth: 4, number: 0, moisture: 20 }] }, harvests: [h("WHEAT", null)], packs: [], deals: [] };
    const read = parseEnvelope(`${JSON.stringify(run(good))}\n`, request);
    expect(read.ok ? "" : read.message).toBe("");
    expect(parseEnvelope(`${JSON.stringify(run({ ...good, extra: 1 }))}\n`, request).ok).toBe(false);
    // The farm clock keeps counting from run to run: frames of a farm run may be later than this run's ticks, and a tractor's frame says who.
    const late = run(good) as { run: { frames: Array<Record<string, unknown>>; frameCount: number } };
    late.run.frameCount = 2;
    late.run.frames = [{ t: 1200, a: "rest", x: 0, y: 0, d: {}, w: {}, who: 3 }, { t: 1201, a: "end", x: 0, y: 0, d: {}, w: {}, shelf: null }];
    expect(parseEnvelope(`${JSON.stringify(late)}\n`, request).ok).toBe(true);
    late.run.frames[0].who = 9;
    expect(parseEnvelope(`${JSON.stringify(late)}\n`, request).ok).toBe(false);
  });
});
