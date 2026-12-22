/** Types for deckReadout.mjs (the Signal Deck's readout as boxes for one state). Keep in step with the implementation. */
export type LampTone = 'on' | 'off' | 'red';
export type GateName = 'AND' | 'OR' | 'XOR' | 'NOT' | 'NAND';

export interface DeckTruth {
  /** The highlighted row (0 to 7), or null. */
  row: number | null;
  /** The output column (8 values), or null for a blank column. */
  out: ReadonlyArray<number> | null;
  /** True: this is the arrival's picture, not a run's result. */
  ambient?: boolean;
}

export interface DeckState {
  readonly lamps: ReadonlyArray<LampTone>;
  readonly counter: string;
  readonly counterTone: LampTone;
  readonly hex: ReadonlyArray<string | null>;
  /** 1 up, 0 down, null: no lever drawn. */
  readonly levers: ReadonlyArray<1 | 0 | null>;
  readonly main: 'on' | 'off';
  readonly sockets: ReadonlyArray<GateName | null>;
  readonly dots: boolean;
  readonly signal: 'on' | 'off';
  readonly truth: DeckTruth;
}

export type DeckBox = [number, number, number, number, number, number, string, number];

export const GATE_NAMES: ReadonlyArray<GateName>;
export const SOCKET_CELLS: ReadonlyArray<number>;
export const LAMP_COUNT: number;
export const TRUTH_ROWS: number;
export const AMBIENT: DeckState;
export const BLANK: DeckState;
export function lampBoxes(at: { x: number; z: number }, i: number, tone: LampTone): DeckBox[];
export function hexValue(glyph: unknown): number | null;
export function readoutBoxes(state: DeckState, deck: { at: { x: number; z: number }; truth: { x: number; z: number } }): DeckBox[];
