// @vitest-environment node
import { describe, expect, it } from "vitest";
import { LIFT_MAX_STEP_S, LIFT_SETTLED_M, MAP_LIFT_M, liftGoal, stepLift } from "@/components/world/map/mapLift";

const FRAME_S = 1 / 60;

describe("the highlighted island's lift on the World Map", () => {
  it("lifts only the highlighted island, by 0.6 m", () => {
    expect(MAP_LIFT_M).toBe(0.6);
    expect(liftGoal("archive-tower", "archive-tower")).toBe(MAP_LIFT_M);
    expect(liftGoal("archive-tower", "observatory")).toBe(0);
    expect(liftGoal("archive-tower", null)).toBe(0);
  });

  it("damps toward the goal frame by frame, then settles exactly on it", () => {
    let height = 0;
    let frames = 0;
    let moving = true;
    while (moving) {
      const step = stepLift(height, MAP_LIFT_M, FRAME_S, false);
      expect(step.height).toBeGreaterThan(height);
      expect(step.height).toBeLessThanOrEqual(MAP_LIFT_M);
      height = step.height;
      moving = step.moving;
      frames += 1;
      expect(frames).toBeLessThan(120);
    }
    expect(height).toBe(MAP_LIFT_M);
    expect(frames).toBeGreaterThan(10);
  });

  it("is instant under reduced motion", () => {
    expect(stepLift(0, MAP_LIFT_M, FRAME_S, true)).toEqual({ height: MAP_LIFT_M, moving: false });
    expect(stepLift(MAP_LIFT_M, 0, FRAME_S, true)).toEqual({ height: 0, moving: false });
  });

  it("does not jump after an idle stretch: one long frame moves at most one capped step", () => {
    const long = stepLift(0, MAP_LIFT_M, 5, false);
    const capped = stepLift(0, MAP_LIFT_M, LIFT_MAX_STEP_S, false);
    expect(long).toEqual(capped);
    expect(long.moving).toBe(true);
  });

  it("reports rest when already within the settle distance", () => {
    expect(stepLift(MAP_LIFT_M - LIFT_SETTLED_M / 2, MAP_LIFT_M, FRAME_S, false)).toEqual({ height: MAP_LIFT_M, moving: false });
  });
});
