// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  PREP_BOB_HZ,
  PREP_BOB_M,
  PREP_LIFT_M,
  RESTING,
  ROTOR_SPIN_UP_S,
  ROTOR_TOP_RAD_S,
  faceToward,
  prepGoal,
  prepHeight,
  prepMoving,
  stepPrep,
  type PrepGoal,
  type PrepState,
} from "@/components/world/bossy/prep";

const FRAME_S = 1 / 60;

function run(state: PrepState, goal: PrepGoal, seconds: number, stepS = FRAME_S, reducedMotion = false): PrepState {
  let current = state;
  for (let elapsed = 0; elapsed < seconds - 1e-9; elapsed += stepS) current = stepPrep(current, goal, stepS, reducedMotion);
  return current;
}

const WAITING = prepGoal("waiting", false, false, Math.PI / 4);
const IDLE = prepGoal("idle", false, false, 0);

describe("Bossy's prep goal", () => {
  it("lifts, bobs, spins the rotors and faces the field while waiting", () => {
    expect(WAITING).toEqual({ lift: PREP_LIFT_M, bob: true, rotorSpeed: ROTOR_TOP_RAD_S, yaw: Math.PI / 4 });
    expect(PREP_LIFT_M).toBe(0.3);
    expect(PREP_BOB_HZ).toBeLessThanOrEqual(1);
  });

  it("keeps the rotors turning on the ground while a replay plays, and rests when idle or paused", () => {
    expect(prepGoal("replay", true, false, 1)).toEqual({ lift: 0, bob: false, rotorSpeed: ROTOR_TOP_RAD_S, yaw: 0 });
    expect(prepGoal("replay", false, false, 1)).toEqual({ lift: 0, bob: false, rotorSpeed: 0, yaw: 0 });
    expect(IDLE).toEqual({ lift: 0, bob: false, rotorSpeed: 0, yaw: 0 });
  });

  it("is a still, lifted pose under reduced motion: no bob, rotors stopped", () => {
    expect(prepGoal("waiting", false, true, 1)).toEqual({ lift: PREP_LIFT_M, bob: false, rotorSpeed: 0, yaw: 1 });
    expect(prepGoal("replay", true, true, 1).rotorSpeed).toBe(0);
  });
});

describe("Bossy's prep motion", () => {
  it("ramps the rotors linearly to top speed over 0.6 s", () => {
    expect(run(RESTING, WAITING, ROTOR_SPIN_UP_S / 2).rotorSpeed).toBeCloseTo(ROTOR_TOP_RAD_S / 2, 6);
    expect(run(RESTING, WAITING, ROTOR_SPIN_UP_S + FRAME_S).rotorSpeed).toBe(ROTOR_TOP_RAD_S);
  });

  it("settles the lift exactly at 0.3 m and bobs within 4 cm of it, at most once a second", () => {
    const lifted = run(RESTING, WAITING, 3);
    expect(lifted.lift).toBe(PREP_LIFT_M);
    expect(lifted.yaw).toBe(Math.PI / 4);
    let state = lifted;
    let crossings = 0;
    let previous = Math.sign(prepHeight(state) - PREP_LIFT_M);
    for (let frame = 0; frame < 600; frame += 1) {
      state = stepPrep(state, WAITING, FRAME_S, false);
      const height = prepHeight(state);
      expect(Math.abs(height - PREP_LIFT_M)).toBeLessThanOrEqual(PREP_BOB_M + 1e-9);
      const side = Math.sign(height - PREP_LIFT_M);
      if (side !== 0 && side !== previous) crossings += 1;
      if (side !== 0) previous = side;
    }
    // Two crossings per bob; 10 s at PREP_BOB_HZ.
    expect(crossings).toBeLessThanOrEqual(2 * 10 * 1 + 1);
    expect(Math.abs(crossings - 2 * 10 * PREP_BOB_HZ)).toBeLessThanOrEqual(1);
    expect(prepMoving(state, WAITING)).toBe(true);
  });

  it("is frame-rate independent", () => {
    const at60 = run(RESTING, WAITING, 0.5, 1 / 60);
    const at120 = run(RESTING, WAITING, 0.5, 1 / 120);
    expect(at120.lift).toBeCloseTo(at60.lift, 6);
    expect(at120.rotorSpeed).toBeCloseTo(at60.rotorSpeed, 6);
    expect(at120.bobPhase).toBeCloseTo(at60.bobPhase, 6);
  });

  it("caps a long frame gap at 0.1 s", () => {
    expect(stepPrep(RESTING, WAITING, 5, false)).toEqual(stepPrep(RESTING, WAITING, 0.1, false));
  });

  it("lands, stops the rotors and turns back to the camera once the wait ends, then stops asking for frames", () => {
    const rested = run(run(RESTING, WAITING, 3), IDLE, 3);
    expect(rested).toMatchObject({ lift: 0, bobAmount: 0, rotorSpeed: 0, yaw: 0 });
    expect(prepHeight(rested)).toBe(0);
    expect(prepMoving(rested, IDLE)).toBe(false);
  });

  it("jumps to the still, lifted pose under reduced motion and asks for no more frames", () => {
    const goal = prepGoal("waiting", false, true, 1);
    const still = stepPrep(RESTING, goal, FRAME_S, true);
    expect(still).toMatchObject({ lift: PREP_LIFT_M, bobAmount: 0, rotorSpeed: 0, yaw: 1 });
    expect(prepHeight(still)).toBe(PREP_LIFT_M);
    expect(prepMoving(still, goal)).toBe(false);
  });
});

describe("facing the field", () => {
  it("turns from Bossy's spot towards the field's centre, and faces the camera at the centre", () => {
    expect(faceToward(0, 0, 0, 5)).toBe(0);
    expect(faceToward(0, 0, 5, 0)).toBeCloseTo(Math.PI / 2, 9);
    expect(faceToward(0, 0, -5, 0)).toBeCloseTo(-Math.PI / 2, 9);
    expect(faceToward(1, 1, 1.2, 1.1)).toBe(0);
  });
});
