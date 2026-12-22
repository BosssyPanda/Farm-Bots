/**
 * The Basics tutorial's words, exactly as the approved words file has them (words.json is that file, copied
 * unchanged). The model and motion fields describe the 3D scene for the stage; the screen reads the rest.
 */
import raw from "./words.json";
import { BASICS_LABEL, STEP_COUNT as FIXED_STEP_COUNT } from "./size";

export type TryKind = "pick" | "tap" | "tile" | "add" | "count" | "sort" | "key" | "text" | "build";

export interface StepTry {
  readonly kind: TryKind;
  readonly ask: string;
  readonly right: string;
  readonly wrong?: string;
  /** Sort: the answer for each wrong value, by the value's text. */
  readonly wrongFor?: Readonly<Record<string, string>>;
  /** Build: the answer for a wrong piece, by the place it was put at (0 first). */
  readonly wrongAt?: readonly string[];
  readonly options?: readonly string[];
  readonly max?: number;
}

export interface BasicsStep {
  readonly n: number;
  readonly id: string;
  readonly title: string;
  readonly speech?: string;
  readonly text: string;
  readonly java: string | null;
  readonly word: string;
  readonly wordLine?: string;
  readonly try: StepTry;
  readonly finale?: string;
}

export interface GlossaryTerm {
  readonly term: string;
  readonly means: string;
  readonly example: string | null;
  /** The step that teaches the term; null for words the islands teach. */
  readonly step: number | null;
}

export interface GlossaryGroup {
  readonly group: string;
  readonly terms: readonly GlossaryTerm[];
}

export interface BasicsChapter {
  readonly id: string;
  readonly title: string;
  readonly steps: readonly number[];
}

export interface BasicsButtons {
  readonly basics: string;
  readonly next: string;
  readonly back: string;
  readonly skip: string;
  readonly glossary: string;
  readonly closeGlossary: string;
  readonly showStep: string;
  readonly toIslands: string;
  readonly progress: string;
  readonly tryLabel: string;
}

export interface BasicsWords {
  readonly chapters: readonly BasicsChapter[];
  readonly buttons: BasicsButtons;
  readonly steps: readonly BasicsStep[];
  readonly glossary: readonly GlossaryGroup[];
  readonly homeFarmGreeting: { readonly today: readonly string[]; readonly proposedAfterTutorial: readonly string[] };
}

export const BASICS_WORDS = raw as unknown as BasicsWords;
export const BASICS_STEPS: readonly BasicsStep[] = BASICS_WORDS.steps;
export const STEP_COUNT = BASICS_STEPS.length;
if (STEP_COUNT !== FIXED_STEP_COUNT || BASICS_WORDS.buttons.basics !== BASICS_LABEL) throw new Error("lib/ui/basics/size.ts does not match words.json");

/** Words the screen shows that words.json does not have: all of them are in the approved pictures. */
export const BASICS_SCREEN_COPY = {
  /** The small label above the new word (approved picture, step 9: WORD variable). */
  wordLabel: "Word",
  /** The h1 for screen readers: the approved button word. */
  pageHeading: "Basics",
  pageTitle: "Basics · Aetherscript",
} as const;

/** DRAFT, not in the approved words: shown only when the 3D view cannot start. Founder to rule (needsFounder). */
export const BASICS_DRAFT_COPY = {
  stageFailed: "The 3D view could not start. You can still read every step.",
} as const;

export function stepAt(n: number): BasicsStep {
  const step = BASICS_STEPS[n - 1];
  if (step === undefined) throw new RangeError(`Basics has no step ${n}`);
  return step;
}

/** "Step 9 of 14": the approved progress words with the step number. */
export function progressText(n: number): string {
  return BASICS_WORDS.buttons.progress.replace("9", String(n)).replace("14", String(STEP_COUNT));
}

/** The try's ask without a leading "Your turn." (step 9 repeats the label above it). */
export function askText(step: BasicsStep): string {
  return step.try.ask.replace(/^Your turn\.\s*/, "");
}

/**
 * The answer's words for an outcome: right, or the wrong words the step has for what was pressed.
 * `say` fills {n}, {x} and {y}; a sort step names the wrong value in say.value, a build step the
 * place in say.at.
 */
export function answerText(step: BasicsStep, result: "right" | "wrong", say: Readonly<Record<string, string | number>> = {}): string | null {
  const t = step.try;
  const template = result === "right" ? t.right : pickWrong(t, say);
  if (template === null) return null;
  return template.replace(/\{(\w+)\}/g, (whole, name: string) => (say[name] === undefined ? whole : String(say[name])));
}

function pickWrong(t: StepTry, say: Readonly<Record<string, string | number>>): string | null {
  if (t.wrongFor !== undefined && say.value !== undefined) return t.wrongFor[String(say.value)] ?? null;
  if (t.wrongAt !== undefined && say.at !== undefined) return t.wrongAt[Number(say.at)] ?? null;
  return t.wrong ?? null;
}

/** The first whole-word match of the step's new word in its text, split into before / word / after; null when the text lacks it. */
export function markWord(step: BasicsStep): { readonly before: string; readonly word: string; readonly after: string } | null {
  const escaped = step.word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = new RegExp(`\\b${escaped}\\b`).exec(step.text);
  if (match === null) return null;
  return { before: step.text.slice(0, match.index), word: match[0], after: step.text.slice(match.index + match[0].length) };
}

/** The longest of the words a step's try can answer with (right or any wrong), for the room the answer paper needs. */
export function longestAnswer(step: BasicsStep): string {
  const t = step.try;
  const all = [t.right, t.wrong, ...Object.values(t.wrongFor ?? {}), ...(t.wrongAt ?? [])].filter((text): text is string => text !== undefined);
  return all.reduce((longest, text) => (text.length > longest.length ? text : longest), "");
}
