/**
 * What the map's daily goal sun and the 7 lanterns show, read from the save (owner's pick "Sun over the island", 23 Dec 2026).
 * Pure: the day is rolled over without writing, so a screen opened after midnight shows today's empty goal and a streak that
 * the missed days already settled. 7 lanterns, the right one is today: lit = the last days that count; while today has less than
 * 15 XP the right one is dark and the lit ones end at yesterday. 6 or more days all light the 6 before today (7 with today).
 */
import { STREAK_BAR_XP } from "@/content/economy/params";
import { dayKey } from "@/lib/game/clock";
import { rollover } from "@/lib/game/day";
import type { Save } from "@/lib/save/types";

export const LANTERNS = 7;

export interface DailyReadout {
  readonly goal: number;
  readonly xp: number;
  /** 0 to 1: today's XP over the goal. */
  readonly fraction: number;
  readonly goalMet: boolean;
  /** The streak's day count (today included once it counts). */
  readonly count: number;
  /** Today already counts for the streak (15 XP). */
  readonly todayCounts: boolean;
  /** The 7 lanterns, left (6 days ago) to right (today): lit or dark. */
  readonly lanterns: ReadonlyArray<boolean>;
  readonly freezes: number;
  /** The weekday chosen as the day off, or null. */
  readonly restWeekday: number | null;
}

export function dailyReadout(save: Save, now: number, offsetMinutes: number): DailyReadout {
  const rolled = rollover(save, now, offsetMinutes).save;
  const today = dayKey(now, offsetMinutes);
  const { daily, streak } = rolled;
  const xp = daily.day === today ? daily.xp : 0;
  const goalMet = daily.day === today && daily.goalMet;
  const todayCounts = streak.lastDay === today && streak.count > 0;
  const lit = Math.min(LANTERNS - (todayCounts ? 0 : 1), streak.count);
  const end = todayCounts ? LANTERNS : LANTERNS - 1;
  const lanterns = Array.from({ length: LANTERNS }, (_, index) => index >= end - lit && index < end);
  return {
    goal: daily.goal,
    xp,
    fraction: Math.min(1, xp / daily.goal),
    goalMet,
    count: streak.count,
    todayCounts,
    lanterns,
    freezes: streak.freezes,
    restWeekday: streak.restWeekday,
  };
}

/** Whether today still needs XP to count (the title's quiet line): a streak of 1 or more and under the 15 XP bar. */
export function streakWaits(readout: DailyReadout): boolean {
  return readout.count >= 1 && !readout.todayCounts && readout.xp < STREAK_BAR_XP;
}
