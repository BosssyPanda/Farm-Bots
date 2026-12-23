/** Types for shared/smallWin.mjs. Keep in step with the implementation. */
import type { Particles } from './fx.mjs';

export const HOP_SECONDS: number;
export const HOP_METRES: number;
export const SPARK_COUNT: number;
export function hopLift(k: number): number;
export function sparkleBurst(glow: Particles, p: { readonly x: number; readonly y: number; readonly z: number }, count?: number): void;
