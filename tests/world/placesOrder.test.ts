// @vitest-environment node
// The first 12 places (open from the start) were chosen by ray tests against the real island (see decor/index.mjs): every one of them is
// seen from the map's camera and from the shop's placing camera, none lies on a path, the field, a building or in water. This pins the
// order and the sizes: the fixture holds the slots the ray tests confirmed.
import { describe, expect, it } from "vitest";
import sight from "./fixtures/placeSight.json";
import { PLACES } from "@/components/world/blocky/decor/index.mjs";

const BLOCK = 0.5;
const apart = (a: { x: number; y: number; w: number; d: number }, b: { x: number; y: number; w: number; d: number }): number => {
  const gapX = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w), 0);
  const gapZ = Math.max(b.y - (a.y + a.d), a.y - (b.y + b.d), 0);
  return Math.hypot(gapX, gapZ) * BLOCK;
};

describe("the places that are offered", () => {
  it("are all places the ray tests saw from the placing camera, at least 24 of them, the first 12 among them; every other place is hidden", () => {
    const seen = new Set<number>(sight.seenFromPlacingCamera);
    const offered = PLACES.filter((place) => (place as { hidden?: boolean }).hidden !== true);
    expect(offered.map((place) => place.slot).sort((a, b) => a - b)).toEqual([...seen].sort((a, b) => a - b));
    expect(offered.length).toBeGreaterThanOrEqual(24);
    expect(PLACES.slice(0, 12).every((place) => seen.has(place.slot))).toBe(true);
  });
});

describe("the first 12 places", () => {
  const first = PLACES.slice(0, 12);

  it("are the ones the ray tests saw from both cameras", () => {
    const seen = new Set<number>(sight.seenFromBoth);
    expect(first.filter((place) => !seen.has(place.slot)).map((place) => place.slot)).toEqual(sight.notVerified);
  });

  it("put at least 5 on the front lawn, are all 6x4, and keep at least 0.5 m apart", () => {
    expect(first.filter((place) => sight.front.includes(place.slot))).toHaveLength(sight.front.length);
    expect(sight.front.length).toBeGreaterThanOrEqual(5);
    expect(first.every((place) => place.w === 6 && place.d === 4)).toBe(true);
    for (let i = 0; i < first.length; i += 1) for (let j = i + 1; j < first.length; j += 1) expect(apart(first[i]!, first[j]!)).toBeGreaterThanOrEqual(0.5);
  });

  it("no place of the 60 touches the field, its fence or a machine's strip (x -8.5 to 9 m, z -1.5 to 10.5 m)", () => {
    const bad = PLACES.filter((place) => !(place.x * BLOCK + place.w * BLOCK <= -8.5 || place.x * BLOCK >= 9 || place.y * BLOCK + place.d * BLOCK <= -1.5 || place.y * BLOCK >= 10.5));
    expect(bad.map((place) => place.slot)).toEqual([]);
  });

  it("are followed by places that never grow: sizes shrink towards the end, 60 in all", () => {
    expect(PLACES).toHaveLength(60);
    PLACES.forEach((place, i) => expect(place.slot).toBe(i));
    const area = PLACES.map((place) => place.w * place.d);
    expect([...area].sort((a, b) => b - a)).toEqual(area);
  });
});
