/** Types for sqlFloor.mjs. Keep in step with the implementation. */
import type * as THREE from 'three';
import type { Bossy } from '../../bossy.mjs';
import type { BlockyMaterials } from '../../materials.mjs';
import type { Particles } from '../../shared/fx.mjs';
import type { Emitter, Timeline } from '../../shared/util.mjs';

export interface SqlFloorRegion {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
}

/** Where the tables may lie (metres): inside the floor, clear of the screen's sheet at the left and the clipboard at the right. */
export const FLOOR_REGION: SqlFloorRegion;

/** Where Bossy watches from (metres): south of the floor, clear of the tables. */
export const SQL_STAND: readonly [number, number];

export interface SqlTableLike {
  readonly name: string;
  readonly columns: ReadonlyArray<{ readonly name: string; readonly kind: 'number' | 'text'; readonly key: 'primary' | 'foreign' | 'both' | null }>;
  readonly rows: ReadonlyArray<ReadonlyArray<string | number | null>>;
  readonly marks: ReadonlyArray<'used' | 'added' | 'changed' | 'removed' | null>;
}

export interface SqlViewLike {
  readonly run: number;
  readonly tables: ReadonlyArray<SqlTableLike>;
  readonly win: 'none' | 'step' | 'challenge';
  /** A read run known to have used no row: every row fades. */
  readonly usedNone?: boolean;
}

export interface TablePlace {
  x0: number;
  z0: number;
  w: number;
  d: number;
}

/** Where each table lies, at the biggest scale where all lie whole inside `region`. */
export function layoutTables(tables: ReadonlyArray<SqlTableLike>, region?: SqlFloorRegion): { scale: number; places: TablePlace[]; fits: boolean };

export interface SqlFloorOptions {
  scene: THREE.Scene;
  materials: BlockyMaterials;
  /** The baked file strips and table cells (plan.mjs D27): hidden while a view shows. */
  ledger?: THREE.Object3D | null;
  bossy?: Bossy | null;
  control?: { bossyBusy: boolean } | null;
  stand?: readonly [number, number];
  pools?: { glow: Particles } | null;
  bus?: Pick<Emitter, 'emit'> | null;
  timeline?: Pick<Timeline, 'at'> | null;
  region?: SqlFloorRegion;
}

export interface SqlFloorState {
  visible: boolean;
  ledgerVisible: boolean | null;
  run: number | null;
  t: number;
  duration: number;
  scale: number;
  tables: Array<TablePlace & { name: string; rows: Array<{ mark: string | null; variant: string; visible: boolean; y: number; flips: number }> }>;
}

export interface SqlFloor {
  readonly group: THREE.Group;
  /** Draws the view; `onShown` is called when the rows have been shown to their end. */
  show(view: SqlViewLike, options?: { reduced?: boolean; onShown?: (() => void) | null }): void;
  rest(): void;
  /** Pictures and tests: the marks' animation at that many seconds after the picture appeared. */
  seek(seconds: number): void;
  update(dt: number): void;
  readonly busy: boolean;
  state(): SqlFloorState;
  dispose(): void;
}

export function createSqlFloor(options: SqlFloorOptions): SqlFloor;
