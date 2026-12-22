/**
 * Which lesson the island shows (founder answer line 176): the concept of the next challenge the player has not passed,
 * while that concept's steps are not all done (done or skipped). A finished concept opens on its challenge. Plain
 * data and pure rules, safe on the server and in the browser.
 */
/** What the choice rules need of a lesson: its steps' ids (a Java lesson or a database one). */
interface Lesson {
  readonly steps: readonly { readonly id: string }[];
}
import { firstChallenge, namedChallenge, type KitChallenge } from "./challenge";

export type StepRecords = Readonly<Record<string, { readonly done: boolean; readonly skipped: string | null } | undefined>>;

/** The concept a challenge teaches: its primary IB code. */
export function conceptOf(challenge: KitChallenge): string {
  return challenge.ib.primary;
}

/** The id of a concept's 2nd acted-out example, added to lessons one topic after the other (`<code>/watch-2`). */
const SECOND_EXAMPLE_ID = /\/watch-2$/;

/**
 * Whether the step at `index` needs nothing more from the player: done or skipped in the records. The 2nd example has no
 * record of its own for a player who began before it existed: it counts as settled once a later step is done or skipped
 * (a lesson finished before watch-2 stays finished; one in the middle of Write does not go back to it).
 */
export function stepSettled(steps: readonly { readonly id: string }[], index: number, records: StepRecords): boolean {
  const step = steps[index];
  if (step === undefined) return false;
  const record = records[step.id];
  if (record !== undefined) return record.done || record.skipped !== null;
  if (!SECOND_EXAMPLE_ID.test(step.id)) return false;
  return steps.slice(index + 1).some((later) => {
    const own = records[later.id];
    return own !== undefined && (own.done || own.skipped !== null);
  });
}

/** True when every step of the lesson is done or skipped in the save's step records (a missing watch-2 counts as in stepSettled). */
export function lessonDone(lesson: Lesson, records: StepRecords): boolean {
  return lesson.steps.every((_, index) => stepSettled(lesson.steps, index, records));
}

/** The index of the first step that is not settled; -1 when every step is. */
export function firstUnsettled(steps: readonly { readonly id: string }[], records: StepRecords): number {
  return steps.findIndex((_, index) => !stepSettled(steps, index, records));
}

/** The lesson to show before this challenge: its concept's, when one exists and has unfinished steps; else null. */
export function lessonBefore(challenge: KitChallenge, lessons: Readonly<Record<string, Lesson>>, records: StepRecords): string | null {
  const concept = conceptOf(challenge);
  const lesson = lessons[concept];
  return lesson !== undefined && !lessonDone(lesson, records) ? concept : null;
}

/** The first challenge in island order the save has not passed; null when every one is passed. */
export function nextUnpassed(challenges: readonly KitChallenge[], passed: ReadonlySet<string>): KitChallenge | null {
  return challenges.find((challenge) => !passed.has(challenge.id)) ?? null;
}

/** The concept whose lesson opens the island: the next unpassed challenge's, if that lesson is unfinished; else null (the challenges). */
export function openingLesson(challenges: readonly KitChallenge[], lessons: Readonly<Record<string, Lesson>>, passed: ReadonlySet<string>, records: StepRecords): string | null {
  const next = nextUnpassed(challenges, passed);
  return next === null ? null : lessonBefore(next, lessons, records);
}

/**
 * The challenge a lesson's last plank opens, the same one the island opens on Challenge: the one Next challenge or the
 * Lesson button brought the player from (`then`), else the one ?challenge= names, else the first not yet passed, else the first.
 */
export function challengeAfterLesson(challenges: readonly KitChallenge[], then: string | null, param: string | null, passed: ReadonlySet<string>): KitChallenge {
  const id = then ?? namedChallenge(challenges, param);
  const named = id === null ? undefined : challenges.find((challenge) => challenge.id === id);
  return named ?? nextUnpassed(challenges, passed) ?? firstChallenge(challenges);
}
