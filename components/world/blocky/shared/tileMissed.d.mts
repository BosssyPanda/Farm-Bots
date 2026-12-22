/** Types for shared/tileMissed.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';
import type { BlockyMaterials } from './../materials.mjs';
import type { Tweens } from './util.mjs';

export type MissedOption = 'missed-1' | 'missed-2' | 'missed-3';
export const MISSED_OPTIONS: Readonly<Record<MissedOption, string>>;

/** A tile that should have a crop and has none: column, row and the crop's name in capitals. */
export interface MissedTile {
  c: number;
  r: number;
  crop: string;
}

export interface MissedMarks {
  /** In metres, added to the scene by the caller. */
  group: THREE.Group;
  show(tiles: readonly MissedTile[]): void;
  clear(): void;
  dispose(): void;
}

export interface MissedMarksOptions {
  option: MissedOption;
  materials: BlockyMaterials;
  tweens: Tweens;
  /** The field's north-west corner in metres and its size in tiles (the world's ctx.field). */
  field: { x0: number; z0: number; cols: number; rows: number };
}

export function createMissedMarks(options: MissedMarksOptions): MissedMarks;
