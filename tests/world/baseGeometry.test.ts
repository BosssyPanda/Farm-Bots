// @vitest-environment node
import { Box3, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { buildGableRoofGeometry, buildKeelGeometry, buildPlateauGeometry } from "@/components/world/islands/base/baseGeometry";
import { KEEL, PLATEAU } from "@/components/world/islands/base/layout";

/** Positions are stored as float32, so values like 0.9 or 4.6 come back within about 1e-7 of themselves. */
function bounds(geometry: ReturnType<typeof buildKeelGeometry>): { min: Vector3; max: Vector3 } {
  geometry.computeBoundingBox();
  const box = geometry.boundingBox ?? new Box3();
  return { min: box.min, max: box.max };
}

describe("island base geometry (shared by island scenes and the World Map)", () => {
  it("builds the plateau as an 18 x 16 m grass slab whose top is the ground, y = 0", () => {
    const { min, max } = bounds(buildPlateauGeometry());
    expect([min.x, max.x, min.z, max.z]).toEqual([-PLATEAU.width / 2, PLATEAU.width / 2, -PLATEAU.depth / 2, PLATEAU.depth / 2]);
    expect(max.y).toBeCloseTo(0, 9);
    expect(min.y).toBeCloseTo(-PLATEAU.thickness, 9);
  });

  it("hangs the keel under the slab: full plateau size at the top, tapered to 12 % at the bottom", () => {
    const geometry = buildKeelGeometry();
    const { min, max } = bounds(geometry);
    expect(max.x).toBeCloseTo(PLATEAU.width / 2, 6);
    expect(max.z).toBeCloseTo(PLATEAU.depth / 2, 6);
    expect(max.y).toBeCloseTo(-PLATEAU.thickness, 9);
    expect(min.y).toBeCloseTo(-PLATEAU.thickness - KEEL.depth, 9);
    const positions = geometry.getAttribute("position");
    let bottomHalfWidth = 0;
    for (let vertex = 0; vertex < positions.count; vertex += 1) {
      if (Math.abs(positions.getY(vertex) - min.y) < 1e-9) bottomHalfWidth = Math.max(bottomHalfWidth, Math.abs(positions.getX(vertex)));
    }
    expect(bottomHalfWidth).toBeCloseTo((PLATEAU.width / 2) * KEEL.bottomScale, 6);
  });

  it("builds a gable roof as a prism: ridge along x, eaves at y = 0, apex at the given height", () => {
    const { min, max } = bounds(buildGableRoofGeometry(9.2, 1.8, 1));
    expect(min.x).toBeCloseTo(-4.6, 6);
    expect(max.x).toBeCloseTo(4.6, 6);
    expect(min.y).toBeCloseTo(0, 9);
    expect(max.y).toBeCloseTo(1, 9);
    expect(min.z).toBeCloseTo(-0.9, 6);
    expect(max.z).toBeCloseTo(0.9, 6);
  });
});
