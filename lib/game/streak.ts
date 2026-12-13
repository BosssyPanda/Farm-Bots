/*
 * Streak rules (universe brief v2 section 5.7), as pure functions on the streak group:
 * - A day counts at 15 learning XP (steps, challenges, mastery, Daily Review; never farm runs or coins).
 * - A freeze is earned each time the count reaches a multiple of 7; at most 2 are held; one is used
 *   automatically for each missed day.
 * - The rest weekday holds the streak with no freeze.
 * - A missed day with no freeze resets the count to 0 and keeps the best. The comeback is then offered:
 *   30 XP within 24 hours of the opening that found the break restores the old count; at most once in 30 days.
 * - Reward moments 3, 7, 30 and 100 are flagged once.
 * `lastDay` is the last day the streak covers: counted, or held by a freeze or the rest day, so a missed day is
 * never charged twice. These functions take the day key (`today`) the caller derived with the player's clock.
 */

import {
  COMEBACK_COOLDOWN_DAYS,
  COMEBACK_WINDOW_HOURS,
  COMEBACK_XP,
  FREEZE_EVERY_DAYS,
  MAX_FREEZES,
  STREAK_BAR_XP,
  STREAK_MOMENTS,
} from "@/content/economy/params";
import type { StreakGroup } from "@/lib/save/types";
import { addDays, daysBetween, weekdayOf } from "./clock";

export type StreakEvent =
  | { readonly kind: "freeze-used"; readonly day: string }
  | { readonly kind: "rest-held"; readonly day: string }
  | { readonly kind: "reset"; readonly oldCount: number; readonly comebackOffered: boolean }
  | { readonly kind: "comeback-expired" }
  | { readonly kind: "comeback-restored"; readonly count: number }
  | { readonly kind: "day-counted"; readonly count: number }
  | { readonly kind: "freeze-earned"; readonly freezes: number }
  | { readonly kind: "moment"; readonly moment: number };

export interface StreakStep {
  readonly streak: StreakGroup;
  readonly events: ReadonlyArray<StreakEvent>;
}

const WINDOW_MS = COMEBACK_WINDOW_HOURS * 3_600_000;
const NO_COMEBACK = { oldCount: 0, offeredAt: null, xp: 0 } as const;

function comebackPending(streak: StreakGroup): boolean {
  return streak.comeback.oldCount > 0 && streak.comeback.offeredAt !== null;
}

function windowOpen(streak: StreakGroup, now: number): boolean {
  const offeredAt = streak.comeback.offeredAt;
  return offeredAt !== null && now - offeredAt <= WINDOW_MS;
}

function withMoments(streak: StreakGroup, events: StreakEvent[]): StreakGroup {
  const reached = STREAK_MOMENTS.filter((moment) => streak.count >= moment && !streak.moments.includes(moment));
  if (reached.length === 0) {
    return streak;
  }
  for (const moment of reached) {
    events.push({ kind: "moment", moment });
  }
  return { ...streak, moments: [...streak.moments, ...reached].sort((a, b) => a - b) };
}

/**
 * Settles the days missed before `today` (freeze, rest day, or reset with a comeback offer) and expires a
 * comeback offer whose 24 hours passed. Returns the same streak object when nothing changed.
 */
export function settleStreak(streak: StreakGroup, today: string, now: number): StreakStep {
  const events: StreakEvent[] = [];
  let next = streak;
  if (comebackPending(next) && !windowOpen(next, now)) {
    next = { ...next, comeback: { ...next.comeback, ...NO_COMEBACK } };
    events.push({ kind: "comeback-expired" });
  }
  if (next.lastDay !== null && daysBetween(next.lastDay, today) >= 2) {
    let freezes = next.freezes;
    let reset = false;
    for (let day = addDays(next.lastDay, 1); day < today; day = addDays(day, 1)) {
      if (next.restWeekday !== null && weekdayOf(day) === next.restWeekday) {
        events.push({ kind: "rest-held", day });
      } else if (freezes > 0) {
        freezes -= 1;
        events.push({ kind: "freeze-used", day });
      } else {
        reset = true;
        break;
      }
    }
    if (reset) {
      const last = next.comeback.lastUsedDay;
      const offered = next.count >= 1 && (last === null || daysBetween(last, today) >= COMEBACK_COOLDOWN_DAYS);
      events.push({ kind: "reset", oldCount: next.count, comebackOffered: offered });
      next = {
        ...next,
        count: 0,
        lastDay: null,
        freezes: 0,
        freezePaidAt: 0,
        comeback: offered ? { oldCount: next.count, offeredAt: now, xp: 0, lastUsedDay: last } : { ...next.comeback, ...NO_COMEBACK },
      };
    } else {
      next = { ...next, freezes, lastDay: addDays(today, -1) };
    }
  }
  return { streak: next, events };
}

/**
 * Credits learning XP to the streak: counts today once `dailyXp` (today's total after this payment) reaches the
 * 15 XP bar, earns a freeze at each multiple of 7, flags reward moments, and feeds a pending comeback.
 */
export function creditLearningXp(streak: StreakGroup, input: { readonly today: string; readonly now: number; readonly dailyXp: number; readonly amount: number }): StreakStep {
  const events: StreakEvent[] = [];
  let next = streak;
  if (input.dailyXp >= STREAK_BAR_XP && (next.lastDay === null || next.lastDay < input.today)) {
    const count = next.count + 1;
    next = { ...next, count, best: Math.max(next.best, count), lastDay: input.today };
    events.push({ kind: "day-counted", count });
    if (Math.floor(count / FREEZE_EVERY_DAYS) * FREEZE_EVERY_DAYS > next.freezePaidAt) {
      next = { ...next, freezePaidAt: Math.floor(count / FREEZE_EVERY_DAYS) * FREEZE_EVERY_DAYS, freezes: Math.min(MAX_FREEZES, next.freezes + 1) };
      events.push({ kind: "freeze-earned", freezes: next.freezes });
    }
    next = withMoments(next, events);
  }
  if (comebackPending(next)) {
    if (!windowOpen(next, input.now)) {
      next = { ...next, comeback: { ...next.comeback, ...NO_COMEBACK } };
      events.push({ kind: "comeback-expired" });
    } else {
      const xp = next.comeback.xp + input.amount;
      if (xp >= COMEBACK_XP) {
        const count = Math.max(next.count, next.comeback.oldCount);
        next = {
          ...next,
          count,
          best: Math.max(next.best, count),
          freezePaidAt: Math.max(next.freezePaidAt, Math.floor(count / FREEZE_EVERY_DAYS) * FREEZE_EVERY_DAYS),
          comeback: { ...NO_COMEBACK, lastUsedDay: input.today },
        };
        events.push({ kind: "comeback-restored", count });
        next = withMoments(next, events);
      } else {
        next = { ...next, comeback: { ...next.comeback, xp } };
      }
    }
  }
  return { streak: next, events };
}
