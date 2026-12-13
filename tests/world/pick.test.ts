// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  moveTileCursor,
  placementRect,
  tileCenter,
  worldPointToTile,
  type FieldPlacement,
} from "@/components/world/cursor/pick";
import { FREE_PLOT } from "@/lib/sim/types";

const PLACEMENT: FieldPlacement = { originX: -5.5, originZ: -5, plot: FREE_PLOT };

describe("worldPointToTile", () => {
  it("maps the field's north-west corner to tile (0, 0) and its far corner to (11, 7)", () => {
    expect(worldPointToTile(PLACEMENT, -5.5, -5)).toEqual({ x: 0, y: 0 });
    expect(worldPointToTile(PLACEMENT, -5.5 + 11.99, -5 + 7.99)).toEqual({ x: 11, y: 7 });
  });

  it("runs x east and y south", () => {
    expect(worldPointToTile(PLACEMENT, -5.5 + 3.4, -5 + 2.6)).toEqual({ x: 3, y: 2 });
  });

  it("gives null outside the field, edges included on the east and south", () => {
    expect(worldPointToTile(PLACEMENT, -5.51, -4)).toBeNull();
    expect(worldPointToTile(PLACEMENT, -5.5 + 12, -4)).toBeNull();
    expect(worldPointToTile(PLACEMENT, 0, -5.01)).toBeNull();
    expect(worldPointToTile(PLACEMENT, 0, -5 + 8)).toBeNull();
  });

  it("rejects points that are not finite", () => {
    expect(() => worldPointToTile(PLACEMENT, Number.NaN, 0)).toThrow(RangeError);
    expect(() => worldPointToTile(PLACEMENT, 0, Number.POSITIVE_INFINITY)).toThrow(RangeError);
  });

  it("finds every tile again from its centre", () => {
    for (let y = 0; y < FREE_PLOT.height; y += 1) {
      for (let x = 0; x < FREE_PLOT.width; x += 1) {
        const centre = tileCenter(PLACEMENT, { x, y });
        expect(worldPointToTile(PLACEMENT, centre.x, centre.z)).toEqual({ x, y });
      }
    }
    expect(tileCenter(PLACEMENT, { x: 0, y: 0 })).toEqual({ x: -5, z: -4.5 });
  });
});

describe("moveTileCursor", () => {
  it("starts at tile (0, 0) whatever the first key", () => {
    expect(moveTileCursor(FREE_PLOT, null, "ArrowRight")).toEqual({ x: 0, y: 0 });
    expect(moveTileCursor(FREE_PLOT, null, "ArrowUp")).toEqual({ x: 0, y: 0 });
  });

  it("moves one tile per key: up is north (y - 1), right is east (x + 1)", () => {
    expect(moveTileCursor(FREE_PLOT, { x: 3, y: 2 }, "ArrowUp")).toEqual({ x: 3, y: 1 });
    expect(moveTileCursor(FREE_PLOT, { x: 3, y: 2 }, "ArrowDown")).toEqual({ x: 3, y: 3 });
    expect(moveTileCursor(FREE_PLOT, { x: 3, y: 2 }, "ArrowLeft")).toEqual({ x: 2, y: 2 });
    expect(moveTileCursor(FREE_PLOT, { x: 3, y: 2 }, "ArrowRight")).toEqual({ x: 4, y: 2 });
  });

  it("stays inside the field at its edges", () => {
    expect(moveTileCursor(FREE_PLOT, { x: 0, y: 0 }, "ArrowLeft")).toEqual({ x: 0, y: 0 });
    expect(moveTileCursor(FREE_PLOT, { x: 0, y: 0 }, "ArrowUp")).toEqual({ x: 0, y: 0 });
    expect(moveTileCursor(FREE_PLOT, { x: 11, y: 7 }, "ArrowRight")).toEqual({ x: 11, y: 7 });
    expect(moveTileCursor(FREE_PLOT, { x: 11, y: 7 }, "ArrowDown")).toEqual({ x: 11, y: 7 });
  });

  it("brings a cursor left outside a smaller field back inside", () => {
    expect(moveTileCursor({ width: 4, height: 3 }, { x: 9, y: 6 }, "ArrowLeft")).toEqual({ x: 3, y: 2 });
  });
});

describe("placementRect", () => {
  it("is the field's ground rectangle: centre and size in metres", () => {
    expect(placementRect({ originX: -5.5, originZ: -5, plot: FREE_PLOT })).toEqual({
      centerX: 0.5,
      centerZ: -1,
      width: 12,
      depth: 8,
    });
  });
});
