/**
 * Answer checking for the lesson steps the browser runs (docs/design/step-screen-data.md on m1-foundation): pure, no stores.
 * Predict: right when the picked index equals the key. Fill: a typed form that equals an accepted form piece by piece is right,
 * case included and spaces ignored where Java ignores them (docs/content/steps.md); a listed wrong form shows its reason; a form that differs only in capitals, or that has
 * brackets, a dot or a semicolon around an accepted name, shows its approved line (founder, 2026-12-22); any other text shows
 * the blank's "otherwise" line.
 */
import { KIT_COPY } from "@/components/screens/kit/copy";
import type { Ask, Fix } from "@/lib/client/fixNote";
import { decideWord } from "@/lib/client/wordRepair";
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

/** Where Enter goes from a blank: the next one that is still empty, going round; null when no other blank is empty. */
export function nextEmptyBlank(values: readonly string[], from: number): number | null {
  for (let step = 1; step < values.length; step += 1) {
    const at = (from + step) % values.length;
    if ((values[at] ?? "").trim() === "") return at;
  }
  return null;
}

export interface FillCheck {
  readonly right: boolean;
  readonly blanks: readonly BlankCheck[];
}

export function checkFill(blanks: readonly LessonBlank[], values: readonly string[]): FillCheck {
  const results = blanks.map((blank, index) => checkBlank(blank, values[index] ?? ""));
  return { right: results.every((result) => result.right), blanks: results };
}

/** A plain word: letters, digits and _ only, starting with a letter. Blanks of any other shape (numbers, signs, quotes, calls) are never repaired. */
const PLAIN_WORD = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const WORDS_IN = /[A-Za-z_$][A-Za-z0-9_$]*/g;

/** Java's own words: known everywhere, so a typed one is never replaced by another word. */
const JAVA_WORDS = [
  "abstract", "boolean", "break", "byte", "case", "catch", "char", "class", "continue", "default", "do", "double", "else", "extends", "final", "finally", "float", "for", "if", "implements", "import", "instanceof", "int", "interface", "long", "new", "null", "package", "private", "protected", "public", "return", "short", "static", "super", "switch", "this", "throw", "throws", "true", "false", "try", "void", "while", "String",
];

/** What repairing the blanks of a Fill gave: the new texts, what was changed (shared form, `line` is the blank number), or 2 words to ask about. */
export interface FillRepair {
  readonly values: readonly string[];
  readonly fixes: readonly Fix[];
  readonly ask: Ask | null;
}

/**
 * Small typos in the blanks of a Fill (autocorrect rules 2, 3, 6, 8): only a plain word that is no accepted form and no listed
 * slip (a slip in capitals only is a typo), and only when it is within the edit limit of 1 accepted word of its own blank. The known words of a blank are its
 * accepted forms and every other name in the step's program, so a typo between 2 real names asks and a real name is never
 * replaced. All or nothing: the repair stands only when every blank is right afterwards; at most 3 blanks.
 */
export function repairFill(blanks: readonly LessonBlank[], values: readonly string[], code: string, fileName: string, caseless = false): FillRepair | null {
  const key = (word: string): string => (caseless ? word.toLowerCase() : word);
  const known = new Set<string>(JAVA_WORDS.map(key));
  for (const word of code.replace(BLANK_MARK, " ").match(WORDS_IN) ?? []) known.add(key(word));
  for (const blank of blanks) for (const form of blank.accepted) if (PLAIN_WORD.test(form)) known.add(key(form));
  const isRight = (blank: LessonBlank, typed: string): boolean => (caseless ? blank.accepted.some((form) => form.toLowerCase() === typed.toLowerCase()) : checkBlank(blank, typed).right);
  const out = [...values];
  const fixes: Fix[] = [];
  for (let i = 0; i < blanks.length; i += 1) {
    const blank = blanks[i]!;
    const typed = (values[i] ?? "").trim();
    if (isRight(blank, typed)) continue;
    if (!PLAIN_WORD.test(typed) || known.has(key(typed))) return null;
    // A listed slip keeps its own line, except the right word in the wrong capitals: that is a typo everywhere (owner pick, 2026-12-23).
    const onlyCapitals = blank.accepted.some((form) => form.toLowerCase() === typed.toLowerCase());
    if (!onlyCapitals && blank.wrong.some((wrong) => pieces(wrong.form) === pieces(typed))) return null;
    const own = blank.accepted.filter((form) => PLAIN_WORD.test(form));
    if (own.length === 0) return null;
    const pool = new Set<string>(own);
    for (const word of code.replace(BLANK_MARK, " ").match(WORDS_IN) ?? []) pool.add(word);
    for (const other of blanks) for (const form of other.accepted) if (PLAIN_WORD.test(form)) pool.add(form);
    const decision = decideWord(typed, pool);
    if (decision.kind === "none") return null;
    if (decision.kind === "ask") {
      if (!decision.options.some((option) => own.includes(option))) return null;
      return { values, fixes: [], ask: { file: fileName, line: i + 1, col: 1, endCol: typed.length + 1, from: typed, options: [decision.options[0], decision.options[1]] } };
    }
    if (!own.includes(decision.to)) return null;
    out[i] = decision.to;
    fixes.push({ file: fileName, line: i + 1, col: 1, endCol: decision.to.length + 1, from: typed, to: decision.to });
  }
  if (fixes.length === 0 || fixes.length > 3) return null;
  return blanks.every((blank, i) => isRight(blank, (out[i] ?? "").trim())) ? { values: out, fixes, ask: null } : null;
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
