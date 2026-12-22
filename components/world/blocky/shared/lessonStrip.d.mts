/** Types for shared/lessonStrip.mjs. Keep in step with the implementation. */
import type { GeoBuilder } from '../voxels-core.mjs';

/** The strip's tiles: the north-west corner of tile (0, 0) in metres, the size in tiles, and the ground height. */
export interface StripFrame {
  x0: number;
  z0: number;
  cols: number;
  rows: number;
  y: number;
}

export interface TextOnFace {
  x: number;
  y: number;
  z: number;
  px: number;
  py: number;
  depth: number;
  color: string | readonly number[];
}
export function addFrontText(builder: GeoBuilder, text: string, options: TextOnFace): void;

/** The strip's boxes in metres and the height its crops start at. */
export function buildStrip(frame: StripFrame): { builder: GeoBuilder; soilTop: number };
