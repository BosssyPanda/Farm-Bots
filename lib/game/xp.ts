/*
 * XP payments (universe brief v2 section 5.4), through one function. `payXp` rolls the day over first, then adds
 * to `xp.total` and, for a keyed source, `xp.paid` (a key pays once, ever), adds to today's XP and the goal, and
 * feeds the streak's 15 XP bar. Steps, challenges, mastery and Daily Review all pay through it. `addOwedXp` is
 * the quiet version reconcile uses for XP a migrated save is owed: total and paid only, never today's XP or the
 * streak, so a migration cannot meet today's goal by itself.
 */

import type { Save } from "@/lib/save/types";
import { MAX_XP_SOURCES } from "@/lib/save/types";
import { dayKey } from "./clock";
import { rollover } from "./day";
import { levelOf } from "./level";
import { type StreakEvent, creditLearningXp } from "./streak";

export interface PayRequest {
  readonly amount: number;
  /** `step:<stepId>`, `challenge:<objectiveId>` or `mastery:<conceptCode>`; null for unkeyed XP (Daily Review). */
  readonly key: string | null;
}

export interface PayOutcome {
  readonly save: Save;
  /** XP actually added: 0 when the key had paid already. */
  readonly paid: number;
  readonly levelBefore: number;
  readonly levelAfter: number;
  /** True when this payment met today's goal. */
  readonly goalJustMet: boolean;
  readonly events: ReadonlyArray<StreakEvent>;
}

export function payXp(save: Save, request: PayRequest, now: number, offsetMinutes: number): PayOutcome {
  if (!Number.isSafeInteger(request.amount) || request.amount < 0) {
    throw new RangeError(`XP must be a non-negative whole number, not ${String(request.amount)}`);
  }
  const rolled = rollover(save, now, offsetMinutes);
  const levelBefore = levelOf(rolled.save.xp.total);
  const current = rolled.save;
  const keyTaken = request.key !== null && Object.prototype.hasOwnProperty.call(current.xp.paid, request.key);
  const mapFull = request.key !== null && !keyTaken && Object.keys(current.xp.paid).length >= MAX_XP_SOURCES;
  if (request.amount === 0 || keyTaken || mapFull) {
    return { save: current, paid: 0, levelBefore, levelAfter: levelBefore, goalJustMet: false, events: rolled.events };
  }
  const total = current.xp.total + request.amount;
  const paid = request.key === null ? current.xp.paid : { ...current.xp.paid, [request.key]: request.amount };
  const dailyXp = current.daily.xp + request.amount;
  const goalMet = current.daily.goalMet || dailyXp >= current.daily.goal;
  const credited = creditLearningXp(current.streak, { today: dayKey(now, offsetMinutes), now, dailyXp, amount: request.amount });
  return {
    save: { ...current, updatedAt: now, xp: { total, paid }, daily: { ...current.daily, xp: dailyXp, goalMet }, streak: credited.streak },
    paid: request.amount,
    levelBefore,
    levelAfter: levelOf(total),
    goalJustMet: goalMet && !current.daily.goalMet,
    events: [...rolled.events, ...credited.events],
  };
}

/** XP owed for a past pass or mastery: into `xp.total` and `xp.paid` only. Returns the same save when the key already paid. */
export function addOwedXp(save: Save, key: string, amount: number): Save {
  if (Object.prototype.hasOwnProperty.call(save.xp.paid, key) || Object.keys(save.xp.paid).length >= MAX_XP_SOURCES) {
    return save;
  }
  return { ...save, xp: { total: save.xp.total + amount, paid: { ...save.xp.paid, [key]: amount } } };
}
