// @vitest-environment node
// The farm's pictures and the engine's rules agree on when a crop is ripe: a ripe crop has to look ripe on the player's own farm.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FARM_CROPS, GROW_TICKS, stageFor, tileViewOf } from "@/components/world/blocky/farm/farm.mjs";

const engine = Object.fromEntries(
  [...readFileSync(join(process.cwd(), "engine/src/farmbots/api/Crop.java"), "utf8").matchAll(/^\s+([A-Z]+)\((\d+)\)[,;]/gm)].map((match) => [match[1], Number(match[2])]).filter(([crop]) => crop !== "NONE"),
);

describe("the growing times of the farm's pictures", () => {
  it("are the engine's own, for all 10 crops", () => {
    expect(Object.keys(engine).sort()).toEqual([...FARM_CROPS].sort());
    expect(GROW_TICKS).toEqual(engine);
  });

  it("show a crop ripe exactly when the save counts it ripe (growth stops at twice the ticks), and not 1 half tick earlier", () => {
    for (const crop of FARM_CROPS) {
      const ripe = 2 * engine[crop]!;
      expect(stageFor(crop, ripe), crop).toBe(3);
      expect(stageFor(crop, ripe - 1), crop).toBeLessThan(3);
      expect(tileViewOf({ crop, growth: ripe, moisture: 40 }).stage, crop).toBe(3);
    }
  });
});
