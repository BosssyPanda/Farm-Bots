// @vitest-environment node
import { describe, expect, it } from "vitest";
import { tileCenter } from "@/components/world/cursor/pick";
import { LANDMARK_FOOTPRINTS as ARCHIVE } from "@/components/world/islands/archive-tower/layout";
import {
  BOSSY_PAD,
  BRASS_POST,
  FIELD_CLEAR_RECT,
  ISLAND_FIELD,
  ISLAND_FIELD_RECT,
  LOW_LANDMARK_M,
  PLATEAU,
  PLATEAU_RECT,
  footprintBounds,
  footprintInside,
  footprintOverlaps,
  rectBounds,
  type Footprint,
} from "@/components/world/islands/base/layout";
import { LANDMARK_FOOTPRINTS as WORKSHOP } from "@/components/world/islands/clockwork-workshop/layout";
import { LANDMARK_FOOTPRINTS as HARBOR } from "@/components/world/islands/harbor-warehouse/layout";
import { LANDMARK_FOOTPRINTS as MAZE } from "@/components/world/islands/hedge-maze/layout";
import { HOME_FIELD } from "@/components/world/islands/home-farm/layout";
import { LANDMARK_FOOTPRINTS as MARKET } from "@/components/world/islands/market-town/layout";
import { LANDMARK_FOOTPRINTS as OBSERVATORY } from "@/components/world/islands/observatory/layout";
import { LANDMARK_FOOTPRINTS as LIGHTHOUSE } from "@/components/world/islands/signal-lighthouse/layout";
import { LANDMARK_FOOTPRINTS as WINDMILLS } from "@/components/world/islands/windmill-works/layout";

/** The 8 new islands (brief step 4). Home Farm's own layout test is homeFarmLayout.test.ts. */
const NEW_ISLANDS: ReadonlyArray<readonly [string, ReadonlyArray<Footprint>]> = [
  ["market-town", MARKET],
  ["harbor-warehouse", HARBOR],
  ["clockwork-workshop", WORKSHOP],
  ["archive-tower", ARCHIVE],
  ["signal-lighthouse", LIGHTHOUSE],
  ["windmill-works", WINDMILLS],
  ["hedge-maze", MAZE],
  ["observatory", OBSERVATORY],
];

/** Shortest ground distance from a disc's edge to a rectangle (0 when they touch, negative when they overlap). */
function discGap(disc: { x: number; z: number; radius: number }, rect: { west: number; east: number; north: number; south: number }): number {
  const dx = Math.max(rect.west - disc.x, 0, disc.x - rect.east);
  const dz = Math.max(rect.north - disc.z, 0, disc.z - rect.south);
  return Math.hypot(dx, dz) - disc.radius;
}

describe("the shared island base (every island reuses the Home Farm pattern)", () => {
  it("is an 18 x 16 m plateau whose 12 x 8 field socket fits with a 1 m clearance", () => {
    expect([PLATEAU.width, PLATEAU.depth]).toEqual([18, 16]);
    expect(ISLAND_FIELD.plot).toEqual({ width: 12, height: 8 });
    const plateau = rectBounds(PLATEAU_RECT);
    const clear = rectBounds(FIELD_CLEAR_RECT);
    expect(clear.west).toBeGreaterThanOrEqual(plateau.west);
    expect(clear.east).toBeLessThanOrEqual(plateau.east);
    expect(clear.north).toBeGreaterThanOrEqual(plateau.north);
    expect(clear.south).toBeLessThanOrEqual(plateau.south);
    expect(FIELD_CLEAR_RECT).toEqual({ ...ISLAND_FIELD_RECT, width: 14, depth: 10 });
  });

  it("puts Bossy's pad against tile (0, 0): touching it, never on the field", () => {
    const origin = tileCenter(ISLAND_FIELD, { x: 0, y: 0 });
    const tile = { west: origin.x - 0.5, east: origin.x + 0.5, north: origin.z - 0.5, south: origin.z + 0.5 };
    expect(discGap(BOSSY_PAD, tile)).toBeCloseTo(0, 9);
    expect(BOSSY_PAD.x + BOSSY_PAD.radius).toBeLessThanOrEqual(rectBounds(ISLAND_FIELD_RECT).west);
    expect([BRASS_POST.x, BRASS_POST.z]).toEqual([ISLAND_FIELD.originX, ISLAND_FIELD.originZ]);
  });

  it("is the field Home Farm already uses", () => {
    expect(HOME_FIELD).toBe(ISLAND_FIELD);
  });
});

describe("footprint geometry", () => {
  const rect = { centerX: 0, centerZ: 0, width: 4, depth: 2 };

  it("counts touching as clear and any shared area as overlap", () => {
    const touching: Footprint = { kind: "rect", x: 3, z: 0, width: 2, depth: 2, height: 1 };
    const sharing: Footprint = { kind: "rect", x: 2.9, z: 0, width: 2, depth: 2, height: 1 };
    expect(footprintOverlaps(touching, rect)).toBe(false);
    expect(footprintOverlaps(sharing, rect)).toBe(true);
    expect(footprintOverlaps({ kind: "circle", x: 0, z: 2, radius: 1, height: 1 }, rect)).toBe(false);
    expect(footprintOverlaps({ kind: "circle", x: 2.5, z: 1.5, radius: 0.8, height: 1 }, rect)).toBe(true);
    expect(footprintOverlaps({ kind: "circle", x: 2.5, z: 1.5, radius: 0.7, height: 1 }, rect)).toBe(false);
  });

  it("tells whether a footprint stays inside a rectangle", () => {
    expect(footprintInside({ kind: "circle", x: 1, z: 0, radius: 1, height: 1 }, rect)).toBe(true);
    expect(footprintInside({ kind: "circle", x: 1.5, z: 0, radius: 1, height: 1 }, rect)).toBe(false);
    expect(footprintBounds({ kind: "rect", x: 1, z: -1, width: 2, depth: 4, height: 1 })).toEqual({ west: 0, east: 2, north: -3, south: 1 });
  });
});

describe.each(NEW_ISLANDS)("%s landmark layout", (_id, footprints) => {
  it("has a landmark, all of it on the plateau", () => {
    expect(footprints.length).toBeGreaterThan(0);
    for (const footprint of footprints) expect(footprintInside(footprint, PLATEAU_RECT), JSON.stringify(footprint)).toBe(true);
  });

  it("keeps every footprint off the field plus its 1 m border", () => {
    for (const footprint of footprints) expect(footprintOverlaps(footprint, FIELD_CLEAR_RECT), JSON.stringify(footprint)).toBe(false);
  });

  it("stands anything taller than 1.2 m north of the field, behind it from the default camera", () => {
    const clearNorth = rectBounds(FIELD_CLEAR_RECT).north;
    for (const footprint of footprints) {
      if (footprint.height <= LOW_LANDMARK_M) continue;
      expect(footprintBounds(footprint).south, JSON.stringify(footprint)).toBeLessThanOrEqual(clearNorth);
    }
  });
});
