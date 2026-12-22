/**
 * What Clockwork Workshop's Assembly Floor shows for a method challenge's reply, from the engine's own data and nothing else (contract v2
 * `run.call`). Pure: no three. Every challenge here is a method the hidden tests call with whole numbers and arrays of them, and the
 * engine sends one frame (the end) with the call: the arguments as the visible case passed them and what the method returned. So:
 * - the parking strip's 12 plates hold machines, one per number of the first array argument, each with its number on a plate (the array
 *   as the case passed it); when the method returned an array, the same strip then shows that array;
 * - the two flip digits on the blueprint wall show a whole number the method returned, 0 to 99;
 * - whatever does not fit is not shown, and nothing stands in for it: an array of more than 12 numbers or a number that needs more than
 *   3 characters (the sign counts) leaves the strip empty, a returned array that does not fit clears the strip, a returned number outside
 *   0 to 99 darkens the digits. The results board still has the whole call.
 * The engine sends no in-between steps (no object frames: no constructor, field or method call), so none are shown.
 */
import type { IslandReply } from "@/components/world/host/islandScene";

export const STRIP_SLOTS = 12;
export const PLATE_CHARS = 3;
export const COUNTER_MAX = 99;

const INT_PATTERN = /^-?\d+$/;

/** Splits an array literal's top level: `{1, 2}` gives ["1", "2"]; `{}` gives []; null when it is not `{...}`. */
function splitLiteral(text: string): string[] | null {
  const trimmed = text.trim();
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return null;
  const inner = trimmed.slice(1, -1).trim();
  if (inner === "") return [];
  return inner.split(",").map((part) => part.trim());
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

/** A whole number literal such as `-7`, or null. */
export function parseInteger(literal: string): number | null {
  const text = literal.trim();
  return INT_PATTERN.test(text) ? Number(text) : null;
}

/** True when a plate can show this number: at most 3 characters, the minus sign included. */
export const fitsPlate = (n: number): boolean => Number.isSafeInteger(n) && String(n).length <= PLATE_CHARS;

/** True when the strip can show these numbers: 1 to 12 of them, each on a plate. */
export const fitsStrip = (values: ReadonlyArray<number>): boolean => values.length >= 1 && values.length <= STRIP_SLOTS && values.every(fitsPlate);

/** What the strip shows when the method returns. */
export type StripEnd =
  | { readonly kind: "same" }
  /** The array the method returned, on the plates (an empty array: no machines). */
  | { readonly kind: "array"; readonly values: ReadonlyArray<number> }
  /** An array came back that the plates cannot show: the strip empties. */
  | { readonly kind: "cleared" };

/** What the wall counter shows when the method returns. */
export type CounterEnd =
  | { readonly kind: "rest" }
  | { readonly kind: "number"; readonly value: number }
  /** A result the two digits cannot show: they go dark. */
  | { readonly kind: "dark" };

export interface StagePlan {
  /** The numbers on the strip as the case passed them, or null when there are none to show. */
  readonly start: ReadonlyArray<number> | null;
  readonly strip: StripEnd;
  readonly counter: CounterEnd;
}

export const EMPTY_PLAN: StagePlan = Object.freeze({ start: null, strip: Object.freeze({ kind: "same" as const }), counter: Object.freeze({ kind: "rest" as const }) });

/** Which numbers the reply puts on the strip and the counter, and what they become. */
export function planStage(reply: IslandReply): StagePlan {
  const call = reply.call ?? null;
  if (call === null) return EMPTY_PLAN;
  let start: ReadonlyArray<number> | null = null;
  for (const arg of call.args) {
    const values = parseIntArray(arg);
    if (values === null || values.length === 0) continue;
    start = fitsStrip(values) ? values : null;
    break;
  }
  const returned = call.returned === null || call.returned === undefined ? null : call.returned;
  if (returned === null) return { start, strip: { kind: "same" }, counter: { kind: "rest" } };
  const array = parseIntArray(returned);
  if (array !== null) {
    const fits = array.length === 0 || fitsStrip(array);
    return { start, strip: fits ? { kind: "array", values: array } : { kind: "cleared" }, counter: { kind: "rest" } };
  }
  const whole = parseInteger(returned);
  if (whole !== null && whole >= 0 && whole <= COUNTER_MAX) return { start, strip: { kind: "same" }, counter: { kind: "number", value: whole } };
  return { start, strip: { kind: "same" }, counter: { kind: "dark" } };
}

/** The numbers on the strip once the method has returned. */
export function stripAfter(plan: StagePlan): ReadonlyArray<number> {
  const start = plan.start ?? [];
  if (plan.strip.kind === "array") return plan.strip.values;
  if (plan.strip.kind === "cleared") return [];
  return start;
}
