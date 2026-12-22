/** Types for shared/tileMissed.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';
import type { BlockyMaterials } from './../materials.mjs';
import type { Tweens } from './util.mjs';

/** A tile that ended wrong: column x, row y, and the crop that should stand there (NONE: it should be empty). */
export interface MissedTile {
  x: number;
  y: number;
  crop: string;
}

export interface MissedMarks {
  /** In metres, from the field's ground up; added to the scene by the caller. */
  group: THREE.Group;
  show(tiles: readonly MissedTile[]): void;
  clear(): void;
  dispose(): void;
}

export interface MissedMarksOptions {
  materials: Pick<BlockyMaterials, 'block' | 'bit'>;
  tweens: Tweens;
  /** The field's north-west corner in metres and its size in tiles (the world's ctx.field). */
  field: { x0: number; z0: number; cols: number; rows: number };
}

export function createMissedMarks(options: MissedMarksOptions): MissedMarks;
