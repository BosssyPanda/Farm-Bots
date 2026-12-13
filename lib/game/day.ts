/*
 * `rollover` is the one place a new day is detected: it resets the day's counters and settles the streak over
 * the days that passed. Every XP payment and farm run rolls over first (universe brief v2 section 5.7).
 */

import type { Save } from "@/lib/save/types";
import { dayKey } from "./clock";
import { type StreakEvent, settleStreak } from "./streak";

export interface RolloverResult {
  readonly save: Save;
  readonly events: ReadonlyArray<StreakEvent>;
}

/**
 * Brings the save to the day of `now`: on a later day the daily counters reset and the streak settles over the
 * days missed (freeze, rest day, or reset with a comeback offer). Idempotent; a clock that moved back changes
 * nothing. Returns the same object when nothing changed.
 */
export function rollover(save: Save, now: number, offsetMinutes: number): RolloverResult {
  const today = dayKey(now, offsetMinutes);
  const newDay = save.daily.day === null || today > save.daily.day;
  const settled = settleStreak(save.streak, today, now);
  if (!newDay && settled.streak === save.streak) {
    return { save, events: [] };
  }
  const daily = newDay ? { ...save.daily, day: today, xp: 0, goalMet: false, reviewCards: 0, farmRuns: 0 } : save.daily;
  return { save: { ...save, updatedAt: now, daily, streak: settled.streak }, events: settled.events };
}

/** The player opens the game: records the time and rolls the day over (this is when a comeback is offered). */
export function registerOpen(save: Save, now: number, offsetMinutes: number): RolloverResult {
  const rolled = rollover(save, now, offsetMinutes);
  if (rolled.save.openedAt === now) {
    return rolled;
  }
  return { save: { ...rolled.save, updatedAt: now, openedAt: now }, events: rolled.events };
}
