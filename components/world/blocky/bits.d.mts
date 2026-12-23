/** Types for bits.mjs (instanced plant cubes and the crop field). Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bit, VoxelWorld } from './grid.mjs';
import type { Tweens } from './shared/util.mjs';

/** Reads only `world.lightAt(b.x, b.y + 0.5, b.z)`: any light source works (the host passes the island worker's baked light). */
export function createGrowth(material: THREE.Material, bits: readonly Bit[], world?: Pick<VoxelWorld, 'lightAt'>, shape?: THREE.BufferGeometry): THREE.InstancedMesh;

export interface FieldGeometry {
  bx0: number;
  bz0: number;
  cols: number;
  rows: number;
  y: number;
}

/** Which crop stands on a tile: the engine's names (NONE on an empty tile). */
export type FieldCrop = 'NONE' | 'WHEAT' | 'CORN' | 'CARROT' | 'PUMPKIN' | 'SUNFLOWER' | 'BERRY' | 'PETAL' | 'MELON' | 'CLOVER' | 'GOURD';

export interface FieldTile {
  c: number;
  r: number;
  /** What grows here (it means nothing while the stage is 0). */
  crop: FieldCrop;
  /** 0 empty, 1 sprout, 2 growing, 3 ripe. */
  stage: number;
  scale: number;
  squash: number;
  dirty: boolean;
}

export interface CropField {
  mesh: THREE.InstancedMesh;
  tile(c: number, r: number): FieldTile;
  /** Wheat when no crop is named. */
  plant(c: number, r: number, crop?: FieldCrop): void;
  grow(c: number, r: number, stage: number): void;
  /** False when the tile was empty. */
  harvest(c: number, r: number): boolean;
  /** The tile's crop is gone at once (the harvest's show draws it from here on). False when the tile was empty. */
  take(c: number, r: number): boolean;
  clear(): void;
  preset(fn: (c: number, r: number) => number, cropOf?: (c: number, r: number) => FieldCrop): void;
  update(): void;
  /** Tiles per stage, index 0..3. */
  counts(): number[];
}

export function createField(material: THREE.Material, field: FieldGeometry, tweens: Tweens, shape?: THREE.BufferGeometry): CropField;
