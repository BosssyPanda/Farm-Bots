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

/** True when every step of the lesson is done or skipped in the save's step records. */
export function lessonDone(lesson: Lesson, records: StepRecords): boolean {
  return lesson.steps.every((step) => {
    const record = records[step.id];
    return record !== undefined && (record.done || record.skipped !== null);
  });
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
