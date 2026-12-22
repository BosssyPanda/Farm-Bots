/**
 * Where the parts of a "Bossy explains" card sit, and how their sentences line up under the code (design.md change 3).
 * Pure rules, no DOM: the sheet measures the page and asks these functions for numbers.
 *
 * Layout in one paragraph: the code is shown line by line. Right under each code line stand the sentences of the parts
 * whose wire starts on that line ("its own code line"). A wire drops from its part to its sentence and never touches a letter:
 * it starts on an underline below the letters, and every sentence of a line is a slip that ends before the next wire. The slips
 * of one line are stacked in the order of their wires from left to right, each one wider than the one above it, so a wire
 * always passes to the right of the slips above its own. Wires that start too close together bend once, below the code,
 * to a wider spacing. Three parts are not one stretch of text: "Both lines" is a bracket in the margin, and a part with
 * several marks ("{ }", "if, else if, else") joins its marks through the margin to the last one, which holds its wire.
 */
import type { CardMark, ExplainCard } from "./explainCards";

export interface PlacedMark extends CardMark {
  readonly part: number;
  /** How many other marks of the line contain this one: 0 is the outermost, underlined closest to the letters. */
  readonly depth: number;
}

function contains(outer: PlacedMark | (CardMark & { part: number }), inner: CardMark & { part: number }): boolean {
  if (outer.line !== inner.line || inner.from < outer.from || inner.to > outer.to) return false;
  const same = inner.from === outer.from && inner.to === outer.to;
  return !same || outer.part < inner.part;
}

/** Every mark of the card with its nesting depth on its line. */
export function placeMarks(card: ExplainCard): readonly PlacedMark[] {
  const all = card.parts.flatMap((part, index) => part.marks.map((mark) => ({ ...mark, part: index })));
  return all.map((mark) => ({ ...mark, depth: all.filter((other) => other !== mark && contains(other, mark)).length }));
}

/** For every character of every code line, the part that colours it (the innermost mark on it), or -1. */
export function charParts(card: ExplainCard): readonly (readonly number[])[] {
  const marks = placeMarks(card);
  return card.code.map((text, line) =>
    Array.from({ length: text.length }, (_, col) => {
      let best: PlacedMark | null = null;
      for (const mark of marks) {
        if (mark.line !== line || col < mark.from || col >= mark.to) continue;
        if (best === null || mark.depth > best.depth) best = mark;
      }
      return best === null ? -1 : best.part;
    }),
  );
}

/** The longest code line, in characters. */
export function widestLine(card: ExplainCard): number {
  return card.code.reduce((widest, text) => Math.max(widest, text.length), 1);
}

export interface Wire {
  readonly part: number;
  /** The mark that holds the wire (a part with several marks: its last one); null for a bracket. */
  readonly mark: PlacedMark | null;
  /** The code line whose group of sentences holds this part's slip. */
  readonly line: number;
  /** Where the wire leaves the underline, in columns from the start of the line (fractions allowed). */
  readonly col: number;
  /** True when the whole mark is covered by marks inside it: the wire leaves from the left end of the underline instead (the covering mark's wire is to its right). */
  readonly hook: boolean;
}

/** The columns of `mark` not covered by marks inside it, as [from, to) stretches. */
function freeStretches(mark: PlacedMark, marks: readonly PlacedMark[]): readonly (readonly [number, number])[] {
  const inside = marks.filter((other) => other !== mark && other.line === mark.line && contains(mark, other)).sort((a, b) => a.from - b.from);
  const stretches: [number, number][] = [];
  let at = mark.from;
  for (const child of inside) {
    if (child.from > at) stretches.push([at, child.from]);
    at = Math.max(at, child.to);
  }
  if (at < mark.to) stretches.push([at, mark.to]);
  return stretches;
}

