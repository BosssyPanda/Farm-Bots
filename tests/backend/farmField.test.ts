import { describe, expect, it } from "vitest";
import { FARM_MACHINES } from "@/components/world/blocky/farm/farm.mjs";
import { openedOf } from "@/lib/client/farmOpened";
import { payLines } from "@/lib/client/farmWords";
import { catalogRegistry as registry } from "@/lib/game/catalogRegistry";
import { growFarm } from "@/lib/game/farmField";
import { reconcile } from "@/lib/game/reconcile";
import { grantFarmUnlocks } from "@/lib/game/unlocks";
import { createEmptySave, parseSave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";

const fresh = (): Save => createEmptySave("save-1", 1);
const wheat = { crop: "WHEAT", plantedAt: 5, growth: 3, moisture: 20 };
/** A 6 by 4 field with wheat on 3 tiles: a corner, the east edge and the last tile. */
function planted(): Save {
  const save = fresh();
  const tiles = save.farm.tiles.map((tile, index) => (index === 0 || index === 5 || index === 23 ? { ...tile, ...wheat } : tile));
  return { ...save, farm: { ...save.farm, tick: 40, tiles } };
}
const at = (save: Save, x: number, y: number) => save.farm.tiles[y * save.farm.width + x];

describe("the field grows with the challenges", () => {
  const sizes = [...registry.farmUnlocksOf.entries()].flatMap(([objective, ids]) => ids.filter((id) => id.startsWith("field:")).map((id) => ({ objective, id })));

  it("3 challenges open 8 by 6, 10 by 8 and 12 by 8", () => {
    expect(sizes.map(({ id }) => id).sort()).toEqual(["field:10x8", "field:12x8", "field:8x6"]);
  });

  it("a passed challenge gives the saved field its size, with every crop on its tile", () => {
    for (const { objective, id } of sizes) {
      const { save } = grantFarmUnlocks(planted(), registry, objective);
      const [width, height] = id.slice(6).split("x").map(Number) as [number, number];
      expect([save.farm.width, save.farm.height, save.farm.tiles.length]).toEqual([width, height, width * height]);
      for (const [x, y] of [[0, 0], [5, 0], [5, 3]] as const) expect(at(save, x, y)).toMatchObject(wheat);
      expect(save.farm.tiles.filter((tile) => tile.crop !== null)).toHaveLength(3);
      expect(save.farm.tick).toBe(40);
      expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
    }
  });

  it("a smaller size never makes a larger field smaller, and growing twice changes nothing", () => {
    const big = sizes.find(({ id }) => id === "field:12x8")!;
    const small = sizes.find(({ id }) => id === "field:8x6")!;
    const { save } = grantFarmUnlocks(planted(), registry, big.objective);
    expect(grantFarmUnlocks(save, registry, small.objective).save.farm).toBe(save.farm);
    expect(growFarm(save)).toBe(save);
  });

  it("a loaded save whose larger field was opened before the field could grow gets it", () => {
    const old = { ...planted(), unlocks: { ...planted().unlocks, fieldLevel: 1 } };
    const loaded = reconcile(old, registry, 2);
    expect([loaded.farm.width, loaded.farm.height]).toEqual([8, 6]);
    expect(at(loaded, 5, 3)).toMatchObject(wheat);
  });
});

describe("what stands on the field", () => {
  it("every machine a challenge opens has its model on the field, all 9 of them", () => {
    const ids = [...registry.farmUnlocksOf.values()].flat().filter((id) => id.startsWith("machine:"));
    const { machines } = openedOf(ids);
    expect([...machines].sort()).toEqual([...FARM_MACHINES].sort());
  });

  it("wheat is open from the start, the other crops by their challenges", () => {
    expect(openedOf([])).toEqual({ crops: ["WHEAT"], machines: [] });
    expect(openedOf(["crop:corn", "crop:corn", "feature:arrays"]).crops).toEqual(["WHEAT", "CORN"]);
  });
});

describe("the line after a run", () => {
  const outcome = (coinsPaid: number, percent = 100) => ({ save: fresh(), runNumber: 1, percent, coinsPaid, bonus: 0, golden: false, newCrops: [] });

  it("says what the machines earned when nothing was harvested", () => {
    expect(payLines(outcome(34), 0)).toEqual(["Your machines earned 34 coins."]);
    expect(payLines(outcome(1, 25), 0)).toEqual(["Your machines earned 1 coin. This run paid a quarter."]);
  });

  it("says that nothing was ready only when the run paid nothing", () => {
    expect(payLines(outcome(0), 0)).toEqual(["Nothing was ready to harvest. +0 coins."]);
    expect(payLines(outcome(31), 12)).toEqual(["12 crops harvested. +31 coins."]);
  });
});
