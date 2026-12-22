/** Types for steps/queue.mjs. Every step module has this shape. */
import type { Step, StepContext } from '../stage.mjs';

export function createStep(ctx: StepContext): Step;
