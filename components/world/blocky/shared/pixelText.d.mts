/** Types for shared/pixelText.mjs. Keep in step with the implementation. */
import type { GeoBuilder } from '../voxels-core.mjs';

export const GLYPH_ROWS: number;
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
  color: string;
}

export function addPixelText(builder: GeoBuilder, text: string, options: PixelTextOptions): void;
