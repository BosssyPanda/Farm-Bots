/** Types for buildings/bossy-model.mjs (Bossy's shape as data, in metres). Keep in step with the implementation. */
import type { Kit } from '../grid.mjs';
import type { Placement } from './barn.mjs';

/** [x0, y0, z0, x1, y1, z1, colourName, emissive?] */
export type ModelBox = [number, number, number, number, number, number, string, number?];

export interface ModelPart {
  /** Pivot in metres, relative to his feet. */
  pivot: [number, number, number];
  boxes: ModelBox[];
}

export interface BossyModel {
  height: number;
  hover: number;
  parts: {
    body: ModelPart;
    head: ModelPart;
    armL: ModelPart;
    armR: ModelPart;
    rotors: ModelPart[];
  };
}

export const BOSSY: BossyModel;
/** Picture tool: draws him on a patch of field. */
export function build(kit: Kit, at: Placement): void;
