/*
 * "Go for gold" (owner, 23 Dec 2026, "Pass + 2 questions"): a topic is mastered when its challenge was passed without Show me and
 * then both practice questions of the topic (predict-2 and fill-2) were answered right on the first try, in any order, on any day,
 * also when they came by in ordinary practice. +100 XP once (MASTERY_XP). A wrong answer can be tried again the next day. The 3
 * credited passes (progress.ts masteryOf) still count passes; they no longer master a topic. A topic mastered in an old save stays so.
 * The notes live in `review.gold`, one per topic.
 */
import { MASTERY_XP } from "@/content/economy/params";
import type { Save } from "@/lib/save/types";
import type { ConceptRegistry } from "./registry";
import { payXp } from "./xp";

export type GoldKind = "predict-2" | "fill-2";

/** The button: not-yet (no clean pass), ready, tomorrow (a wrong answer today) or done (mastered). */
export type GoldState = "not-yet" | "ready" | "tomorrow" | "done";

export interface GoldNote {
  readonly clean: boolean;
  readonly predict: boolean;
  readonly fill: boolean;
  /** The day of the last wrong answer; the button is quiet that day. */
  readonly retry: string | null;
}

const NEW_NOTE: GoldNote = { clean: true, predict: false, fill: false, retry: null };

function withNote(save: Save, concept: string, note: GoldNote): Save {
  return { ...save, review: { ...save.review, gold: { ...save.review.gold, [concept]: note } } };
}

function isMastered(save: Save, concept: string): boolean {
  return save.progress.concepts[concept]?.mastered === true;
}

/** A pass of the topic's challenge: without Show me it opens the 2 questions (answers given before it do not count). */
export function noteCleanPass(save: Save, concept: string, assisted: boolean): Save {
  if (assisted || isMastered(save, concept) || save.review.gold[concept]?.clean === true) return save;
  return withNote(save, concept, NEW_NOTE);
}

export function goldState(save: Save, concept: string, today: string): GoldState {
  if (isMastered(save, concept)) return "done";
  const note = save.review.gold[concept];
  if (note === undefined || !note.clean) return "not-yet";
  return note.retry === today ? "tomorrow" : "ready";
}

/** The questions the topic still needs, in the order to ask them. */
export function goldMissing(save: Save, concept: string): ReadonlyArray<GoldKind> {
  const note = save.review.gold[concept];
  if (note === undefined) return [];
  return [...(note.predict ? [] : (["predict-2"] as const)), ...(note.fill ? [] : (["fill-2"] as const))];
}

export interface GoldAnswer {
  readonly save: Save;
  /** True when this answer completed the pair: the topic is mastered now. */
  readonly mastered: boolean;
}

/** One practice question answered: right on the first try counts for the topic; a wrong one waits for tomorrow. */
export function answerGold(save: Save, concept: string, kind: GoldKind, rightFirstTry: boolean, today: string, now: number, offsetMinutes: number): GoldAnswer {
  const note = save.review.gold[concept];
  if (isMastered(save, concept) || note === undefined || !note.clean) return { save, mastered: false };
  if (!rightFirstTry) return { save: withNote(save, concept, { ...note, retry: today }), mastered: false };
  // A wrong answer today was written at once: leaving and coming back does not give a second first try.
  if (note.retry === today) return { save, mastered: false };
  const next: GoldNote = { ...note, predict: note.predict || kind === "predict-2", fill: note.fill || kind === "fill-2", retry: null };
  if (!(next.predict && next.fill)) return { save: withNote(save, concept, next), mastered: false };
  const noted = withNote(save, concept, next);
  const before = noted.progress.concepts[concept] ?? { credits: 0, failStreak: 0, recapDue: false, mastered: false };
  const marked: Save = { ...noted, progress: { ...noted.progress, concepts: { ...noted.progress.concepts, [concept]: { ...before, mastered: true } } } };
  const paid = payXp(marked, { amount: MASTERY_XP, key: `mastery:${concept}` }, now, offsetMinutes);
  return { save: paid.save, mastered: true };
}

/**
 * A topic passed without Show me before "Go for gold" existed has its note from the first time the save is read: an earlier clean pass
 * counts as the clean pass. The same object when nothing is new.
 */
export function noteCleanPasses(save: Save, registry: ConceptRegistry): Save {
  let next = save;
  for (const [concept, objectives] of registry.objectivesOf) {
    if (isMastered(next, concept) || next.review.gold[concept] !== undefined) continue;
    const clean = objectives.some((id) => {
      const progress = next.progress.objectives[id];
      return progress !== undefined && progress.status === "passed" && progress.passes.some((pass) => !pass.assisted);
    });
    if (clean) next = withNote(next, concept, NEW_NOTE);
  }
  return next;
}
