/** Types for steps/boolean.mjs (step 2). Every step module has this shape. */
import type { Step, StepContext } from '../stage.mjs';

export function createStep(ctx: StepContext): Step;
