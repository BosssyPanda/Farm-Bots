/** Types for buildings/windmill.mjs. Keep in step with the implementation. */
import type { Kit } from '../grid.mjs';
import type { Placement } from './barn.mjs';

export const SAIL_LENGTH: number;

/** [x0, y0, z0, x1, y1, z1, colourName] */
export type SailBox = [number, number, number, number, number, number, string];

/** One sail arm in hub-local blocks. */
export function sailArm(): SailBox[];
export function build(kit: Kit, at: Placement & { preview?: boolean }): void;
