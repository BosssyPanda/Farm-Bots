/** Types for buildings/smalls.mjs. Keep in step with the implementation. */
import type { Kit } from '../grid.mjs';
import type { Placement } from './barn.mjs';

/** [x0, y0, z0, x1, y1, z1, colourName] */
export type WheelBox = [number, number, number, number, number, number, string];

/** One wheel-rim segment in wheel-local blocks. */
export function wheelSegment(): WheelBox[];
export function millHut(kit: Kit, x: number, z: number, opts?: { preview?: boolean; race?: boolean }): void;
export function fenceRun(kit: Kit, x0: number, z0: number, x1: number, z1: number, opts?: { gate?: [number, number]; height?: number }): void;
export function coop(kit: Kit, x: number, z: number): { yard: [number, number, number, number] };
export function well(kit: Kit, x: number, z: number): void;
export function lampPost(kit: Kit, x: number, z: number, dir?: 'e' | 'w' | 's' | 'n'): void;
export function build(kit: Kit, at: Placement): void;
