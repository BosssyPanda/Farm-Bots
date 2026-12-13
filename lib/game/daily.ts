/*
 * The daily goal, the rest day and Daily Review (universe brief v2 sections 5.4, 5.6 and 5.7).
 * - The goal is 30, 60, 100 or 200 XP (default 60). Once met on a day it stays met that day.
 * - The rest weekday holds the streak without a freeze; it can change once in 14 days.
 * - Daily Review: up to 3 cards a day at 6 XP each (the 18 XP cap), and only once 2 concepts have a passed gate
 *   challenge. The card content is the play lane's; this records that a card was done and pays for it. The XP
 *   is not keyed (the daily counter caps it) and counts as learning XP for the streak.
 */

import { DAILY_GOALS, REST_DAY_CHANGE_DAYS, REVIEW_CARD_XP, REVIEW_CARDS_PER_DAY, REVIEW_MIN_CONCEPTS, type DailyGoal } from "@/content/economy/params";
import { type Result, type Save, fail, ok } from "@/lib/save/types";
import { dayKey, daysBetween } from "./clock";
import { rollover } from "./day";
import { passedGateConcepts } from "./islands";
import type { ConceptRegistry } from "./registry";
import { type PayOutcome, payXp } from "./xp";

export { rollover } from "./day";

export function setGoal(save: Save, goal: number, now: number, offsetMinutes: number): Result<Save> {
  const size = DAILY_GOALS.find((entry) => entry === goal);
  if (size === undefined) {
    return fail("rejected", `The daily goal is one of ${DAILY_GOALS.join(", ")}.`);
  }
  const rolled = rollover(save, now, offsetMinutes).save;
  if (rolled.daily.goal === size) {
    return ok(rolled);
  }
  const goalMet = rolled.daily.goalMet || rolled.daily.xp >= size;
  return ok({ ...rolled, updatedAt: now, daily: { ...rolled.daily, goal: size as DailyGoal, goalMet } });
}

/** Picks the rest weekday (0 Sunday to 6 Saturday) or clears it with null. Allowed once in 14 days; the first pick is free. */
export function setRestWeekday(save: Save, weekday: number | null, now: number, offsetMinutes: number): Result<Save> {
  if (weekday !== null && (!Number.isInteger(weekday) || weekday < 0 || weekday > 6)) {
    return fail("rejected", "The rest day is a weekday from 0 (Sunday) to 6 (Saturday), or none.");
  }
  const rolled = rollover(save, now, offsetMinutes).save;
  if (rolled.streak.restWeekday === weekday) {
    return ok(rolled);
  }
  const today = dayKey(now, offsetMinutes);
  const changed = rolled.streak.restChangedDay;
  if (changed !== null && daysBetween(changed, today) < REST_DAY_CHANGE_DAYS) {
    return fail("rejected", `The rest day can change once every ${REST_DAY_CHANGE_DAYS} days.`);
  }
  return ok({ ...rolled, updatedAt: now, streak: { ...rolled.streak, restWeekday: weekday, restChangedDay: today } });
}

export interface ReviewOutcome {
  readonly save: Save;
  readonly xp: number;
  readonly payment: PayOutcome;
}

/** Whether Daily Review is open for the save: 2 concepts have a passed gate challenge. */
export function reviewUnlocked(save: Save, registry: ConceptRegistry): boolean {
  return passedGateConcepts(save, registry).length >= REVIEW_MIN_CONCEPTS;
}

/** Records one Daily Review card: 6 XP, at most 3 a day, only once 2 concepts have a passed gate. */
export function recordReviewCard(save: Save, registry: ConceptRegistry, now: number, offsetMinutes: number): Result<ReviewOutcome> {
  if (!reviewUnlocked(save, registry)) {
    return fail("rejected", `Daily Review opens once ${REVIEW_MIN_CONCEPTS} concepts have a passed challenge.`);
  }
  const rolled = rollover(save, now, offsetMinutes).save;
  if (rolled.daily.reviewCards >= REVIEW_CARDS_PER_DAY) {
    return fail("rejected", `Daily Review has ${REVIEW_CARDS_PER_DAY} cards a day.`);
  }
  const payment = payXp(rolled, { amount: REVIEW_CARD_XP, key: null }, now, offsetMinutes);
  const next: Save = { ...payment.save, daily: { ...payment.save.daily, reviewCards: payment.save.daily.reviewCards + 1 } };
  return ok({ save: next, xp: payment.paid, payment });
}
