// @vitest-environment node
import { describe, expect, it } from "vitest";
import { CROP_SHAPES, buildCropGeometry } from "@/components/world/field/cropShapes";
import { WORLD_COLORS } from "@/components/world/palette";
import { GROWING_CROPS } from "@/lib/sim/crops";

describe("crop shapes", () => {
  it.each(GROWING_CROPS)("%s stands on its base at y = 0 and is as tall as its shape says", (crop) => {
    const geometry = buildCropGeometry(crop);
    geometry.computeBoundingBox();
    if (geometry.boundingBox === null) throw new Error("no bounding box");
    expect(geometry.boundingBox.min.y).toBeCloseTo(0, 6);
    expect(geometry.boundingBox.max.y).toBeCloseTo(CROP_SHAPES[crop].height, 6);
    expect(Math.abs(geometry.boundingBox.min.x + geometry.boundingBox.max.x)).toBeLessThan(1e-6);
  });

  it("draws wheat as a cone, corn as a tall cylinder, pumpkin as a sphere and carrot as a small cone", () => {
    expect(GROWING_CROPS.map((crop) => buildCropGeometry(crop).type)).toEqual([
      "ConeGeometry",
      "CylinderGeometry",
      "SphereGeometry",
      "ConeGeometry",
      "CylinderGeometry",
      "SphereGeometry",
      "ConeGeometry",
      "SphereGeometry",
      "ConeGeometry",
      "SphereGeometry",
    ]);
    expect(CROP_SHAPES.CORN.height).toBeGreaterThan(CROP_SHAPES.WHEAT.height);
    expect(CROP_SHAPES.CARROT.height).toBeLessThan(CROP_SHAPES.WHEAT.height);
  });

  it("colours wheat and pumpkin with their hexes and corn and carrot green", () => {
    expect(CROP_SHAPES.WHEAT.color).toBe("#D8A84E");
    expect(CROP_SHAPES.PUMPKIN.color).toBe("#E0653C");
    expect([CROP_SHAPES.CORN.color, CROP_SHAPES.CARROT.color]).toEqual([WORLD_COLORS.grass, WORLD_COLORS.grass]);
  });
});
