/**
 * Answer checking for the lesson steps the browser runs (docs/design/step-screen-data.md on m1-foundation): pure, no stores.
 * Predict: right when the picked index equals the key. Fill: a typed form that equals an accepted form piece by piece is right,
 * case included and spaces ignored where Java ignores them (docs/content/steps.md); a listed wrong form shows its reason; a form that differs only in capitals, or that has
 * brackets, a dot or a semicolon around an accepted name, shows its approved line (founder, 2026-12-22); any other text shows
 * the blank's "otherwise" line.
 */
import { KIT_COPY } from "@/components/screens/kit/copy";
import type { LessonBlank } from "@/lib/ui/lessonSteps";

/** One blank in the file text: 8 underscores. */
export const BLANK_MARK = /_{8}/g;

export interface PredictCheck {
  readonly right: boolean;
}

export function checkPredict(picked: number, right: number): PredictCheck {
  return { right: picked === right };
}

export interface BlankCheck {
  readonly right: boolean;
  /** The line to show for a wrong blank; null when right. */
  readonly line: string | null;
  /** The typed text, trimmed. */
  readonly typed: string;
}

/** Java's own pieces: a name, a number, a text in quotes, an operator, any other sign. */
const PIECE = /[\p{L}_$][\p{L}\p{N}_$]*|\d[\w.]*|"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|>>>=|>>>|<<=|>>=|<<|>>|->|::|\+\+|--|&&|\|\||[-+*/%&|^!=<>]=|\S/gu;

/** The text with 1 space between its pieces: mid+1 equals mid + 1, but i + + does not equal i++. */
const pieces = (text: string): string => (text.match(PIECE) ?? []).join(" ");

export function checkBlank(blank: LessonBlank, value: string): BlankCheck {
  const typed = value.trim();
  const own = pieces(typed);
  if (blank.accepted.some((form) => pieces(form) === own)) return { right: true, line: null, typed };
  const listed = blank.wrong.find((wrong) => pieces(wrong.form) === own);
  if (listed !== undefined) return { right: false, line: listed.reason, typed };
  return { right: false, line: nearMiss(blank, typed) ?? blank.otherwise, typed };
}

/** Brackets, a dot or a semicolon at either end of what was typed. */
const WRAPPING = /^[()[\]{}.;]+|[()[\]{}.;]+$/g;

/** The approved line for a typed form that is an accepted name in the wrong capitals or with wrapping; null for any other text. */
function nearMiss(blank: LessonBlank, typed: string): string | null {
  const lower = pieces(typed).toLowerCase();
  if (blank.accepted.some((form) => pieces(form).toLowerCase() === lower)) return KIT_COPY.capitalsOnly;
  const bare = typed.replace(WRAPPING, "");
  if (bare === typed || bare === "") return null;
  const bareLower = pieces(bare).toLowerCase();
  return blank.accepted.some((form) => pieces(form).toLowerCase() === bareLower) ? KIT_COPY.wrapped : null;
}

export interface FillCheck {
  readonly right: boolean;
  readonly blanks: readonly BlankCheck[];
}

export function checkFill(blanks: readonly LessonBlank[], values: readonly string[]): FillCheck {
  const results = blanks.map((blank, index) => checkBlank(blank, values[index] ?? ""));
  return { right: results.every((result) => result.right), blanks: results };
}

/** One piece of a code line: text, or the number of the blank that stands there (0-based, counted over the whole file). */
export type LinePiece = { readonly kind: "text"; readonly text: string } | { readonly kind: "blank"; readonly index: number };

export function splitBlanks(code: string): readonly (readonly LinePiece[])[] {
  let next = 0;
  return code.split("\n").map((line) => {
    const pieces: LinePiece[] = [];
    let from = 0;
    for (const match of line.matchAll(BLANK_MARK)) {
      if (match.index > from) pieces.push({ kind: "text", text: line.slice(from, match.index) });
      pieces.push({ kind: "blank", index: next });
      next += 1;
      from = match.index + match[0].length;
    }
    if (from < line.length || pieces.length === 0) pieces.push({ kind: "text", text: line.slice(from) });
    return pieces;
  });
}

/** XP a step paid is read from the save; this is only the try number: wrong checks so far, plus one. */
export function solvedOnTry(wrongChecks: number): number {
  return wrongChecks + 1;
}
