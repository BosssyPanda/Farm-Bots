/**
 * The "Bossy explains" cards (design.md change 3). The words are the founder's, exactly as approved: the title, and for each
 * part (2 to 4, one colour each) the part's name and its sentence. Everything else is layout: the code as Java (or SQL) is normally
 * written, several lines, and where each part sits in it.
 * A part is 1 or more marks (a mark is a stretch of 1 code line, columns from..to, to exclusive) or, for "Both lines", a bracket over lines.
 * The cards live in 1 data file per island (lib/ui/cards/<island>.json, written from the approved words by a one-off script, marks
 * already found); the island page reads its own file only (lib/ui/islandCards.ts) and hands it to the kit (explainCardsContext.tsx).
 * A sentence changes only with the founder's yes.
 */
export interface CardMark {
  readonly line: number;
  readonly from: number;
  readonly to: number;
}

export interface CardPart {
  /** The part as the founder named it (it is not always literal code: "Both lines", "if, else if, else", "{ }"). */
  readonly part: string;
  readonly say: string;
  /** Where the part is in the code; empty for a bracket. */
  readonly marks: readonly CardMark[];
  /** "Both lines": a bracket beside these code lines (first and last, 0-based). */
  readonly bracket: readonly [first: number, last: number] | null;
}

export interface ExplainCard {
  /** The concept code the card opens on, such as "B2.3.3". */
  readonly topic: string;
  readonly title: string;
  /** The code, one entry per line, indent as spaces. */
  readonly code: readonly string[];
  /** 2 to 4 parts: one colour each. */
  readonly parts: readonly CardPart[];
}

/** One card as the island's data file has it: marks as [line, from, to]. */
export interface RawCard {
  readonly topic: string;
  readonly title: string;
  readonly code: readonly string[];
  readonly parts: readonly { readonly part: string; readonly say: string; readonly marks: readonly (readonly [number, number, number])[]; readonly bracket: readonly [number, number] | null }[];
}

/** The cards of an island's data file; a mark outside its line, or a part with no place at all, throws. */
export function cardsFromRaw(raw: readonly RawCard[]): readonly ExplainCard[] {
  return raw.map((card) => {
    if (card.parts.length < 2 || card.parts.length > 4) throw new RangeError(`card ${card.topic} has ${card.parts.length} parts, not 2 to 4`);
    return {
      topic: card.topic,
      title: card.title,
      code: card.code,
      parts: card.parts.map((part) => {
        if (part.marks.length === 0 && part.bracket === null) throw new RangeError(`card ${card.topic}: the part "${part.part}" has no mark and no bracket`);
        const marks = part.marks.map(([line, from, to]) => {
          const row = card.code[line];
          if (row === undefined || from < 0 || to <= from || to > row.length) throw new RangeError(`card ${card.topic}: a mark of "${part.part}" is outside the code`);
          return { line, from, to };
        });
        return { part: part.part, say: part.say, marks, bracket: part.bracket };
      }),
    };
  });
}

const HANDED_ON = new Set<string>();

/** The player went from this topic's card to the whole lesson ("All steps"): the lesson's first step does not open the card again. In memory only, nothing saved. */
export function handCardOn(topic: string): void {
  HANDED_ON.add(topic);
}

/** True once `handCardOn` ran for the topic, until `resetHandedOn`. */
export function cardHandedOn(topic: string): boolean {
  return HANDED_ON.has(topic);
}

export function resetHandedOn(): void {
  HANDED_ON.clear();
}
