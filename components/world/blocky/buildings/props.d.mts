/** Types for buildings/props.mjs. Keep in step with the implementation. */
import type { Kit } from '../grid.mjs';
import type { Placement } from './barn.mjs';

/** rot turns a prop a quarter turn at a time (0..3). */
export interface PropOptions {
  rot?: number;
}

export function barrel(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function crate(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function woodpile(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function hayBale(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function hayStack(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function cart(kit: Kit, x: number, z: number, opts?: PropOptions & { load?: string }): void;
export function trough(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function signpost(kit: Kit, x: number, z: number, opts?: PropOptions & { boards?: number }): void;
export function laundryLine(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function toolRack(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function beehive(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function scarecrow(kit: Kit, x: number, z: number, opts?: PropOptions): void;
export function pumpkin(kit: Kit, x: number, z: number, opts?: PropOptions & { small?: boolean }): void;
export function flowerRow(kit: Kit, x0: number, z0: number, x1: number, z1: number, colourName?: string): void;
export function flowerPatch(kit: Kit, x: number, z: number, colourName?: string, n?: number): void;
export function grassTufts(kit: Kit, x: number, z: number, n?: number): void;
export function steppingStones(kit: Kit, x0: number, z0: number, x1: number, z1: number): void;
export function rock(kit: Kit, x: number, z: number, opts?: PropOptions & { small?: boolean }): void;
export function build(kit: Kit, at?: Placement): void;
