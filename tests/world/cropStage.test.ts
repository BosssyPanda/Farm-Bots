// @vitest-environment node
import { describe, expect, it } from "vitest";
import { CROP_GROW_TICKS, CROP_STAGE_TABLES, GROWING_CROPS, cropStage, stage, type GrowingCrop } from "@/lib/sim/crops";
import type { TileState } from "@/lib/sim/types";

const planted = (crop: GrowingCrop, plantedAt: number): TileState => ({ crop, plantedAt, moisture: 0 });
const stagesFor = (crop: GrowingCrop, lastTick: number): number[] =>
  Array.from({ length: lastTick + 1 }, (_, tick) => cropStage(planted(crop, 0), tick));

describe("cropStage: a tile's look in the block field (the sample's stages 0-3)", () => {
  it("draws an empty tile as stage 0 at any tick", () => {
    expect([0, 7, 120].map((tick) => cropStage({ crop: "NONE", plantedAt: -1, moisture: 0 }, tick))).toEqual([0, 0, 0]);
  });

  it("walks each crop through sprout (1), growing (2) and ripe (3) by its own table", () => {
    expect(stagesFor("WHEAT", 5)).toEqual([1, 1, 2, 2, 3, 3]);
    expect(stagesFor("CORN", 7)).toEqual([1, 1, 1, 2, 2, 2, 3, 3]);
    expect(stagesFor("PUMPKIN", 11)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3]);
    expect(stagesFor("CARROT", 6)).toEqual([1, 1, 1, 2, 2, 3, 3]);
  });

  it("shows every stage for at least one tick and turns ripe exactly when stage() says ripe", () => {
    for (const crop of GROWING_CROPS) {
      const { growingFrom } = CROP_STAGE_TABLES[crop];
      expect(growingFrom).toBeGreaterThanOrEqual(1);
      expect(growingFrom).toBeLessThan(CROP_GROW_TICKS[crop]);
      for (let tick = 0; tick <= 15; tick += 1) {
        const tile = planted(crop, 0);
        expect(cropStage(tile, tick) === 3).toBe(stage(tile, tick) === "ripe");
      }
    }
  });

  it("treats a start-frame crop planted before tick 0 like any other", () => {
    expect(cropStage(planted("CARROT", -5), 0)).toBe(3);
    expect(cropStage(planted("PUMPKIN", -3), 0)).toBe(1);
  });

  it("throws on a tile that breaks the contract instead of guessing a look", () => {
    expect(() => cropStage(planted("WHEAT", 4), 2)).toThrow(RangeError);
    expect(() => cropStage(planted("WHEAT", 0), 1.5)).toThrow(RangeError);
    expect(() => cropStage({ crop: "CORN", plantedAt: Number.NaN, moisture: 0 }, 3)).toThrow(RangeError);
  });
});
