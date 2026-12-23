/*
 * Practice: what the player got wrong comes back, like Duolingo (owner's wish, 23 December; pick "Same first, then similar").
 * Pure rules, no screen. The save holds what it needs already: every step's solvedOnTry and answerShown, every challenge's
 * failedRuns and assisted passes; the save's `review` group keeps only the schedule.
 *
 * - Missed: a step (not a Watch) solved on the 2nd try or later, or with Show me; a challenge with 2 or more wrong runs or its
 *   Show me counts for its topic (the topic's Fill step comes back).
 * - 3 returns: 1st the exact step that was missed, 2nd the topic's predict-2, 3rd its fill-2. Right on the first try: the next
 *   return. Not right: that return comes again. After the 3rd right one the topic is learned and leaves the list.
 * - When: the 1st return after REVIEW_FIRST_RETURN_DAYS, then 3 days, then 7 days later. At most 3 cards a day. Hardest first
 *   (most tries, then oldest). Never the lesson the player did just now.
 * - Fewer than 3 due: filled up with finished topics not seen for the longest time. Nothing due and fewer than 2 finished
 *   topics: no practice.
 * - A save without the list loads (lib/save/schema.ts): its missed steps are due at once and come 3 a day.
 */

import { REVIEW_CHALLENGE_WRONG_RUNS, REVIEW_FIRST_RETURN_DAYS, REVIEW_GAP_DAYS, REVIEW_MIN_FINISHED, REVIEW_RETRY_DAYS, REVIEW_SHOW_ME_TRIES, REVIEW_CARDS_PER_DAY } from "@/content/economy/params";
import type { ReviewGroup, ReviewTopic, Save } from "@/lib/save/types";
import { addDays, dayNumber } from "./clock";
import type { ConceptRegistry } from "./registry";

/** The content the rules need: the registry (steps of a concept in walk order) and each concept's practice question ids. */
export interface PracticeContent {
  readonly registry: ConceptRegistry;
  /** The practice step ids of a concept, [predict-2, fill-2]; empty when none is written. */
  practiceOf(concept: string): ReadonlyArray<string>;
}

export type PracticeKind = "step" | "predict-2" | "fill-2";

export interface PracticeCard {
  readonly concept: string;
  readonly kind: PracticeKind;
  /** The step id to show: the missed step, or the practice question. */
  readonly step: string;
  /** A finished topic brought back so it is not forgotten (no schedule). */
  readonly filler: boolean;
  readonly tries: number;
}

const keyOf = (stepId: string): string => stepId.slice(stepId.indexOf("/") + 1);
const conceptOfStep = (stepId: string): string => stepId.slice(0, stepId.indexOf("/"));
const isWatch = (stepId: string): boolean => keyOf(stepId).startsWith("watch");

interface Missed {
  readonly step: string;
  readonly tries: number;
}

/** Every topic with a miss in the save, with its hardest missed step. Topics already learned are left out. */
export function missedTopics(save: Save, registry: ConceptRegistry): ReadonlyMap<string, Missed> {
  const learned = new Set(save.review.learned);
  const found = new Map<string, Missed>();
  const note = (concept: string, step: string, tries: number): void => {
    if (learned.has(concept)) {
      return;
    }
    const known = found.get(concept);
    if (known === undefined || tries > known.tries) {
      found.set(concept, { step, tries });
    }
  };
  for (const [id, record] of Object.entries(save.steps.records)) {
    if (!record.done || record.skipped !== null || isWatch(id) || !id.includes("/")) {
      continue;
    }
    if (record.answerShown) {
      note(conceptOfStep(id), id, REVIEW_SHOW_ME_TRIES);
    } else if (record.solvedOnTry !== null && record.solvedOnTry >= 2) {
      note(conceptOfStep(id), id, record.solvedOnTry);
    }
  }
  for (const [objectiveId, progress] of Object.entries(save.progress.objectives)) {
    const concept = registry.conceptsOf.get(objectiveId)?.[0];
    if (concept === undefined) {
      continue;
    }
    const showMe = progress.assistNext || progress.passes.some((pass) => pass.assisted);
    if (!showMe && progress.failedRuns < REVIEW_CHALLENGE_WRONG_RUNS) {
      continue;
    }
    const steps = registry.stepsOf(concept);
    const fill = steps.find((id) => keyOf(id) === "fill") ?? steps.find((id) => !isWatch(id));
    if (fill !== undefined) {
      note(concept, fill, showMe ? REVIEW_SHOW_ME_TRIES : progress.failedRuns + 1);
    }
  }
  return found;
}

/** A topic that was just missed: its exact step comes back after REVIEW_FIRST_RETURN_DAYS. A topic already on the list or learned is left as it is. */
export function recordMiss(save: Save, concept: string, step: string, tries: number, today: string): Save {
  if (save.review.learned.includes(concept) || save.review.topics[concept] !== undefined) {
    return save;
  }
  const topic: ReviewTopic = { stage: 1, due: addDays(today, REVIEW_FIRST_RETURN_DAYS), step, tries: Math.max(1, tries) };
  return { ...save, review: { ...save.review, topics: { ...save.review.topics, [concept]: topic } } };
}

