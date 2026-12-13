/**
 * Bossy's prep while a run waits for its reply (founder ruling 2026-12-07, "Run wait"; brief-world-w4
 * step 3): the rotors spin up, Bossy lifts 0.3 m and bobs at most 1 Hz, facing the field. While a replay
 * plays the rotors keep turning on the ground; idle, everything rests. Pure and frame-rate independent: the
 * placeholder steps it once per drawn frame. Under reduced motion it is a still pose: lifted while waiting,
 * no bob, rotors stopped, every change instant.
 */
import { MathUtils } from "three";

export type RunPhase = "idle" | "waiting" | "replay";

export const PREP_LIFT_M = 0.3;
/** The bob's frequency: at most 1 Hz (ruling). */
export const PREP_BOB_HZ = 0.8;
export const PREP_BOB_M = 0.04;
export const ROTOR_TOP_RAD_S = 40;
/** Rotors ramp linearly from still to top speed (and back) over this long. */
export const ROTOR_SPIN_UP_S = 0.6;

const LIFT_DAMPING_PER_S = 6;
const TURN_DAMPING_PER_S = 8;
/** The first frame after an idle stretch can carry a delta of seconds; step at most this long per frame. */
const MAX_STEP_S = 0.1;
const SETTLED = 0.001;
const FULL_TURN = Math.PI * 2;
/** Closer than this to the field's centre, Bossy keeps facing the camera. */
const FACE_RADIUS_M = 0.5;

export interface PrepState {
  /** Metres above the soil, before the bob. */
  readonly lift: number;
  /** How much of the bob shows, 0 to 1: it fades in and out with the wait, so landing never pops. */
  readonly bobAmount: number;
  readonly bobPhase: number;
  readonly rotorSpeed: number;
  readonly rotorAngle: number;
  /** Turn about y in radians; 0 faces +z, towards the default camera. */
  readonly yaw: number;
}

export interface PrepGoal {
  readonly lift: number;
  readonly bob: boolean;
  readonly rotorSpeed: number;
  readonly yaw: number;
}

export const RESTING: PrepState = Object.freeze({ lift: 0, bobAmount: 0, bobPhase: 0, rotorSpeed: 0, rotorAngle: 0, yaw: 0 });

/** The turn that faces from (x, z) towards the field's centre; 0 (the camera) when Bossy stands at the centre. */
export function faceToward(x: number, z: number, centerX: number, centerZ: number): number {
  const dx = centerX - x;
  const dz = centerZ - z;
  return Math.hypot(dx, dz) < FACE_RADIUS_M ? 0 : Math.atan2(dx, dz);
}

/** What the phase asks for. `fieldYaw` is the turn that faces the field from where Bossy stands. */
export function prepGoal(phase: RunPhase, playing: boolean, reducedMotion: boolean, fieldYaw: number): PrepGoal {
  const waiting = phase === "waiting";
  const rotors = !reducedMotion && (waiting || (phase === "replay" && playing));
  return { lift: waiting ? PREP_LIFT_M : 0, bob: waiting && !reducedMotion, rotorSpeed: rotors ? ROTOR_TOP_RAD_S : 0, yaw: waiting ? fieldYaw : 0 };
}

/** The shortest signed turn from `from` to `to`, in (-π, π]. */
function turnBetween(from: number, to: number): number {
  const turn = (((to - from) % FULL_TURN) + FULL_TURN) % FULL_TURN;
  return turn > Math.PI ? turn - FULL_TURN : turn;
}

function rampToward(value: number, goal: number, maxChange: number): number {
  return value < goal ? Math.min(goal, value + maxChange) : Math.max(goal, value - maxChange);
}

/** Snaps what is within SETTLED of its goal, so a settled pose is exact and prepMoving turns false. */
function settle(state: PrepState, goal: PrepGoal): PrepState {
  return {
    ...state,
    lift: Math.abs(state.lift - goal.lift) <= SETTLED ? goal.lift : state.lift,
    bobAmount: !goal.bob && state.bobAmount <= SETTLED ? 0 : state.bobAmount,
    yaw: Math.abs(turnBetween(state.yaw, goal.yaw)) <= SETTLED ? goal.yaw : state.yaw,
  };
}

/** One drawn frame toward the goal; reduced motion jumps straight to the still pose. */
export function stepPrep(state: PrepState, goal: PrepGoal, deltaS: number, reducedMotion: boolean): PrepState {
  if (reducedMotion) return { lift: goal.lift, bobAmount: 0, bobPhase: 0, rotorSpeed: 0, rotorAngle: state.rotorAngle, yaw: goal.yaw };
  const step = Math.min(Math.max(deltaS, 0), MAX_STEP_S);
  const rotorSpeed = rampToward(state.rotorSpeed, goal.rotorSpeed, (ROTOR_TOP_RAD_S / ROTOR_SPIN_UP_S) * step);
  const next: PrepState = {
    lift: MathUtils.damp(state.lift, goal.lift, LIFT_DAMPING_PER_S, step),
    bobAmount: MathUtils.damp(state.bobAmount, goal.bob ? 1 : 0, LIFT_DAMPING_PER_S, step),
    bobPhase: (state.bobPhase + FULL_TURN * PREP_BOB_HZ * step) % FULL_TURN,
    rotorSpeed,
    rotorAngle: (state.rotorAngle + rotorSpeed * step) % FULL_TURN,
    yaw: state.yaw + turnBetween(state.yaw, goal.yaw) * (1 - Math.exp(-TURN_DAMPING_PER_S * step)),
  };
  return settle(next, goal);
}

/** Height above the soil this frame: the lift plus the faded bob. */
export function prepHeight(state: PrepState): number {
  return state.lift + Math.sin(state.bobPhase) * PREP_BOB_M * state.bobAmount;
}

/** Whether the next frame would look different: the governor keeps drawing until this turns false. */
export function prepMoving(state: PrepState, goal: PrepGoal): boolean {
  return (
    goal.bob ||
    state.bobAmount > SETTLED ||
    goal.rotorSpeed > 0 ||
    state.rotorSpeed > 0 ||
    Math.abs(state.lift - goal.lift) > SETTLED ||
    Math.abs(turnBetween(state.yaw, goal.yaw)) > SETTLED
  );
}
