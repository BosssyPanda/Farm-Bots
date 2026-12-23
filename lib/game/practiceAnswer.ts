/*
 * What one practice answer does to the save, in one place for every screen. A right answer pays the card (6 XP, lib/game/daily.ts),
 * moves the topic's schedule on (lib/game/practice.ts answerCard) and counts for the gold stamp (lib/game/gold.ts). A question asked
 * "for gold" never touches the schedule. A wrong first try is written at once (`wrong`), so leaving and coming back does not give a
 * second first try: the gold button waits for tomorrow, and the schedule card comes back later.
 */
import type { Save } from "@/lib/save/types";
import { recordReviewCard } from "./daily";
import { answerGold } from "./gold";
import { answerCard, type PracticeCard, type PracticeContent } from "./practice";

export interface PracticeAnswered {
  readonly save: Save;
  readonly xp: number;
}

export function applyPracticeAnswer(
  save: Save,
  content: PracticeContent,
  card: PracticeCard,
  rightFirstTry: boolean,
  gold: boolean,
  today: string,
  now: number,
  offsetMinutes: number,
  wrong = false,
): PracticeAnswered {
  let next = save;
  let xp = 0;
  if (!wrong) {
    const paid = recordReviewCard(next, content.registry, now, offsetMinutes);
    if (paid.ok) {
      next = paid.value.save;
      xp = paid.value.xp;
    }
  }
  if (!gold) next = answerCard(next, content, card, rightFirstTry && !wrong, today);
  // Ordinary practice counts for the gold stamp too: a right question after a clean pass.
  if (card.kind !== "step") next = answerGold(next, card.concept, card.kind, rightFirstTry && !wrong, today, now, offsetMinutes).save;
  return { save: next, xp };
}
