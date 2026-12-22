/** Types for shared/pixelText.mjs. Keep in step with the implementation. */
import type { GeoBuilder } from '../voxels-core.mjs';

export const GLYPH_ROWS: number;
/** The glyph table: rows of '#' (lit) and '.' (dark), 5 rows each. */
export const GLYPHS: Readonly<Record<string, readonly string[]>>;
/** The columns a text takes (throws on a character without a glyph). */
export function textColumns(text: string): number;

export interface PixelTextOptions {
  /** The centre of the text on the ground plane, in metres. */
  x: number;
  z: number;
  /** The bottom of each box. */
  y: number;
  /** One pixel's size along x and z, and the box height. */
  px: number;
  pz: number;
  h: number;
  /** A palette name. */
  color: string | readonly number[];
  /** The boxes' own light, 0 (none) to 1. */
  emissive?: number;
}

export function addPixelText(builder: GeoBuilder, text: string, options: PixelTextOptions): void;
