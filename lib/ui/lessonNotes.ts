/**
 * When the short notes of a lesson step show (founder sprint 2026-12-22, words-for-approval.json "tilePair" and
 * "firstTyped"). Pure: the screen hands in the step and the save's step records.
 */
import type { LessonStep } from "@/lib/ui/lessonSteps";

/** The save's record of each step, as far as these notes read it. */
export type StepRecords = Readonly<Record<string, { readonly done: boolean; readonly skipped: string | null } | undefined>>;

/** A step the player finished themselves: done, and not skipped by a test-out. */
function finished(record: StepRecords[string]): boolean {
  return record !== undefined && record.done && record.skipped === null;
}

/**
 * A tile pair as the lessons write it, "(3, 0)": a bracketed pair of whole numbers that does not follow a name, a dot or a
 * closing bracket, so a call such as splitHarvest(12, 5) is not one.
 */
const TILE_PAIR = /(?<![\w.)\]])\(\s*\d+\s*,\s*\d+\s*\)/;

/** Whether the step's question, goal or answers name a tile pair. */
export function namesTilePair(step: Pick<LessonStep, "goal" | "question" | "blanks">): boolean {
  const texts = [step.goal];
  if (step.question !== null) texts.push(step.question.text, ...step.question.choices.map((choice) => choice.text));
  if (step.blanks !== null) texts.push(...step.blanks.flatMap((blank) => blank.accepted));
  return texts.some((text) => TILE_PAIR.test(text));
}

/**
 * The tile-pair note shows on a step that names a pair until the player has finished one such step of the island (the
 * step itself does not count, so the note stays while it is open). While the save is read (records null) it waits.
 */
export function tilePairNoteShown(step: LessonStep, islandSteps: readonly LessonStep[], records: StepRecords | null): boolean {
  if (records === null || !namesTilePair(step)) return false;
  return !islandSteps.some((other) => other.id !== step.id && namesTilePair(other) && finished(records[other.id]));
}

/**
 * The first-typed-line note shows on a Write step (the player types whole lines) until the player has finished another
 * Write step. While the save is read (records null) it waits.
 */
export function firstTypedNoteShown(step: Pick<LessonStep, "id" | "kind">, records: StepRecords | null): boolean {
  if (records === null || step.kind !== "write") return false;
  return !Object.entries(records).some(([id, record]) => id !== step.id && id.endsWith("/write") && finished(record));
}
