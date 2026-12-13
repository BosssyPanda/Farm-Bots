/** Types for buildings/trees.mjs. Keep in step with the implementation. */
import type { Kit } from '../grid.mjs';
import type { Placement } from './barn.mjs';

export interface TreeOptions {
  seed?: number;
  /** Anchor name the crown position is stored under. */
  anchor?: string;
}

export interface TreeResult {
  /** Crown centre in blocks; island.mjs lifts it on hills. */
  crown: [number, number, number];
  radius: number;
}

export function oak(kit: Kit, x: number, z: number, opts?: TreeOptions): TreeResult;
export function blossom(kit: Kit, x: number, z: number, opts?: TreeOptions): TreeResult;
export function roundTree(kit: Kit, x: number, z: number, opts?: TreeOptions): TreeResult;
export function sapling(kit: Kit, x: number, z: number, opts?: TreeOptions): TreeResult;
export function bush(kit: Kit, x: number, z: number, opts?: TreeOptions & { color?: string; width?: number; depth?: number; flowers?: string | null }): { center: [number, number, number] };
export function build(kit: Kit, at: Placement): void;
