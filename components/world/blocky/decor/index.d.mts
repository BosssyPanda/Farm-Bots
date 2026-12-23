/** Types for decor/index.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';
import type { BlockyMaterials } from '../materials.mjs';

export const SALE_IDS: readonly string[];
export const GIFT_IDS: readonly string[];
/** The 18 decorations for sale, then the 5 gifts. */
export const DECOR_IDS: readonly string[];

export interface DecorPlace {
  slot: number;
  /** West edge of the site, in 0.5 m blocks of Home Farm (x east). */
  x: number;
  /** North edge of the site, in blocks (y south, the island's z). */
  y: number;
  /** Width (x) and depth (z) of the site in blocks. */
  w: number;
  d: number;
  /** Quarter turns of the site (0: the item's front faces south). */
  turn: number;
  /** Ground height of the highest block under the site, in blocks. */
  h: number;
  /** Ground height of the lowest block under the site, in blocks. */
  lo: number;
  /** The placing camera cannot see this place: it is never offered (a thing already standing there stays). */
  hidden?: boolean;
}
/** Where decorations may stand on Home Farm. Slots 0 to 11 are open from the start, 6 more with every island opened (60 at most). */
export const PLACES: readonly DecorPlace[];

export interface DecorItem {
  id: string;
  /** Centre of the footprint and ground height, in metres. */
  x: number;
  z: number;
  h: number;
  turn?: number;
  /** Draws it smaller or larger (default 1). */
  scale?: number;
  pad?: { lo: number };
}
export interface DecorLayer {
  root: THREE.Group;
  setItems(items: ReadonlyArray<DecorItem>): void;
  update(dt: number, t: number): void;
  readonly drawCalls: number;
  dispose(): void;
}
export function createDecorLayer(options: { materials: BlockyMaterials }): DecorLayer;
export function itemsFromPlaced(placed: ReadonlyArray<{ item: string; slot: number; rotation?: number }>): DecorItem[];
export interface BuiltDecor {
  root: THREE.Group;
  update(dt: number, t: number): void;
  dispose(): void;
  footprint: { w: number; d: number };
}
export function buildDecor(id: string, options?: { materials?: BlockyMaterials; scene?: THREE.Object3D }): BuiltDecor;

/** The size of a decoration's model in metres, living parts included at rest. */
export function decorSize(id: string): { w: number; h: number; d: number };