/** The list as the rules see it: the saved topics, plus the save's older misses that have no entry yet (due today). */
function activeTopics(save: Save, registry: ConceptRegistry, today: string): ReadonlyMap<string, ReviewTopic> {
  const all = new Map<string, ReviewTopic>(Object.entries(save.review.topics));
  for (const [concept, missed] of missedTopics(save, registry)) {
    if (!all.has(concept)) {
      all.set(concept, { stage: 1, due: today, step: missed.step, tries: missed.tries });
    }
  }
  return all;
}

/** Whether the player finished a topic: every step of its walk is done or covered by a test-out. */
function finished(save: Save, registry: ConceptRegistry, concept: string): boolean {
  const steps = registry.stepsOf(concept);
  return steps.length > 0 && steps.every((id) => save.steps.records[id]?.done === true);
}

/** How many cards the player may still do today. */
export function cardsLeftToday(save: Save, today: string): number {
  return save.daily.day === today ? Math.max(0, REVIEW_CARDS_PER_DAY - save.daily.reviewCards) : REVIEW_CARDS_PER_DAY;
}

function cardOf(topic: ReviewTopic, concept: string, content: PracticeContent): PracticeCard | null {
  if (topic.stage === 1) {
    return { concept, kind: "step", step: topic.step, filler: false, tries: topic.tries };
  }
  const id = content.practiceOf(concept)[topic.stage - 2];
  return id === undefined ? null : { concept, kind: topic.stage === 2 ? "predict-2" : "fill-2", step: id, filler: false, tries: topic.tries };
}

/**
 * Today's cards, in the order to show them: at most `limit` (default the cards still allowed today), the hardest first (most
 * tries, then the one waiting longest), then filler cards. `exclude` holds the topics of the lesson the player did just now.
 */
export function dueCards(save: Save, content: PracticeContent, today: string, options: { readonly exclude?: ReadonlyArray<string>; readonly limit?: number } = {}): ReadonlyArray<PracticeCard> {
  const exclude = new Set(options.exclude ?? []);
  const limit = Math.min(options.limit ?? cardsLeftToday(save, today), cardsLeftToday(save, today));
  if (limit <= 0) {
    return [];
  }
  const { registry } = content;
  const active = activeTopics(save, registry, today);
  const due = [...active.entries()]
    .filter(([concept, topic]) => !exclude.has(concept) && topic.due <= today)
    .sort(([codeA, a], [codeB, b]) => b.tries - a.tries || (a.due < b.due ? -1 : a.due > b.due ? 1 : 0) || (codeA < codeB ? -1 : codeA > codeB ? 1 : 0));
  const cards: PracticeCard[] = [];
  for (const [concept, topic] of due) {
    const card = cardOf(topic, concept, content);
    if (card !== null && cards.length < limit) {
      cards.push(card);
    }
  }
  const pool = [...registry.objectivesOf.keys()];
  const candidates = pool
    .filter((concept) => !exclude.has(concept) && !active.has(concept) && content.practiceOf(concept).length > 0 && finished(save, registry, concept))
    .sort((a, b) => {
      const seenA = save.review.seen[a] ?? "";
      const seenB = save.review.seen[b] ?? "";
      return seenA < seenB ? -1 : seenA > seenB ? 1 : a < b ? -1 : a > b ? 1 : 0;
    });
  const finishedCount = pool.filter((concept) => finished(save, registry, concept)).length;
  if (cards.length === 0 && finishedCount < REVIEW_MIN_FINISHED) {
    return [];
  }
  for (const concept of candidates) {
    if (cards.length >= limit) {
      break;
    }
    const practice = content.practiceOf(concept);
    const id = practice[dayNumber(today) % practice.length];
    if (id !== undefined) {
      cards.push({ concept, kind: keyOf(id) === "fill-2" ? "fill-2" : "predict-2", step: id, filler: true, tries: 0 });
    }
  }
  return cards;
}

/**
 * Records the answer to a card. Right on the first try: the topic moves to its next return (3 days, then 7 days later) and after the
 * 3rd it is learned. Not right: the same return comes again after REVIEW_RETRY_DAYS. A filler card only notes the day.
 */
export function answerCard(save: Save, content: PracticeContent, card: PracticeCard, rightFirstTry: boolean, today: string): Save {
  const seen = { ...save.review.seen, [card.concept]: today };
  if (card.filler) {
    return { ...save, review: { ...save.review, seen } };
  }
  const topic = activeTopics(save, content.registry, today).get(card.concept);
  if (topic === undefined) {
    return { ...save, review: { ...save.review, seen } };
  }
  const topics = { ...save.review.topics };
  let learned = save.review.learned;
  if (!rightFirstTry) {
    topics[card.concept] = { ...topic, due: addDays(today, REVIEW_RETRY_DAYS) };
  } else if (topic.stage === 3) {
    delete topics[card.concept];
    learned = learned.includes(card.concept) ? learned : [...learned, card.concept];
  } else {
    const gap = REVIEW_GAP_DAYS[topic.stage - 1] ?? REVIEW_GAP_DAYS[REVIEW_GAP_DAYS.length - 1];
    topics[card.concept] = { ...topic, stage: (topic.stage + 1) as 2 | 3, due: addDays(today, gap) };
  }
  const review: ReviewGroup = { topics, learned, seen };
  return { ...save, review };
}
