/**
 * Answer checking for the lesson steps the browser runs (docs/design/step-screen-data.md on m1-foundation): pure, no stores.
 * Predict: right when the picked index equals the key. Fill: a typed form (trimmed at both ends) that equals an accepted form
 * exactly is right, case included; a listed wrong form shows its reason; any other text shows the blank's "otherwise" line.
 */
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

export function checkBlank(blank: LessonBlank, value: string): BlankCheck {
  const typed = value.trim();
  if (blank.accepted.includes(typed)) return { right: true, line: null, typed };
  const listed = blank.wrong.find((wrong) => wrong.form === typed);
  return { right: false, line: listed === undefined ? blank.otherwise : listed.reason, typed };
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
