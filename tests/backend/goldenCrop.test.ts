import { describe, expect, it } from "vitest";
import { GOLDEN_COINS, GOLDEN_EVERY, GOLDEN_MIN_HARVESTS } from "@/content/economy/params";
import { applyFarmRunResponse } from "@/lib/game/farm";
import { goldenHarvest } from "@/lib/game/goldenCrop";
import { createEmptySave } from "@/lib/save/schema";
import type { FarmPart, RunResponseV2 } from "@/lib/runner/contract";
import type { Save } from "@/lib/save/types";

const NOW = Date.UTC(2026, 11, 23, 8, 0, 0);
const picked = (count: number, bonus: FarmPart["harvests"][number]["bonus"] = null): FarmPart["harvests"] =>
  Array.from({ length: count }, (_, i) => ({ t: 3 + 3 * i, x: i % 6, y: 0, crop: "WHEAT", bonus, plus: 0 }));
const saveAt = (tick: number, farmRuns = 0): Save => {
  const save = createEmptySave("357b2116f41fe007de9ea905d436faf0", NOW);
  return { ...save, farm: { ...save.farm, tick }, daily: { ...save.daily, day: "2026-12-23", farmRuns } };
};

describe("the golden crop (owner, 23 Dec 2026: now and then 1 crop, 10 extra coins)", () => {
  it("comes in about 1 of GOLDEN_EVERY runs, at most 1 crop, and always one that was picked", () => {
    const hits = Array.from({ length: 3000 }, (_, tick) => goldenHarvest(saveAt(tick * 7), { harvests: picked(8) }, NOW, 0));
    const golden = hits.filter((index): index is number => index !== null);
    expect(golden.length / hits.length).toBeGreaterThan(0.8 / GOLDEN_EVERY);
    expect(golden.length / hits.length).toBeLessThan(1.2 / GOLDEN_EVERY);
    for (const index of golden) expect(index).toBeGreaterThanOrEqual(2);
    for (const index of golden) expect(index).toBeLessThan(8);
    expect(new Set(golden).size).toBe(6);
  });

  it("gives the same answer when it is asked again: the show and the pay agree", () => {
    for (let tick = 0; tick < 60; tick += 1) expect(goldenHarvest(saveAt(tick), { harvests: picked(6) }, NOW, 0)).toBe(goldenHarvest(saveAt(tick), { harvests: picked(6) }, NOW + 60_000, 0));
  });

  it("never comes in a run that does not pay in full, in a very short one, or on an unpaid crop", () => {
    for (let tick = 0; tick < 60; tick += 1) {
      expect(goldenHarvest(saveAt(tick, 4), { harvests: picked(8) }, NOW, 0)).toBeNull();
      expect(goldenHarvest(saveAt(tick, 12), { harvests: picked(8) }, NOW, 0)).toBeNull();
      expect(goldenHarvest(saveAt(tick), { harvests: picked(GOLDEN_MIN_HARVESTS - 1) }, NOW, 0)).toBeNull();
      expect(goldenHarvest(saveAt(tick), { harvests: picked(8, "unpaid") }, NOW, 0)).toBeNull();
    }
  });

  it("pays its 10 coins once, on top of the run's own coins", () => {
    const tick = Array.from({ length: 60 }, (_, at) => at).find((at) => goldenHarvest(saveAt(at), { harvests: picked(6) }, NOW, 0) !== null)!;
    const plain = Array.from({ length: 60 }, (_, at) => at).find((at) => goldenHarvest(saveAt(at), { harvests: picked(6) }, NOW, 0) === null)!;
    const paid = (at: number): number => {
      const save = saveAt(at);
      const farm = { field: { ...save.farm, tick: at + 20 }, harvests: picked(6), packs: [], deals: [] } as unknown as FarmPart;
      const written = applyFarmRunResponse(save, { status: "ok", run: { farm } } as unknown as RunResponseV2, { wrapper: "strategy-body", files: [] }, NOW, 0, at);
      if (!written.ok || written.value.outcome === null) throw new Error("the run was not written");
      expect(written.value.outcome.golden).toBe(at === tick);
      return written.value.save.coins.count;
    };
    expect(paid(tick) - paid(plain)).toBe(GOLDEN_COINS);
  });
});
