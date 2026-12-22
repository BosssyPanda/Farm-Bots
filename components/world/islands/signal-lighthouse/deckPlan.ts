/**
 * What a run puts on the Signal Deck, from what the engine really sent. Every challenge on this island is a method the hidden tests call, and
 * the engine sends one `end` frame plus the visible call (the arguments as Java literals, what the method returned, and what was expected:
 * contract v2 `run.call`), so the deck shows the real start (the arguments) and the real end (the returned value), and nothing between:
 * - ones and zeros: toBinary and toHex start on the counter with the number; fromBinary and fromHex start on the lamps (bits) and the
 *   two hex boards; the end is what the method returned, in the lamps, the hex boards or the counter.
 * - signal codes: encode's returned codes light the 8 lamps one after another (the codes are the end, shown in order; the text it was given has
 *   no letter shapes in the 3 x 5 font, so the start is a dark deck); decode starts on its codes in order and ends nowhere (text is not drawn).
 * - signal lamp: the levers show the arguments, the Signal Lamp and the main wire the returned boolean.
 * - truth board: table's 8 returned values fill the output column; same lights or darkens the Signal Lamp.
 * - wire it up: the number is on the counter; the returned rows (3 or fewer) set the gate sockets.
 * What does not fit leaves the start; the results card has the value. A returned value that differs from the expected one is drawn in red.
 * Pure: no three. The parsers read Java literals ("131", "\"gpICV\"", "{0, 1}", "{{0, 0, 1}, {2, 2, 0}}", "true").
 */
import { AMBIENT, BLANK, LAMP_COUNT, TRUTH_ROWS, type DeckState, type GateName, type LampTone } from "@/components/world/blocky/islands/lighthouse/deckReadout.mjs";
import type { IslandReply } from "@/components/world/host/islandScene";

export { AMBIENT, BLANK };

export type DeckPlan =
  | {
      readonly kind: "deck";
      /** The arguments, drawn as far as they fit. */
      readonly start: DeckState;
      /** Codes shown in turn after the start (encode's returned codes, decode's given ones); the last one stays. */
      readonly steps: ReadonlyArray<DeckState>;
      /** The returned value, drawn; null when it does not fit (the start stays). */
      readonly end: DeckState | null;
      /** The method returned something other than what was expected. */
      readonly mismatch: boolean;
    }
  | { readonly kind: "none"; readonly why: string };

const MAX_COUNTER_DIGITS = 3;
const GATE_BY_CODE: ReadonlyArray<GateName> = ["AND", "OR", "NOT"];

export function parseInteger(literal: string | null | undefined): number | null {
  if (typeof literal !== "string" || !/^-?\d+$/.test(literal.trim())) return null;
  const n = Number(literal.trim());
  return Number.isSafeInteger(n) ? n : null;
}

export function parseBoolean(literal: string | null | undefined): boolean | null {
  const text = literal?.trim();
  return text === "true" ? true : text === "false" ? false : null;
}

