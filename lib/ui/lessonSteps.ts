/**
 * The lesson steps the island kit shows (Watch, Predict and Fill of every Home Farm concept that has them), read from backend's generated step
 * file (lib/content/steps/home-farm.generated.json), which holds every step in walk order, each naming its concept. For server components only, as
 * kitChallenges.ts is: the file holds every step's answer key, so it stays out of the browser bundle, and the page hands
 * the screen plain data (only the key parts the screen needs: Predict's right choice, Watch's lit lines). Anything the
 * screen cannot use throws, never guessed.
 */
import { hasReplayStart, type ReplayRunPart, type RunPart } from "@/lib/ui/runTypes";
import { getConcept } from "@/lib/ui/concepts";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import stepsJson from "@/lib/content/steps/home-farm.generated.json";

export type LessonKind = "watch" | "predict" | "fill" | "tweak" | "write";

export interface LessonChoice {
  readonly text: string;
  /** The line shown when this wrong choice is picked; null on the right one. */
  readonly slip: string | null;
}

export interface LessonBlank {
  readonly accepted: readonly string[];
  readonly wrong: readonly { readonly form: string; readonly reason: string }[];
  readonly otherwise: string;
}

/** A step the browser runs (Watch, Predict, Fill). */
export interface LessonStep {
  readonly id: string;
  readonly kind: "watch" | "predict" | "fill";
  readonly title: string;
  readonly goal: string;
  readonly fileName: string;
  readonly code: string;
  /** Predict only. */
  readonly question: { readonly text: string; readonly choices: readonly LessonChoice[]; readonly right: number } | null;
  /** Fill only, one per blank in order of appearance. */
  readonly blanks: readonly LessonBlank[] | null;
  /** Watch only: the 1-based source line lit for each frame that can be checked, in order. */
  readonly lines: readonly number[] | null;
  /** Watch only: the reference run Bossy acts out on the island, when it carries a replay start; else null. */
  readonly run: ReplayRunPart | null;
  /** Watch only: the 1-based line lit at each frame of `run` (null where none is), so the highlight follows Bossy. */
  readonly frameLines: readonly (number | null)[] | null;
}

export interface LessonPeg {
  readonly id: string;
  readonly kind: LessonKind;
  /** False for Tweak and Write: the server runs them (a later slice); Next step skips them. */
  readonly browser: boolean;
}

export interface Lesson {
  readonly concept: string;
  /** The concept is Higher Level only (concepts.json, a FIXTURE: tests/ui/ibLevels.test.ts holds it to the coverage doc); false is SL and HL. */
  readonly hl: boolean;
  /** Every step of the concept's walk, in order: one peg each. */
  readonly pegs: readonly LessonPeg[];
  /** The browser steps by id. */
  readonly steps: readonly LessonStep[];
}

interface RawStep {
  readonly id: string;
  readonly kind: LessonKind;
  readonly concept: string;
  readonly title: string;
  readonly goal: string;
  readonly files: readonly { readonly name: string; readonly content: string }[];
  readonly question?: { readonly text: string; readonly choices: readonly { readonly text: string; readonly slip?: string | null }[] };
  readonly blanks?: readonly LessonBlank[];
  readonly key?: { readonly choice?: number; readonly lines?: readonly ({ readonly file: string; readonly line: number } | null)[]; readonly run?: unknown };
}

const RAW: readonly RawStep[] = (stepsJson as unknown as { steps: readonly RawStep[] }).steps;
const BROWSER_KINDS: readonly LessonKind[] = ["watch", "predict", "fill"];

function stepOf(raw: RawStep): LessonStep {
  const file = raw.files[0];
  if (file === undefined) throw new Error(`step "${raw.id}" has no file`);
  if (raw.kind !== "watch" && raw.kind !== "predict" && raw.kind !== "fill") throw new RangeError(`step "${raw.id}" is not a browser step`);
  let question: LessonStep["question"] = null;
  if (raw.kind === "predict") {
    const right = raw.key?.choice;
    if (raw.question === undefined || right === undefined) throw new Error(`predict step "${raw.id}" has no question or key`);
    question = { text: raw.question.text, right, choices: raw.question.choices.map((choice) => ({ text: choice.text, slip: choice.slip ?? null })) };
  }
  if (raw.kind === "fill" && raw.blanks === undefined) throw new Error(`fill step "${raw.id}" has no blanks`);
  const lit = raw.kind === "watch" ? (raw.key?.lines ?? []).flatMap((entry) => (entry === null ? [] : [entry.line])) : null;
  return {
    id: raw.id,
    kind: raw.kind,
    title: raw.title,
    goal: raw.goal,
    fileName: file.name,
    code: file.content.replace(/\n+$/, ""),
    question,
    blanks: raw.kind === "fill" ? (raw.blanks ?? null) : null,
    lines: lit,
    ...watchRun(raw),
  };
}

/** A Watch step's reference run and its per-frame lines, when the run can be replayed on the island. */
function watchRun(raw: RawStep): Pick<LessonStep, "run" | "frameLines"> {
  const run = raw.kind === "watch" ? (raw.key?.run as RunPart | null | undefined) : null;
  if (run === null || run === undefined || !hasReplayStart(run)) return { run: null, frameLines: null };
  const frameLines = (raw.key?.lines ?? []).map((entry) => (entry === null ? null : entry.line));
  return frameLines.length === run.frames.length ? { run, frameLines } : { run: null, frameLines: null };
}

/** The concepts that have steps, in the order the step file first names them. */
function conceptsOf(): readonly string[] {
  return [...new Set(RAW.map((raw) => raw.concept))];
}

/** The lesson of one concept of Home Farm: its steps in the file's walk order. Throws for a concept with no steps. */
export function homeFarmLesson(concept: string): Lesson {
  const own = RAW.filter((raw) => raw.concept === concept);
  if (own.length === 0) throw new RangeError(`concept "${concept}" has no steps`);
  const pegs = own.map((raw): LessonPeg => ({ id: raw.id, kind: raw.kind, browser: BROWSER_KINDS.includes(raw.kind) }));
  const steps = own.filter((raw) => BROWSER_KINDS.includes(raw.kind)).map(stepOf);
  return { concept, hl: getConcept(concept as IbCode).hl, pegs, steps };
}

/** Every Home Farm concept with at least one browser step, by concept code: the lessons the island can show. */
export function homeFarmLessons(): Readonly<Record<string, Lesson>> {
  const out: Record<string, Lesson> = {};
  for (const concept of conceptsOf()) {
    const lesson = homeFarmLesson(concept);
    if (lesson.steps.length > 0) out[concept] = lesson;
  }
  return out;
}
