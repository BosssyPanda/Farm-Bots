/** Types for album/room.mjs. Keep in step with the implementation. */
import type { MeshArrays } from '../voxels-core.mjs';

export const RACK: { half: number; depth: number; z: number; top: number };
export const DOOR: { x0: number; x1: number; h: number };
export const WALL_Z: number;
export function buildRoom(): { arrays: MeshArrays; lamp: [number, number, number] };
export function buildBoards(ys: readonly number[]): MeshArrays;
