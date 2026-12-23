// @vitest-environment node
// The harvest's show in a running world (components/world/blocky/farm/harvestShow.mjs): what flies, where it lands, when the sign counts.
import { describe, expect, it } from "vitest";
import type { FxBox } from "@/components/world/blocky/farm/harvestFx.mjs";
import { STYLES } from "@/components/world/blocky/farm/harvestFx.mjs";
import { createHarvestShow, STREAK_GAP } from "@/components/world/blocky/farm/harvestShow.mjs";

const HEAD = [0, 2.2, 0] as const;
const FACING = { x: 0, y: 0, z: 0, w: 1 };
const DT = 1 / 60;

function stage(style: (typeof STYLES)[number], reduced = false) {
  const landed: boolean[] = [];
  const tones: number[] = [];
  let boxes: readonly FxBox[] = [];
  let most = 0;
  const show = createHarvestShow({
    style,
    cartZ: 9.7,
    reduced,
    draw: (next) => {
      boxes = [...next];
      most = Math.max(most, next.length);
    },
    onLand: (golden) => landed.push(golden),
    onTone: (streak) => tones.push(streak),
  });
  const run = (seconds: number): boolean => {
    let moving = false;
    for (let t = 0; t < seconds; t += DT) moving = show.update(DT, HEAD, FACING);
    return moving;
  };
  return { show, run, landed, tones, now: () => boxes, most: () => most };
}

describe.each(STYLES)("the harvest's show, %s", (style) => {
  it("lets every crop land exactly once, and the sign counts only then", () => {
    const { show, run, landed } = stage(style);
    for (let x = 0; x < 8; x += 1) {
      show.harvest({ x: -5.5 + x, z: 6.5, crop: "WHEAT", golden: x === 5 });
      show.update(DT, HEAD, FACING);
      expect(landed.length).toBeLessThanOrEqual(x);
      run(0.6);
    }
    run(3);
    expect(landed).toHaveLength(8);
    expect(landed.filter(Boolean)).toHaveLength(1);
    expect(show.load).toBe(8);
  });

  it("brings the crop into the cart, wherever the cart has rolled to", () => {
    const { show, run, landed, now } = stage(style);
    show.harvest({ x: -5.5, z: 2.5, crop: "PUMPKIN" });
    run(0.3);
    show.harvest({ x: 3.5, z: 2.5, crop: "PUMPKIN" });
    let last: readonly FxBox[] = [];
    for (let i = 0; i < 400 && landed.length === 0; i += 1) {
      last = now();
      show.update(DT, HEAD, FACING);
    }
    expect(landed).toHaveLength(1);
    const cart = show.cartX ?? Number.NaN;
    expect(Math.min(...last.map((box) => Math.hypot(box.x - cart, box.z - 9.7)))).toBeLessThan(0.8);
  });

  it("counts harvests in a row, starts again after a pause, and gives the tone its step", () => {
    const { show, run, tones } = stage(style);
    show.harvest({ x: 0, z: 2, crop: "WHEAT" });
    run(0.6);
    show.harvest({ x: 1, z: 2, crop: "WHEAT" });
    run(0.6);
    show.harvest({ x: 2, z: 2, crop: "WHEAT" });
    run(STREAK_GAP + 0.3);
    show.harvest({ x: 3, z: 2, crop: "WHEAT" });
    expect(tones).toEqual([1, 2, 3, 1]);
  });

  it("comes to rest: nothing moves any more and the cart stands with its load; a new run starts with an empty cart", () => {
    const { show, run, now } = stage(style);
    show.harvest({ x: 0, z: 2, crop: "CORN" });
    expect(run(4)).toBe(false);
    expect(now().length).toBeGreaterThan(0);
    show.settle();
    expect(show.load).toBe(1);
    show.harvest({ x: 1, z: 2, crop: "CORN" });
    expect(show.load).toBe(0);
    show.clear();
    expect(show.cartX).toBeNull();
    expect(now()).toHaveLength(0);
    expect(show.update(DT, HEAD, FACING)).toBe(false);
  });

  it("stays within the cubes the pool has, with a whole 12 x 8 field picked at 4 times the speed", () => {
    const { show, run, landed, most } = stage(style);
    for (let i = 0; i < 96; i += 1) {
      show.harvest({ x: -5.5 + (i % 12), z: 1.5 + Math.floor(i / 12), crop: "SUNFLOWER", golden: i === 40 });
      run(0.1 * 2);
    }
    run(4);
    expect(landed).toHaveLength(96);
    expect(most()).toBeLessThanOrEqual(900);
  });

  it("with motion turned down nothing flies: the crop is in the cart at once and the sign counts", () => {
    const { show, run, landed, now } = stage(style, true);
    show.harvest({ x: 4.5, z: 2.5, crop: "WHEAT", golden: true });
    show.update(DT, HEAD, FACING);
    const cart = show.cartX ?? Number.NaN;
    expect(cart).toBe(4.5);
    for (const box of now()) expect(Math.abs(box.z - 9.7)).toBeLessThan(1);
    run(0.2);
    expect(landed).toEqual([true]);
  });
});
