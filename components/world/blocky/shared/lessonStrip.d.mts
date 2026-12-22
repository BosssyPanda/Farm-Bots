/** Types for shared/lessonStrip.mjs. Keep in step with the implementation. */
import type { GeoBuilder } from '../voxels-core.mjs';

export type StripLook = 1 | 2 | 3;
export const STRIP_LOOKS: Readonly<Record<StripLook, string>>;

/** The strip's tiles: the north-west corner of tile (0, 0) in metres, the size in tiles, and the ground height. */
export interface StripFrame {
  x0: number;
  z0: number;
  cols: number;
  rows: number;
  y: number;
}

/** The island's own tile material (look 3), as palette names. */
export interface OwnTiles {
  plate: string;
  plateAlt: string;
  rim: string;
  pot: string;
  ink: string;
}
export const OWN_TILES: Readonly<Record<string, OwnTiles>>;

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
export function buildStrip(look: StripLook, island: string, frame: StripFrame): { builder: GeoBuilder; soilTop: number };
