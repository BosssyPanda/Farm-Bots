// @vitest-environment node
import { describe, expect, it } from "vitest";
import { SUN, sunPosition } from "@/components/world/scene/light";

describe("sunPosition", () => {
  it("puts the sun in the north-west (x west, z north) at its elevation and distance", () => {
    const { x, y, z } = sunPosition(20, 40);
    expect(x).toBeLessThan(0);
    expect(z).toBeLessThan(0);
    expect(x).toBeCloseTo(z, 9);
    expect(Math.hypot(x, y, z)).toBeCloseTo(40, 9);
    expect((Math.atan2(y, Math.hypot(x, z)) * 180) / Math.PI).toBeCloseTo(20, 9);
  });

  it("matches the brief: #FFD27A at about 3.0, 20 degrees up", () => {
    expect(SUN.color).toBe("#FFD27A");
    expect(SUN.intensity).toBe(3);
    expect(SUN.elevationDeg).toBe(20);
  });
});
