// @vitest-environment node
import { Color } from "three";
import { describe, expect, it } from "vitest";
import { buildSkyDomeGeometry } from "@/components/world/scene/skyDome";

const TOP = "#8FB8DE";
const HORIZON = "#F4D9B0";

function colourAt(geometry: ReturnType<typeof buildSkyDomeGeometry>, index: number): [number, number, number] {
  const colours = geometry.getAttribute("color");
  return [colours.getX(index), colours.getY(index), colours.getZ(index)];
}

describe("buildSkyDomeGeometry", () => {
  const radius = 100;
  const geometry = buildSkyDomeGeometry(radius, TOP, HORIZON);
  const positions = geometry.getAttribute("position");

  it("is the top colour straight up and the horizon colour at and below the horizon", () => {
    const top = new Color(TOP);
    const horizon = new Color(HORIZON);
    for (let index = 0; index < positions.count; index += 1) {
      const y = positions.getY(index);
      const expected = Math.abs(y - radius) < 1e-6 ? top : y <= 1e-6 ? horizon : null;
      if (expected === null) continue;
      // Stored as Float32, so compare to 6 decimals.
      colourAt(geometry, index).forEach((channel, i) => expect(channel).toBeCloseTo(expected.toArray()[i], 6));
    }
  });

  it("has one colour per vertex", () => {
    expect(geometry.getAttribute("color").count).toBe(positions.count);
  });
});
