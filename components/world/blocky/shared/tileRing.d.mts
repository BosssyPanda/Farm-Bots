/** Types for shared/tileRing.mjs. Keep in step with the implementation. */
import type { GeoBuilder } from '../voxels-core.mjs';

export interface TileRingOptions {
  /** The tile's centre on the ground, in metres. */
  x: number;
  z: number;
  y?: number;
  /** The ring's outer size, its blocks' thickness and height, in metres. */
  size?: number;
  thick?: number;
  height?: number;
  /** A palette name. */
  color: string;
}

export function addTileRing(builder: GeoBuilder, options: TileRingOptions): void;
