/**
 * What the Sorting Row shows for a method challenge's reply, from the engine's own data and nothing else
 * (contract v2 `run.call`, `run.start`, the shelf and ledger frames). Pure: no three.
 *
 * The Row has 12 stalls. Each holds a crate stack (1 to 8 blocks of 0.5 m) and a number plate (0 to 99, two block digits).
 * The array on show is, in this order: the run's shelf (`start.shelf`, with its compare and swap frames), else its ledger
 * (`start.ledger`, read-only, with its probe frames), else the first array argument of the visible call. It FITS when it is a
 * flat list of 1 to 12 whole numbers, each 0 to 99. Anything else (names, a grid, more than 12 items, a negative or larger
 * number, no array at all) does not fit: the Row then shows nothing of it, never a stand-in.
 *
 * Heights are rank-scaled: the smallest number is 1 block, the largest 8, the rest in proportion; every number is on its
 * plate, so the stacks show the order and the plates the truth. All equal: 4 blocks.
 *
 * The engine sends no in-between steps for a method that works on an array argument, and no array after it for a void one.
 * So an array argument shows as the case passed it, and what the method returned (an int[] that fits) as the end.
 */
import type { IslandReply } from "@/components/world/host/islandScene";
import type { EndFrame, Frame } from "@/lib/sim/types";

export const ROW_SLOTS = 12;
export const MAX_PLATE_VALUE = 99;
export const MIN_BLOCKS = 1;
export const MAX_BLOCKS = 8;

export type RowSource = "shelf" | "ledger" | "argument";

export type RowPlan =
  | {
      readonly kind: "row";
      readonly source: RowSource;
      /** The numbers as the run began, left to right. */
      readonly start: ReadonlyArray<number>;
      /** The numbers the run ended on, when the engine says (a shelf's end frame, a returned int[]); null: unchanged or unknown. */
      readonly end: ReadonlyArray<number> | null;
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

/** An int[] literal such as `{3, 1, 2}` as numbers, or null when it is not one (names, nested arrays, other kinds). */
export function parseIntArray(literal: string): number[] | null {
  const parts = splitLiteral(literal);
  if (parts === null) return null;
  const numbers: number[] = [];
  for (const part of parts) {
    if (!INT_PATTERN.test(part)) return null;
    numbers.push(Number(part));
  }
  return numbers;
}

/** True when the Row can show these numbers (see the header). */
export function fitsRow(values: ReadonlyArray<number>): boolean {
  return values.length >= 1 && values.length <= ROW_SLOTS && values.every((v) => Number.isInteger(v) && v >= 0 && v <= MAX_PLATE_VALUE);
}

/** The stack height in blocks for each number: rank-scaled from 1 to 8 over this list's own smallest and largest. */
export function heightsOf(values: ReadonlyArray<number>): number[] {
  const low = Math.min(...values);
  const high = Math.max(...values);
  if (high === low) return values.map(() => Math.floor((MIN_BLOCKS + MAX_BLOCKS) / 2));
  return values.map((v) => MIN_BLOCKS + Math.round(((v - low) / (high - low)) * (MAX_BLOCKS - MIN_BLOCKS)));
}

function endShelfOf(frames: ReadonlyArray<Frame>): ReadonlyArray<number> | null {
  const last = frames[frames.length - 1];
  return last !== undefined && last.a === "end" ? ((last as EndFrame).shelf ?? null) : null;
}

/** Which array the reply puts on the Row, and what it ended as, or why nothing. */
export function planRow(reply: IslandReply): RowPlan {
  const { shelf, ledger } = reply.start;
  if (shelf !== null) return fit("shelf", shelf, endShelfOf(reply.frames));
  if (ledger !== null) return fit("ledger", ledger, null);
  const call = reply.call ?? null;
  if (call === null) return { kind: "none", why: "the run has no visible call" };
  for (const arg of call.args) {
    const values = parseIntArray(arg);
    if (values === null) continue;
    const returned = call.returned === null || call.returned === undefined ? null : parseIntArray(call.returned);
    return fit("argument", values, returned !== null && fitsRow(returned) ? returned : null);
  }
  return { kind: "none", why: `${call.method} has no whole-number array argument` };
}

function fit(source: RowSource, start: ReadonlyArray<number>, end: ReadonlyArray<number> | null): RowPlan {
  if (!fitsRow(start)) return { kind: "none", why: `the ${source} of ${start.length} numbers does not fit the 12 stalls` };
  return { kind: "row", source, start, end: end !== null && fitsRow(end) ? end : null };
}
