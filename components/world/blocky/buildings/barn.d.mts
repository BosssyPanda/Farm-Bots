/** Types for buildings/barn.mjs. Keep in step with the implementation. */
import type { Kit } from '../grid.mjs';

export interface Placement {
  x: number;
  z: number;
}

export function build(kit: Kit, at: Placement): void;
export function silo(kit: Kit, x: number, z: number): void;