export function parseText(literal: string | null | undefined): string | null {
  if (typeof literal !== "string") return null;
  const match = /^"((?:[^"\\]|\\.)*)"$/.exec(literal.trim());
  if (match === null) return null;
  return match[1].replace(/\\(["\\nt])/g, (_all, c: string) => (c === "n" ? "\n" : c === "t" ? "\t" : c));
}

/** "{1, 2, 3}" or "{}" as whole numbers, or null. */
export function parseIntArray(literal: string | null | undefined): number[] | null {
  const match = typeof literal === "string" ? /^\{\s*(-?\d+(?:\s*,\s*-?\d+)*)?\s*\}$/.exec(literal.trim()) : null;
  if (match === null) return null;
  return match[1] === undefined ? [] : match[1].split(",").map((part) => Number(part.trim()));
}

/** "{{0, 0, 1}, {2, 2, 0}}" as rows of whole numbers, or null. */
export function parseIntMatrix(literal: string | null | undefined): number[][] | null {
  const text = typeof literal === "string" ? literal.trim() : "";
  if (!text.startsWith("{") || !text.endsWith("}")) return null;
  const inner = text.slice(1, -1).trim();
  if (inner === "") return [];
  const rows: number[][] = [];
  const pattern = /\{[^{}]*\}/g;
  let consumed = 0;
  let match = pattern.exec(inner);
  while (match !== null) {
    const row = parseIntArray(match[0]);
    if (row === null) return null;
    rows.push(row);
    consumed += match[0].length;
    match = pattern.exec(inner);
  }
  // only commas and spaces may stand between the rows
  return inner.replace(/\{[^{}]*\}/g, "").replace(/[,\s]/g, "") === "" && consumed > 0 ? rows : null;
}

const toneOf = (on: boolean, wrong: boolean): LampTone => (on ? (wrong ? "red" : "on") : "off");

/** An 8-bit string (1 to 8 digits, most significant first) on the 8 lamps, right-aligned like a byte; null when it is not one. */
export function lampsOfBits(bits: string, wrong = false): LampTone[] | null {
  if (!/^[01]{1,8}$/.test(bits)) return null;
  const padded = bits.padStart(LAMP_COUNT, "0");
  return Array.from(padded, (c) => toneOf(c === "1", wrong));
}

const withState = (patch: Partial<DeckState>, base: DeckState = BLANK): DeckState => ({ ...base, ...patch });
const counterOf = (n: number | null): string | null => (n !== null && n >= 0 && String(n).length <= MAX_COUNTER_DIGITS ? String(n) : null);
const hexOf = (text: string): string[] | null => (/^[0-9A-Fa-f]{1,2}$/.test(text) ? Array.from(text.toUpperCase().padStart(2, " ")).map((c) => (c === " " ? "" : c)) : null);
const hexPair = (text: string): ReadonlyArray<string | null> | null => {
  const glyphs = hexOf(text);
  return glyphs === null ? null : glyphs.map((g) => (g === "" ? null : g));
};
const sameText = (returned: string | null, expected: string | null | undefined): boolean => expected === null || expected === undefined || returned === expected;

/** Reads the visible call of a reply and decides what the deck shows. */
export function planDeck(reply: IslandReply): DeckPlan {
  const call = reply.call ?? null;
  if (call === null) return { kind: "none", why: "the run has no visible call" };
  const { method, args, returned, expected } = call;
  const a0 = args[0];
  const wrong = (matches: boolean): boolean => expected !== null && expected !== undefined && !matches;
  const deck = (start: DeckState, end: DeckState | null, mismatch = false, steps: ReadonlyArray<DeckState> = []): DeckPlan => ({ kind: "deck", start, steps, end, mismatch });

  switch (method) {
    case "toBinary": {
      const n = parseInteger(a0);
      const counter = counterOf(n);
      if (counter === null) return { kind: "none", why: "the number does not fit the 3-digit counter" };
      const start = withState({ counter });
      const bits = parseText(returned);
      const bad = wrong(sameText(returned ?? null, expected));
      const lamps = bits === null ? null : lampsOfBits(bits, bad);
      return deck(start, lamps === null && bits !== "" ? null : withState({ counter, counterTone: bad ? "red" : "on", lamps: lamps ?? BLANK.lamps }), bad);
    }
    case "fromBinary": {
      const bits = parseText(a0);
      const lamps = bits === null ? null : lampsOfBits(bits);
      if (lamps === null) return { kind: "none", why: "the bits do not fit the 8 lamps" };
      const start = withState({ lamps });
      const n = parseInteger(returned);
      const counter = counterOf(n);
      const bad = wrong(sameText(returned ?? null, expected));
      return deck(start, counter === null ? null : withState({ lamps, counter, counterTone: bad ? "red" : "on" }), bad);
    }
    case "toHex": {
      const n = parseInteger(a0);
      const counter = counterOf(n);
      if (counter === null) return { kind: "none", why: "the number does not fit the 3-digit counter" };
      const start = withState({ counter });
      const text = parseText(returned);
      const hex = text === null ? null : hexPair(text);
      const bad = wrong(sameText(returned ?? null, expected));
      return deck(start, hex === null && text !== "" ? null : withState({ counter, hex: hex ?? BLANK.hex, counterTone: bad ? "red" : "on" }), bad);
    }
    case "fromHex": {
      const text = parseText(a0);
      const hex = text === null ? null : hexPair(text);
      if (hex === null) return { kind: "none", why: "the hex digits do not fit the 2 boards" };
      const start = withState({ hex });
      const counter = counterOf(parseInteger(returned));
      const bad = wrong(sameText(returned ?? null, expected));
      return deck(start, counter === null ? null : withState({ hex, counter, counterTone: bad ? "red" : "on" }), bad);
    }
    case "encode": {
      const text = parseText(returned);
      const codes = text === null || text === "" ? null : text.split(" ");
      const bad = wrong(sameText(returned ?? null, expected));
      if (codes === null || codes.length > LAMP_COUNT || codes.some((code) => !/^[01]{8}$/.test(code))) return deck(BLANK, null, bad);
      const steps = codes.map((code) => withState({ lamps: lampsOfBits(code, bad) ?? BLANK.lamps, counterTone: bad ? "red" : "on" }));
      return deck(BLANK, steps[steps.length - 1], bad, steps);
    }
    case "decode": {
      const text = parseText(a0);
      const codes = text === null || text === "" ? null : text.split(" ");
      if (codes === null || codes.length > LAMP_COUNT || codes.some((code) => !/^[01]{8}$/.test(code))) return { kind: "none", why: "the codes do not fit the lamps" };
      const steps = codes.map((code) => withState({ lamps: lampsOfBits(code) ?? BLANK.lamps }));
      return deck(steps[0], null, wrong(sameText(returned ?? null, expected)), steps);
    }
    case "imageBytes": {
      const counter = counterOf(parseInteger(returned));
      const bad = wrong(sameText(returned ?? null, expected));
      return deck(BLANK, counter === null ? null : withState({ counter, counterTone: bad ? "red" : "on" }), bad);
    }
    case "nand":
    case "nor":
    case "xor":
    case "xnor":
    case "lampOn": {
      const inputs = args.map(parseBoolean);
      if (inputs.length === 0 || inputs.length > 3 || inputs.some((v) => v === null)) return { kind: "none", why: "the arguments are not true or false" };
      const levers = [0, 1, 2].map((i) => (i < inputs.length ? (inputs[i] ? 1 : 0) : null)) as DeckState["levers"];
      const start = withState({ levers });
      const out = parseBoolean(returned);
      const bad = wrong(sameText(returned ?? null, expected));
      return deck(start, out === null ? null : withState({ levers, main: out ? "on" : "off", signal: out ? "on" : "off" }), bad);
    }
    case "table": {
      const out = parseIntArray(returned);
      const fits = out !== null && out.length === TRUTH_ROWS && out.every((v) => v === 0 || v === 1);
      const bad = wrong(sameText(returned ?? null, expected));
      return deck(BLANK, fits ? withState({ truth: { row: null, out, ambient: false } }) : null, bad);
    }
    case "same": {
      const out = parseBoolean(returned);
      const bad = wrong(sameText(returned ?? null, expected));
      return deck(BLANK, out === null ? null : withState({ signal: out ? "on" : "off", main: out ? "on" : "off" }), bad);
    }
    case "circuit": {
      const counter = counterOf(parseInteger(a0));
      const start = withState({ counter: counter ?? "" });
      const rows = parseIntMatrix(returned);
      const fits = rows !== null && rows.length > 0 && rows.length <= 3 && rows.every((row) => row.length === 3 && row[0] >= 0 && row[0] < GATE_BY_CODE.length);
      const bad = wrong(sameText(returned ?? null, expected));
      if (!fits) return deck(start, null, bad);
      const sockets = [0, 1, 2].map((i) => (i < rows.length ? GATE_BY_CODE[rows[i][0]] : null));
      return deck(start, withState({ counter: counter ?? "", sockets }), bad);
    }
    default:
      return { kind: "none", why: `${method} has nothing the deck can draw` };
  }
}
