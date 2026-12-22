/** Types for shared/tileNumbers.mjs. Keep in step with the implementation. */
import type { GeoBuilder } from '../voxels-core.mjs';

export type NumberOption = 'numbers-1' | 'numbers-2' | 'numbers-3';
export const NUMBER_OPTIONS: Readonly<Record<NumberOption, string>>;

/** The field's north-west corner in metres and its size in tiles (the world's ctx.field). */
export interface NumberField {
  x0: number;
  z0: number;
  cols: number;
  rows: number;
}

/** The option's boxes in metres. `asked`: the [column, row] tiles the question names (option 3 only). */
export function buildTileNumbers(option: NumberOption, field: NumberField, asked?: ReadonlyArray<readonly [number, number]>): GeoBuilder;
