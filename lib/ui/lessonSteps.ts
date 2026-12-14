/**
 * The lesson steps the island kit shows (slice a: B2.3.1's Watch, Predict and Fill), read from backend's generated step
 * file (lib/content/steps/home-farm.generated.json) and the concept's walk. For server components only, as
 * kitChallenges.ts is: the file holds every step's answer key, so it stays out of the browser bundle, and the page hands
 * the screen plain data (only the key parts the screen needs: Predict's right choice, Watch's lit lines). Anything the
 * screen cannot use throws, never guessed.
 */
import walkJson from "@/content/islands/home-farm/concepts/B2.3.1/concept.json";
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
}

export interface LessonPeg {
  readonly id: string;
  readonly kind: LessonKind;
  /** False for Tweak and Write: the server runs them (a later slice); Next step skips them. */
  readonly browser: boolean;
}

export interface Lesson {
  readonly concept: string;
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
  readonly key?: { readonly choice?: number; readonly lines?: readonly ({ readonly file: string; readonly line: number } | null)[] };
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
  };
}

/** The lesson of one concept of Home Farm; only B2.3.1 has its steps written today. */
export function homeFarmLesson(concept: string): Lesson {
  const walk = (walkJson as { code: string; steps: readonly string[] }).code === concept ? (walkJson as { steps: readonly string[] }).steps : null;
  if (walk === null) throw new RangeError(`concept "${concept}" has no walk`);
  const pegs = walk.map((name): LessonPeg => {
    const id = `${concept}/${name}`;
    const raw = RAW.find((candidate) => candidate.id === id);
    if (raw === undefined) throw new Error(`the walk names "${id}", which the step file does not hold`);
    return { id, kind: raw.kind, browser: BROWSER_KINDS.includes(raw.kind) };
  });
  const steps = pegs.filter((peg) => peg.browser).map((peg) => stepOf(RAW.find((raw) => raw.id === peg.id) as RawStep));
  return { concept, pegs, steps };
}
