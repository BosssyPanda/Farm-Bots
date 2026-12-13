// @vitest-environment node
import { describe, expect, it } from "vitest";
import { B, VoxelWorld, bakeLight } from "@/components/world/blocky/grid.mjs";

describe("VoxelWorld", () => {
  const world = new VoxelWorld([-3, -2, -4], [4, 5, 6]);

  it("sizes from the inclusive bounds", () => {
    expect([world.nx, world.ny, world.nz]).toEqual([8, 8, 11]);
    expect(world.cells).toHaveLength(8 * 8 * 11);
  });

  it("answers inside() on both edges and just outside", () => {
    expect(world.inside(-3, -2, -4)).toBe(true);
    expect(world.inside(4, 5, 6)).toBe(true);
    expect(world.inside(-4, 0, 0)).toBe(false);
    expect(world.inside(5, 0, 0)).toBe(false);
    expect(world.inside(0, 6, 0)).toBe(false);
    expect(world.inside(0, 0, 7)).toBe(false);
  });

  it("indexes x fastest, then z, then y", () => {
    expect(world.index(-3, -2, -4)).toBe(0);
    expect(world.index(-2, -2, -4)).toBe(1);
    expect(world.index(-3, -2, -3)).toBe(world.nx);
    expect(world.index(-3, -1, -4)).toBe(world.nx * world.nz);
    expect(world.index(4, 5, 6)).toBe(world.cells.length - 1);
  });

  it("reads 0 outside and ignores writes outside", () => {
    world.set(1, 1, 1, B.stone);
    expect(world.get(1, 1, 1)).toBe(B.stone);
    world.set(99, 0, 0, B.stone);
    expect(world.get(99, 0, 0)).toBe(0);
    expect(world.cells.filter((c) => c !== 0)).toHaveLength(1);
  });
});

describe("bakeLight", () => {
  const lit = (size: number): VoxelWorld => new VoxelWorld([-size, -size, -size], [size, size, size]);

  it("falls by 1 per block from one lantern", () => {
    const w = lit(20);
    w.set(0, 0, 0, B.lantern);
    bakeLight(w);
    // The lantern is warm 14: its open neighbours get 13, then 12, ...
    expect(w.warm[w.index(1, 0, 0)]).toBe(13);
    expect(w.warm[w.index(2, 0, 0)]).toBe(12);
    expect(w.warm[w.index(0, 3, 0)]).toBe(11);
    expect(w.warm[w.index(0, 0, -5)]).toBe(9);
    expect(w.warm[w.index(13, 0, 0)]).toBe(1);
    expect(w.warm[w.index(14, 0, 0)]).toBe(0);
    expect(w.cool.every((v) => v === 0)).toBe(true);
  });

  it("stops at opaque blocks", () => {
    const w = lit(8);
    w.set(0, 0, 0, B.lantern);
    for (let y = -8; y <= 8; y++) for (let z = -8; z <= 8; z++) w.set(3, y, z, B.stone);
    bakeLight(w);
    expect(w.warm[w.index(2, 0, 0)]).toBe(12);
    expect(w.warm[w.index(3, 0, 0)]).toBe(0);
    expect(w.warm[w.index(4, 0, 0)]).toBe(0);
    expect(w.warm[w.index(7, 4, 4)]).toBe(0);
  });
});
