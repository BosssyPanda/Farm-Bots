/** Types for shared/tileNumbers.mjs. Keep in step with the implementation. */
import type { GeoBuilder } from '../voxels-core.mjs';

/** The field's north-west corner in metres and its size in tiles (the world's ctx.field). */
export interface NumberField {
  x0: number;
  z0: number;
  cols: number;
  rows: number;
  /** The field paints its own numbers (the lesson strip's planter box): no pegs. */
  ownNumbers?: boolean;
}

/** A tile in tile units (column x, row y). */
export interface FieldTile {
  x: number;
  y: number;
}

/** Pegs with the column and row numbers, and an orange frame with its pair on each asked tile; in metres, from the ground up. */
export function buildFieldNumbers(field: NumberField, asked?: ReadonlyArray<FieldTile>, glow?: number, behind?: ReadonlyArray<FieldTile>): GeoBuilder;

/** Only the pairs of these tiles (buildFieldNumbers leaves out the ones in `behind`), for the host to draw in front of the plant that stands there. */
export function buildPairs(field: NumberField, tiles: ReadonlyArray<FieldTile>, glow?: number): GeoBuilder;
