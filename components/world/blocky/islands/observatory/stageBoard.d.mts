/** Types for stageBoard.mjs (the Data Board's readout). Keep in step with the implementation. */
import type * as THREE from 'three';

export const BOARD_COLS: 16;
export const BOARD_ROWS: 8;

/** One block on the board: a peg's column (0..15) and row (0 is the bottom, 7 the top), and its colour: 0 wheat gold, 1 data blue, 2 red, 3 aurora, 4 starlight. */
export interface BoardCell {
  col: number;
  row: number;
  tone: number;
  /** Metres east of the peg, so two lists that share a peg both show. */
  shift?: number;
}

export interface BoardReadout {
  readonly group: THREE.Group;
  /** True while the screen is up. */
  readonly shown: boolean;
  readonly busy: boolean;
  readonly count: number;
  show(on: boolean): void;
  set(cells: ReadonlyArray<BoardCell>, animate: boolean): void;
  sink(animate: boolean): void;
  update(dt: number, t: number): void;
  dispose(): void;
}

export function createBoardReadout(args: { scene: THREE.Scene }): BoardReadout;
