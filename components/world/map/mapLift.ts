/**
 * The World Map's highlight lift (brief step 6), pure: the highlighted island rises 0.6 m, frame-rate
 * independently damped; under reduced motion it jumps there in one frame.
 */
import type { IslandId } from "@/components/world/islands/registry";

export const MAP_LIFT_M = 0.6;
/** Damping rate, per second: about 0.75 s from rest to within a millimetre of the goal. */
const LIFT_RATE_PER_S = 8;
/** One long frame after an idle stretch moves at most this much time's worth. */
export const LIFT_MAX_STEP_S = 0.1;
/** Closer than this to the goal, the lift snaps onto it and stops asking for frames. */
export const LIFT_SETTLED_M = 0.001;

export interface LiftStep {
  readonly height: number;
  readonly moving: boolean;
}

export function liftGoal(island: IslandId, highlighted: IslandId | null): number {
  return island === highlighted ? MAP_LIFT_M : 0;
}

export function stepLift(height: number, goal: number, deltaS: number, reducedMotion: boolean): LiftStep {
  if (reducedMotion) return { height: goal, moving: false };
  const next = goal + (height - goal) * Math.exp(-LIFT_RATE_PER_S * Math.min(deltaS, LIFT_MAX_STEP_S));
  return Math.abs(goal - next) < LIFT_SETTLED_M ? { height: goal, moving: false } : { height: next, moving: true };
}
