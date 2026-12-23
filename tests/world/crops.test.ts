import { describe, expect, it } from "vitest";
import { CROP_GROW_TICKS, GROWING_CROPS, growth, stage, type GrowingCrop } from "@/lib/sim/crops";
import type { CropName, TileState } from "@/lib/sim/types";

const tile = (crop: CropName, plantedAt: number): TileState => ({ crop, plantedAt, moisture: 0 });

describe("crops: grow ticks", () => {
  it("match the engine: WHEAT 4, CORN 6, PUMPKIN 10, CARROT 5, SUNFLOWER 8, BERRY 7, PETAL 5, MELON 12, CLOVER 3, GOURD 14", () => {
    expect(CROP_GROW_TICKS).toEqual({ WHEAT: 4, CORN: 6, PUMPKIN: 10, CARROT: 5, SUNFLOWER: 8, BERRY: 7, PETAL: 5, MELON: 12, CLOVER: 3, GOURD: 14 });
    expect(GROWING_CROPS).toEqual(["WHEAT", "CORN", "PUMPKIN", "CARROT", "SUNFLOWER", "BERRY", "PETAL", "MELON", "CLOVER", "GOURD"]);
  });
});

describe("crops: growth and stage", () => {
  it("gives an empty tile no growth and the stage none", () => {
    expect(growth(tile("NONE", -1), 7)).toBe(0);
    expect(stage(tile("NONE", -1), 7)).toBe("none");
  });

  it("gives growth 0 and a sprout on the plant tick", () => {
    expect(growth(tile("WHEAT", 3), 3)).toBe(0);
    expect(stage(tile("WHEAT", 3), 3)).toBe("sprout");
  });

  it("grows by elapsed ticks over grow ticks in between", () => {
    expect(growth(tile("PUMPKIN", 2), 7)).toBeCloseTo(0.5, 12);
    expect(stage(tile("PUMPKIN", 2), 7)).toBe("growing");
    expect(growth(tile("CORN", 0), 1)).toBeCloseTo(1 / 6, 12);
    expect(stage(tile("CORN", 0), 1)).toBe("growing");
    expect(growth(tile("WHEAT", 0), 3)).toBeCloseTo(0.75, 12);
    expect(stage(tile("WHEAT", 0), 3)).toBe("growing");
  });

  it.each(GROWING_CROPS)("makes %s ripe exactly when its grow ticks have passed", (crop: GrowingCrop) => {
    const ripeTick = 5 + CROP_GROW_TICKS[crop];
    expect(growth(tile(crop, 5), ripeTick)).toBe(1);
    expect(stage(tile(crop, 5), ripeTick)).toBe("ripe");
    expect(stage(tile(crop, 5), ripeTick - 1)).toBe("growing");
  });

  it("keeps growth at 1 and the stage ripe past ripe", () => {
    expect(growth(tile("CARROT", 0), 400)).toBe(1);
    expect(stage(tile("CARROT", 0), 400)).toBe("ripe");
  });

  it("grows a crop planted before tick 0 (a start frame's crop) from its negative plant tick", () => {
    expect(growth(tile("WHEAT", -4), 0)).toBe(1);
    expect(stage(tile("WHEAT", -4), 0)).toBe("ripe");
    expect(growth(tile("CORN", -3), 0)).toBe(0.5);
    expect(stage(tile("CORN", -3), 0)).toBe("growing");
  });

  it("rejects a tick before planting, plant ticks and ticks that are not whole numbers", () => {
    expect(() => growth(tile("WHEAT", 5), 4)).toThrow(RangeError);
    expect(() => growth(tile("WHEAT", 0.5), 4)).toThrow(RangeError);
    expect(() => growth(tile("WHEAT", 0), 1.5)).toThrow(RangeError);
    expect(() => stage(tile("CORN", 0), -1)).toThrow(RangeError);
  });
});