/** The wire of every part, and the line it belongs to. */
export function wiresOf(card: ExplainCard): readonly Wire[] {
  const marks = placeMarks(card);
  return card.parts.map((part, index): Wire => {
    const own = marks.filter((mark) => mark.part === index);
    const last = own[own.length - 1] ?? null;
    if (last === null) {
      const bracket = part.bracket;
      if (bracket === null) throw new RangeError(`the part "${part.part}" has no mark and no bracket`);
      return { part: index, mark: null, line: bracket[1], col: 0, hook: false };
    }
    const free = freeStretches(last, marks);
    if (free.length === 0) return { part: index, mark: last, line: last.line, col: last.from - 0.6, hook: true };
    const widest = free.reduce((best, stretch) => (stretch[1] - stretch[0] > best[1] - best[0] ? stretch : best));
    return { part: index, mark: last, line: last.line, col: (widest[0] + widest[1]) / 2, hook: false };
  });
}

/**
 * The wires of one code line in the order of their slips: wires that drop from a mark, left to right (ties keep the
 * founder's order), then bracket wires, which come in from the margin.
 */
export function groupOf(card: ExplainCard, line: number): readonly Wire[] {
  const here = wiresOf(card).filter((wire) => wire.line === line);
  const drops = here.filter((wire) => wire.mark !== null).sort((a, b) => a.col - b.col || a.part - b.part);
  return [...drops, ...here.filter((wire) => wire.mark === null)];
}

export interface SlipBox {
  readonly part: number;
  /** The slip's width in px. */
  readonly width: number;
  /** Where the wire comes down onto the slip (px from the start of the code), or null for a bracket wire. */
  readonly dropX: number | null;
}

export interface GroupLayout {
  readonly slips: readonly SlipBox[];
  /** The largest sideways move of any wire, in px. */
  readonly shift: number;
}

export interface GroupMeasure {
  /** Width of the paper's writing area in px. */
  readonly width: number;
  /** The narrowest a slip may be when another slip follows it, in px; `minSlips` (parallel to the wires) sets it per slip. */
  readonly minSlip: number;
  readonly minSlips?: readonly number[];
  /** Gap kept between two wires, in px. */
  readonly step?: number;
  /** How far a slip reaches past its own wire, in px. */
  readonly reach?: number;
}

/** The slips of one code line: `anchors` are the wires' px positions in `groupOf` order (null for a bracket wire). */
export function layoutGroup(wires: readonly Wire[], anchors: readonly (number | null)[], { width, minSlip, minSlips, step = 18, reach = 8 }: GroupMeasure): GroupLayout {
  const drops = wires
    .map((wire, i) => ({ wire, anchor: anchors[i], least: minSlips?.[i] ?? minSlip }))
    .filter((entry): entry is { wire: Wire; anchor: number; least: number } => entry.anchor !== null && entry.anchor !== undefined);
  const xs: number[] = [];
  drops.forEach((entry, k) => {
    const previous = xs[k - 1];
    // Only a slip with another one after it needs to be wide enough to read; the last one of a line is the full width.
    const wide = drops.length > 1 && k < drops.length - 1 ? Math.max(entry.anchor, entry.least - reach) : entry.anchor;
    xs.push(previous === undefined ? wide : Math.max(wide, previous + step));
  });
  const limit = width - 10;
  for (let k = drops.length - 1; k >= 0; k -= 1) xs[k] = Math.min(xs[k] ?? 0, limit - (drops.length - 1 - k) * step);
  let shift = 0;
  const slips: SlipBox[] = drops.map((entry, k) => {
    const x = xs[k] ?? entry.anchor;
    shift = Math.max(shift, Math.abs(x - entry.anchor));
    return { part: entry.wire.part, width: k === drops.length - 1 ? width : Math.min(width, x + reach), dropX: x };
  });
  const rails: SlipBox[] = wires.filter((wire) => wire.mark === null).map((wire) => ({ part: wire.part, width, dropX: null }));
  return { slips: [...slips, ...rails], shift };
}

/** The size of the code for a paper `width` px wide: the base size, or smaller so the widest line fits (never below `floor`). */
export function codeSize(card: ExplainCard, width: number, base: number, floor: number, advance = 0.6): number {
  const fit = Math.floor((width / (widestLine(card) * advance)) * 4) / 4;
  return Math.max(floor, Math.min(base, fit));
}
