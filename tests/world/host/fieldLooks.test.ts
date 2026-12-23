import { describe, expect, it } from "vitest";
import { HOVER_METRES, besideHim, hoverAfter, hoverOver } from "@/components/world/host/fieldLooks";
import { CROP_BOXES } from "@/components/world/blocky/farm/models.mjs";
import type { StartCrop } from "@/lib/sim/startField";

const top = (crop: string): number => Math.max(...CROP_BOXES(crop, 3).map((box) => (box[1] ?? 0) + (box[4] ?? 0)));

describe("Bossy over the crops of a task that has not run yet", () => {
  it("floats over the tallest crop, so ripe corn can be seen under him; wheat and an empty tile keep the usual height", () => {
    expect(hoverOver([{ crop: "CORN" }, { crop: "CARROT" }])).toBeGreaterThan(top("CORN"));
    expect(hoverOver([{ crop: "WHEAT" }])).toBe(HOVER_METRES);
    expect(hoverOver([{ crop: "NONE" }])).toBe(HOVER_METRES);
    expect(hoverOver([])).toBe(HOVER_METRES);
  });

  it("rises when the run is over and he stands on the crop he just planted; not before, and not on an empty tile", () => {
    const run = (over: Partial<NonNullable<Parameters<typeof hoverAfter>[0]>>) => ({ frameCount: 4, index: 3, tick: 8, droneX: 3, droneY: 0, tileAt: () => ({ crop: "WHEAT", plantedAt: 8, moisture: 0 }) as const, ...over });
    expect(hoverAfter(run({}))).toBe(HOVER_METRES);
    expect(hoverAfter(run({ index: 2 }))).toBe(0);
    expect(hoverAfter(run({ tileAt: () => ({ crop: "NONE", plantedAt: -1, moisture: 0 }) }))).toBe(0);
    expect(hoverAfter(run({ tileAt: () => ({ crop: "CORN", plantedAt: 0, moisture: 0 }) }))).toBeGreaterThan(top("CORN"));
    expect(hoverAfter(null)).toBe(0);
  });

  it("only for crops he would hide: on his tile and on the ones beside it", () => {
    const at = (x: number, y: number): StartCrop => ({ x, y, crop: "CORN", ripe: true });
    expect(besideHim([at(0, 0), at(1, 0), at(2, 0), at(0, 2)])).toEqual([at(0, 0), at(1, 0)]);
    expect(besideHim(null)).toEqual([]);
  });
});
