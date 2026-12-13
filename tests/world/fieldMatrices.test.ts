// @vitest-environment node
import { Matrix4, Quaternion, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { cropSlotMatrix, slotTile, soilSlotMatrix } from "@/components/world/field/fieldMatrices";
import { HOME_FIELD, SOIL_HEIGHT_M } from "@/components/world/islands/home-farm/layout";

function decompose(matrix: Matrix4): { position: Vector3; scale: Vector3 } {
  const position = new Vector3();
  const scale = new Vector3();
  matrix.decompose(position, new Quaternion(), scale);
  return { position, scale };
}

describe("slotTile", () => {
  it("reads slots row by row: slot = y * width + x", () => {
    expect(slotTile(HOME_FIELD.plot, 0)).toEqual({ x: 0, y: 0 });
    expect(slotTile(HOME_FIELD.plot, 13)).toEqual({ x: 1, y: 1 });
    expect(slotTile(HOME_FIELD.plot, 95)).toEqual({ x: 11, y: 7 });
  });

  it("rejects slots outside the field", () => {
    expect(() => slotTile(HOME_FIELD.plot, 96)).toThrow(RangeError);
    expect(() => slotTile(HOME_FIELD.plot, -1)).toThrow(RangeError);
    expect(() => slotTile(HOME_FIELD.plot, 1.5)).toThrow(RangeError);
  });
});

describe("cropSlotMatrix", () => {
  it("stands the crop on the soil at its tile's centre, scaled by growth", () => {
    const { position, scale } = decompose(cropSlotMatrix(new Matrix4(), HOME_FIELD, 13, 0.5));
    expect(position.toArray()).toEqual([-4, SOIL_HEIGHT_M, -3.5]);
    expect(scale.toArray()).toEqual([0.5, 0.5, 0.5]);
  });

  it("collapses an empty slot to nothing", () => {
    expect(cropSlotMatrix(new Matrix4(), HOME_FIELD, 0, 0).determinant()).toBe(0);
  });
});

describe("soilSlotMatrix", () => {
  it("puts a soil slab on its tile with its top at the soil height", () => {
    const { position } = decompose(soilSlotMatrix(new Matrix4(), HOME_FIELD, 0));
    expect(position.toArray()).toEqual([-5, SOIL_HEIGHT_M / 2, -4.5]);
  });
});
