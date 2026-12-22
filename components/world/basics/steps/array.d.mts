/** Types for steps/array.mjs. Every step module has this shape. */
import type { Step, StepContext } from '../stage.mjs';

export function createStep(ctx: StepContext): Step;
