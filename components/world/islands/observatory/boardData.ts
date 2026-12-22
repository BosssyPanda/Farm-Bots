/**
 * What the Data Board shows for a method challenge's reply, from the engine's own data and nothing else (contract v2 `run.call`: the
 * arguments the hidden case passed, what the method returned). Pure: no three.
 *
 * Every challenge on this island is a method the tests call with numbers and arrays, and the engine sends one `end` frame and no steps
 * in between, so the board shows the start (the arguments) and the end (the returned value), never a made-up middle:
 * - Start: the first int[][] argument that fits is drawn as a grid (its first row at the top, one block per number); when no grid
 *   fits, each int[] argument that fits (up to three) is drawn as a row of blocks, one block per number in order, its height the
 *   number's place between that list's own smallest and largest (the lowest on the bottom peg, the highest on the top one). Whole
 *   numbers only; 16 columns and 8 rows is the board, so a list of more than 16 numbers, a grid of more than 8 rows or 16 columns, a
 *   decimal or an empty list does not fit. Arguments that are a single number (distance, a learning rate, a column) are not drawn:
 *   the results board lists the call.
 * - End: a returned int[] or int[][] that fits is drawn the same way in aurora teal, after the sweep; an empty one is an empty board.
 *   A returned number or a list that does not fit leaves the board on the start: the number is in the results.
 * Gold, blue and red mark the first, second and third list. A grid's numbers split in three by size: lowest blue, middle gold, highest red.
 */
import type { IslandReply } from "@/components/world/host/islandScene";

export interface BoardCell {
  readonly col: number;
  readonly row: number;
  readonly tone: number;
  /** Metres east of the peg, so two lists that share a peg both show (lists only). */
  readonly shift?: number;
}

export const BOARD_COLS = 16;
export const BOARD_ROWS = 8;
export const MAX_LISTS = 3;
export const TONE_AURORA = 3;
/** Two or three lists on one peg sit this many metres apart, side by side. */
const LIST_SHIFT = 0.1;
export type BoardShape = "lists" | "grid";

export type BoardPlan =
  | {
      readonly kind: "board";
      readonly shape: BoardShape;
      readonly start: ReadonlyArray<BoardCell>;
      /** The returned value as cells, or null when the board cannot show it (a number, or a list that does not fit). */
      readonly end: ReadonlyArray<BoardCell> | null;
      /** How many of the call's arguments the board drew. */
      readonly drawn: number;
    }
  | { readonly kind: "none"; readonly why: string };

const INT_PATTERN = /^-?\d+$/;

/** Splits an array literal's top level: `{1, 2}` gives ["1", "2"]; `{{1}, {2}}` gives ["{1}", "{2}"]; null when it is not `{...}`. */
function splitLiteral(text: string): string[] | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return null;
  const inner = trimmed.slice(1, -1);
  const parts: string[] = [];
  let depth = 0;
  let inString = false;
  let from = 0;
  for (let at = 0; at < inner.length; at += 1) {
    const ch = inner[at];
    if (inString) {
      if (ch === "\\") at += 1;
      else if (ch === '"') inString = false;
    } else if (ch === '"') inString = true;
    else if (ch === "{") depth += 1;
    else if (ch === "}") depth -= 1;
    else if (ch === "," && depth === 0) {
      parts.push(inner.slice(from, at).trim());
      from = at + 1;
    }
  }
  const last = inner.slice(from).trim();
  if (last !== "" || parts.length > 0) parts.push(last);
  return parts;
}

/** An int[] literal such as `{3, 1, 2}` as numbers (`{}` is an empty list), or null when it is not one. */
export function parseIntList(literal: string): number[] | null {
  const parts = splitLiteral(literal);
  if (parts === null) return null;
  const numbers: number[] = [];
  for (const part of parts) {
    if (!INT_PATTERN.test(part)) return null;
    numbers.push(Number(part));
  }
  return numbers;
}

/** An int[][] literal such as `{{1, 2}, {3}}` as rows (`{}` is no rows, `{{}}` one empty row), or null when it is not one. */
export function parseIntGrid(literal: string): number[][] | null {
  const parts = splitLiteral(literal);
  if (parts === null || parts.length === 0) return parts === null ? null : [];
  const rows: number[][] = [];
  for (const part of parts) {
    const row = parseIntList(part);
    if (row === null) return null;
    rows.push(row);
  }
  return rows;
}

/** A list the board can draw: 1 to 16 whole numbers. */
export function fitsList(values: ReadonlyArray<number>): boolean {
  return values.length >= 1 && values.length <= BOARD_COLS;
}

/** A grid the board can draw: 1 to 8 rows of 1 to 16 numbers (rows may differ in length). */
export function fitsGrid(rows: ReadonlyArray<ReadonlyArray<number>>): boolean {
  return rows.length >= 1 && rows.length <= BOARD_ROWS && rows.every((row) => row.length >= 1 && row.length <= BOARD_COLS);
}

/** One list as a row of blocks: column = place in the list, row = the number's place between this list's smallest and largest. */
export function listCells(values: ReadonlyArray<number>, tone: number, shift = 0): BoardCell[] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  const middle = Math.floor((BOARD_ROWS - 1) / 2);
  return values.map((value, col) => ({ col, row: high === low ? middle : Math.round(((value - low) / (high - low)) * (BOARD_ROWS - 1)), tone, shift }));
}

/** A grid as blocks: its first row at the top; the tone splits the numbers in three by size unless `tone` is given. */
export function gridCells(rows: ReadonlyArray<ReadonlyArray<number>>, tone: number | null = null): BoardCell[] {
  const all = rows.flat();
  const low = Math.min(...all);
  const high = Math.max(...all);
  const third = (high - low) / 3;
  const toneOf = (value: number): number => (tone !== null ? tone : high === low ? 0 : value <= low + third ? 1 : value <= low + 2 * third ? 0 : 2);
  return rows.flatMap((row, r) => row.map((value, col) => ({ col, row: BOARD_ROWS - 1 - r, tone: toneOf(value) })));
}

function endCells(returned: string | null | undefined): ReadonlyArray<BoardCell> | null {
  if (returned === null || returned === undefined) return null;
  const grid = parseIntGrid(returned);
  if (grid !== null && grid.length > 0) return fitsGrid(grid) ? gridCells(grid, TONE_AURORA) : null;
  const list = parseIntList(returned);
  if (list === null) return null;
  if (list.length === 0) return [];
  return fitsList(list) ? listCells(list, TONE_AURORA) : null;
}

/** What the board shows for this reply, or why nothing. */
export function planBoard(reply: IslandReply): BoardPlan {
  const call = reply.call ?? null;
  if (call === null) return { kind: "none", why: "the run has no visible call" };
  const grids: number[][][] = [];
  const lists: number[][] = [];
  for (const arg of call.args) {
    const grid = parseIntGrid(arg);
    if (grid !== null && grid.length > 0 && fitsGrid(grid)) {
      grids.push(grid);
      continue;
    }
    const list = parseIntList(arg);
    if (list !== null && fitsList(list)) lists.push(list);
  }
  const end = endCells(call.returned);
  if (grids.length > 0) return { kind: "board", shape: "grid", start: gridCells(grids[0]), end, drawn: 1 };
  if (lists.length > 0) {
    const drawn = lists.slice(0, MAX_LISTS);
    return { kind: "board", shape: "lists", start: drawn.flatMap((list, i) => listCells(list, i, (i - (drawn.length - 1) / 2) * LIST_SHIFT)), end, drawn: drawn.length };
  }
  return { kind: "none", why: `${call.method} has no whole-number list or grid argument the board can draw` };
}
