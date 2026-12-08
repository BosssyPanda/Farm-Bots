// @vitest-environment node
import { Box3, type BufferGeometry } from "three";
import { describe, expect, it } from "vitest";
import { BOSSY_HEIGHT_M, PANDA_PARTS, buildPandaGeometry } from "@/components/world/bossy/pandaGeometry";

const triangles = (geometry: BufferGeometry): number =>
  (geometry.index === null ? geometry.getAttribute("position").count : geometry.index.count) / 3;

describe("buildPandaGeometry (v1 buildPanda, ported as a placeholder)", () => {
  const panda = buildPandaGeometry();
  const parts = PANDA_PARTS.map((part) => panda[part]);

  it("merges the body into one geometry per material: white fur, black fur, eyes and nose, hat", () => {
    expect(PANDA_PARTS).toEqual(["white", "black", "dark", "hat"]);
    for (const geometry of parts) expect(triangles(geometry)).toBeGreaterThan(0);
  });

  it("stands about 1.1 m tall with its feet at y = 0, centred on x", () => {
    const bounds = new Box3();
    for (const geometry of parts) {
      geometry.computeBoundingBox();
      if (geometry.boundingBox === null) throw new Error("no bounding box");
      bounds.union(geometry.boundingBox);
    }
    expect(BOSSY_HEIGHT_M).toBe(1.1);
    expect(bounds.max.y - bounds.min.y).toBeCloseTo(BOSSY_HEIGHT_M, 6);
    expect(bounds.min.y).toBeCloseTo(0, 6);
    expect(Math.abs(bounds.max.x + bounds.min.x) / 2).toBeLessThan(0.01);
  });

  it("stays under the 12k triangle budget for Bossy", () => {
    const total = parts.reduce((sum, geometry) => sum + triangles(geometry), 0);
    expect(total).toBeLessThan(12_000);
  });
});
