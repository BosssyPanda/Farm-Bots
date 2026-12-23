// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MAX_BOXES_PER_HARVEST, REDUCED_LAND, STYLES, harvestFx, streakBoxes } from "@/components/world/blocky/farm/harvestFx.mjs";

const base = { from: [-5.5, 6.5] as const, cart: [-5.5, 9.7] as const, crop: "CORN", streak: 5 };

describe("harvestFx (the harvest's reward, pure maths)", () => {
  for (const style of STYLES) {
    it(`${style}: deterministic, bounded, lands, and nothing is left after the duration`, () => {
      for (const golden of [false, true]) {
        const a = harvestFx({ ...base, style, t: 0.5, golden });
        const b = harvestFx({ ...base, style, t: 0.5, golden });
        expect(a).toEqual(b);
        let most = 0;
        for (let t = 0; t < 3; t += 1 / 60) most = Math.max(most, harvestFx({ ...base, style, t, golden }).boxes.length);
        expect(most).toBeGreaterThan(0);
        expect(most).toBeLessThanOrEqual(MAX_BOXES_PER_HARVEST);
        const end = harvestFx({ ...base, style, t: a.duration + 0.5, golden });
        expect(end.boxes.length).toBe(0);
        expect(a.landAt).toBeGreaterThan(0.2);
        expect(a.landAt).toBeLessThan(2);
      }
    });
    it(`${style}: reduced motion draws no flight and counts after ${REDUCED_LAND} s`, () => {
      for (const t of [0, 0.3, 1]) {
        const r = harvestFx({ ...base, style, t, golden: true, reduced: true });
        expect(r.boxes).toEqual([]);
        expect(r.landAt).toBe(REDUCED_LAND);
        expect(r.cartDy).toBe(0);
        expect(r.hop).toBe(0);
      }
    });
  }
  it("a golden crop hangs longer in the air than a plain one (bouncy)", () => {
    expect(harvestFx({ ...base, style: "bouncy", t: 0, golden: true }).landAt).toBeGreaterThan(harvestFx({ ...base, style: "bouncy", t: 0 }).landAt);
  });
  it("homes in on the cart now: at landing the crop is in the box wherever the cart has rolled", () => {
    for (const style of STYLES) {
      const r = harvestFx({ ...base, style, t: 0 });
      const cart = [-3.5, 9.7] as const;
      const end = harvestFx({ ...base, style, t: r.landAt, cart });
      expect(end.landAt).toBeCloseTo(r.landAt, 5);
    }
  });
  it("the thump stays where it landed", () => {
    const a = harvestFx({ ...base, style: "bouncy", t: 1.4, cart: [-3, 9.7], landed: [-5.5, 9.7] });
    const b = harvestFx({ ...base, style: "bouncy", t: 1.4, cart: [-5.5, 9.7], landed: [-5.5, 9.7] });
    expect(a.boxes.filter((x) => x.hex === 0xd8c39a)).toEqual(b.boxes.filter((x) => x.hex === 0xd8c39a));
  });
  it("the streak number is clear of the head: from 2, turned to the camera, 12 still fits", () => {
    expect(streakBoxes(1, [0, 1.7, 0], 0)).toEqual([]);
    const q: [number, number, number, number] = [-0.4, 0, 0, Math.sqrt(1 - 0.16)];
    const boxes = streakBoxes(12, [0, 1.7, 0], 0, "bouncy", q);
    expect(boxes.length).toBeGreaterThan(20);
    expect(Math.min(...boxes.map((b) => b.y))).toBeGreaterThan(2.4);
  });
});
