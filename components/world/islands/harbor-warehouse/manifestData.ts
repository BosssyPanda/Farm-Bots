/**
 * What Harbor Warehouse's manifest row shows for a method challenge's reply, from the engine's own data and nothing else
 * (contract v2 `run.call`). Pure: no three.
 *
 * Every challenge here is a method the tests call with arrays, and the engine sends one frame for it (the `end` frame): no
 * push, pop, enqueue, link or drop steps, no stack or queue state. So the dock shows only the real start and the real end.
 *
 * The row has 12 crates along the pallet's line. Each carries a number plate (a whole number, -9 to 99). The array on show
 * is the first array argument of the visible call. It FITS when it is a flat list of 1 to 12 whole numbers in that range.
 * Anything else (names, a grid, more than 12 items, a number beyond the plate, no array at all) does not fit: the row then
 * shows nothing of it, never a stand-in, and the results board has the call.
 *
 * What the method returned is the end: when it is an int[] that fits, the crates relabel to it (the sample's sink, change and
 * rise); a number, a boolean or a String is no array, so the row stays as the case passed it.
 */
import type { IslandReply } from "@/components/world/host/islandScene";

export const MANIFEST_SLOTS = 12;
/** The plate's font (numberBoxes.mjs) has two glyphs: "-9" to "99". */
export const MIN_LABEL = -9;
export const MAX_LABEL = 99;

export type ManifestPlan =
  | {
      readonly kind: "row";
      /** The numbers as the case passed them, left to right. */
      readonly start: ReadonlyArray<number>;
      /** The numbers the method returned, when that is an int[] that fits; null: no array came back. */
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

/** True when the row can show these numbers (see the header). */
export function fitsManifest(values: ReadonlyArray<number>): boolean {
  return values.length >= 1 && values.length <= MANIFEST_SLOTS && values.every((v) => Number.isInteger(v) && v >= MIN_LABEL && v <= MAX_LABEL);
}

/** Which array the reply puts on the row, and what the method returned, or why nothing. */
export function planManifest(reply: IslandReply): ManifestPlan {
  const call = reply.call ?? null;
  if (call === null) return { kind: "none", why: "the run has no visible call" };
  for (const arg of call.args) {
    const values = parseIntArray(arg);
    if (values === null) continue;
    if (!fitsManifest(values)) return { kind: "none", why: `${call.method}'s array of ${values.length} numbers does not fit the 12 crates` };
    const returned = call.returned === null || call.returned === undefined ? null : parseIntArray(call.returned);
    return { kind: "row", start: values, end: returned !== null && fitsManifest(returned) ? returned : null };
  }
  return { kind: "none", why: `${call.method} has no whole-number array argument` };
}
