import { describe, expect, it } from "vitest";
import { HOVER_METRES, besideHim, hoverOver } from "@/components/world/host/fieldLooks";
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

  it("only for crops he would hide: on his tile and on the ones beside it", () => {
    const at = (x: number, y: number): StartCrop => ({ x, y, crop: "CORN", ripe: true });
    expect(besideHim([at(0, 0), at(1, 0), at(2, 0), at(0, 2)])).toEqual([at(0, 0), at(1, 0)]);
    expect(besideHim(null)).toEqual([]);
  });
});
