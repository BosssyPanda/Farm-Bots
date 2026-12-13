// @vitest-environment node
import { describe, expect, it } from "vitest";
import { tileCenter } from "@/components/world/cursor/pick";
import {
  BARN,
  BOSSY_PAD,
  BRASS_POST,
  HOME_FIELD,
  HOME_FIELD_RECT,
  PLATEAU,
  POND,
  TREES,
  WINDMILL,
} from "@/components/world/islands/home-farm/layout";

const field = {
  west: HOME_FIELD.originX,
  east: HOME_FIELD.originX + HOME_FIELD.plot.width,
  north: HOME_FIELD.originZ,
  south: HOME_FIELD.originZ + HOME_FIELD.plot.height,
};
const onPlateau = (x: number, z: number, margin: number): boolean =>
  Math.abs(x) + margin <= PLATEAU.width / 2 && Math.abs(z) + margin <= PLATEAU.depth / 2;

describe("Home Farm layout (1 unit = 1 m; x east, z south)", () => {
  it("is an 18 x 16 m plateau holding the 12 x 8 field socket", () => {
    expect([PLATEAU.width, PLATEAU.depth]).toEqual([18, 16]);
    expect(HOME_FIELD.plot).toEqual({ width: 12, height: 8 });
    expect(onPlateau(field.west, field.north, 1) && onPlateau(field.east, field.south, 1)).toBe(true);
  });

  it("puts Bossy's pad beside tile (0, 0), off the field, and the brass post on the field's north-west corner", () => {
    const origin = tileCenter(HOME_FIELD, { x: 0, y: 0 });
    expect(Math.hypot(BOSSY_PAD.x - origin.x, BOSSY_PAD.z - origin.z)).toBeLessThan(1.5);
    expect(BOSSY_PAD.x + BOSSY_PAD.radius).toBeLessThanOrEqual(field.west);
    expect([BRASS_POST.x, BRASS_POST.z]).toEqual([field.west, field.north]);
  });

  it("keeps the barn off the field and off the pad, beside tile (0, 0)", () => {
    expect(BARN.x + BARN.width / 2).toBeLessThanOrEqual(field.west);
    expect(BARN.z + BARN.depth / 2).toBeLessThanOrEqual(BOSSY_PAD.z - BOSSY_PAD.radius);
    expect(onPlateau(BARN.x, BARN.z, Math.max(BARN.width, BARN.depth) / 2)).toBe(true);
  });

  it("puts the pond east of the field, the windmill on a north-east rise and three trees south", () => {
    expect(POND.x - POND.radius).toBeGreaterThan(field.east);
    expect(onPlateau(POND.x, POND.z, POND.radius)).toBe(true);
    expect(WINDMILL.x).toBeGreaterThan((field.west + field.east) / 2);
    expect(WINDMILL.z + WINDMILL.riseRadius).toBeLessThanOrEqual(field.north);
    expect(onPlateau(WINDMILL.x, WINDMILL.z, WINDMILL.riseRadius)).toBe(true);
    expect(TREES).toHaveLength(3);
    for (const tree of TREES) {
      expect(tree.z - tree.radius).toBeGreaterThan(field.south);
      expect(onPlateau(tree.x, tree.z, tree.radius)).toBe(true);
    }
  });

  it("gives the camera the field's ground rectangle: centre (0.5, -1), 12 x 8 m", () => {
    expect(HOME_FIELD_RECT).toEqual({ centerX: 0.5, centerZ: -1, width: 12, depth: 8 });
  });
});
