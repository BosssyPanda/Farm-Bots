// @vitest-environment node
import { describe, expect, it } from "vitest";
import { buildIsland } from "@/components/world/blocky/island.mjs";
import type { MeshArrays } from "@/components/world/blocky/voxels-core.mjs";
import { tileCenter } from "@/components/world/cursor/pick";
import { fieldPadLayout, meshFieldPad } from "@/components/world/host/fieldPad";
import { buildHomeFarm } from "@/components/world/islands/home-farm/blockyBuild";
import { HOME_FARM_SCENE } from "@/components/world/islands/home-farm/blockyScene";

const SITE_FIELD = { bx0: -12, bz0: 2, cols: 12, rows: 8, y: 0 };

/** One key per quad: its 4 corners, colours and shading, so two meshes compare as sets of faces. */
function quadKeys(arrays: MeshArrays, keep: (corner: readonly number[]) => boolean = () => true): string[] {
  const keys: string[] = [];
  for (let q = 0; q < arrays.positions.length / 12; q += 1) {
    if (arrays.normals[q * 12 + 1] !== 1) continue;
    const corners = Array.from(arrays.positions.subarray(q * 12, q * 12 + 12));
    if (!keep(corners)) continue;
    keys.push(JSON.stringify([corners, Array.from(arrays.colors.subarray(q * 12, q * 12 + 12)), Array.from(arrays.data.subarray(q * 16, q * 16 + 16))]));
  }
  return keys.sort();
}

describe("fieldPadLayout: the run's plot, tilled from the fence's north-west corner", () => {
  it("places harvest-til-done's 8 x 3 plot in blocks for the crop field and in metres for picking and the bus", () => {
    const layout = fieldPadLayout(SITE_FIELD, { width: 8, height: 3 });
    expect(layout.cropField).toEqual({ bx0: -12, bz0: 2, cols: 8, rows: 3, y: 0 });
    expect(layout.placement).toEqual({ originX: -6, originZ: 1, plot: { width: 8, height: 3 } });
    expect(layout.ctxField).toEqual({ x0: -6, z0: 1, cols: 8, rows: 3 });
    expect(layout.soil).toEqual({ x0: -12, z0: 2, x1: 3, z1: 7 });
    expect(layout.soilCells).toBe(96);
    expect(tileCenter(layout.placement, { x: 0, y: 0 })).toEqual({ x: -5.5, z: 1.5 });
  });

  it("tills the whole fenced field for a 12 x 8 plot: the 384 cells D2 turned to grass", () => {
    const layout = fieldPadLayout(SITE_FIELD, { width: 12, height: 8 });
    expect([layout.soil, layout.soilCells]).toEqual([{ x0: -12, z0: 2, x1: 11, z1: 17 }, 384]);
    expect(fieldPadLayout(SITE_FIELD, { width: 7, height: 1 }).soil).toEqual({ x0: -12, z0: 2, x1: 1, z1: 3 });
  });

  it("refuses plots the fence cannot hold, or that are not whole tiles", () => {
    for (const plot of [{ width: 13, height: 8 }, { width: 12, height: 9 }, { width: 0, height: 1 }, { width: 2.5, height: 1 }]) {
      expect(() => fieldPadLayout(SITE_FIELD, plot)).toThrow(RangeError);
    }
  });
});

describe("meshFieldPad: the plot's soil as its own small chunk (real island, look-samples commit 6362a5d)", () => {
  const { fieldLayer } = buildHomeFarm(HOME_FARM_SCENE.seed).site;
  const sampleField = buildIsland(HOME_FARM_SCENE.seed).mesh.solid.toArrays();
  const surfaceY = fieldLayer.topY + 1;
  const inField = (corners: readonly number[]): boolean =>
    corners.every((v, i) => (i % 3 === 1 ? v === surfaceY : i % 3 === 0 ? v >= -12 && v <= 12 : v >= 2 && v <= 18));

  it("draws only the soil's top faces, one per block of the plot", () => {
    const pad = meshFieldPad(fieldPadLayout(SITE_FIELD, { width: 8, height: 3 }), fieldLayer);
    expect(pad.positions.length / 12).toBe(96);
    expect(pad.index.length).toBe(96 * 6);
    expect(quadKeys(pad)).toHaveLength(96);
  });

  it("matches the sample's own soil face for face, colour, corner shade and lantern light, for the full field", () => {
    const pad = meshFieldPad(fieldPadLayout(SITE_FIELD, { width: 12, height: 8 }), fieldLayer);
    const sample = quadKeys(sampleField, inField);
    expect(sample).toHaveLength(384);
    expect(quadKeys(pad)).toEqual(sample);
  });

  it("is a subset of those faces for a smaller plot", () => {
    const pad = quadKeys(meshFieldPad(fieldPadLayout(SITE_FIELD, { width: 7, height: 1 }), fieldLayer));
    const sample = new Set(quadKeys(sampleField, inField));
    expect(pad.every((key) => sample.has(key))).toBe(true);
  });
});
