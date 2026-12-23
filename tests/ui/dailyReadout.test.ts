import { describe, expect, it } from "vitest";
import { dayKey } from "@/lib/game/clock";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";
import { dailyReadout, streakWaits } from "@/lib/ui/dailyReadout";
import { pendingMoments } from "@/components/screens/map/DailySunSign";
import { daysUntilDayOffChanges } from "@/components/screens/settings/DailySettings";
import { titleLineFor } from "@/components/screens/title/TitleLine";

const NOW = Date.parse("2026-12-23T12:00:00Z");
const TODAY = dayKey(NOW, 0);
const withStreak = (count: number, counted: boolean, xp: number, extra: Partial<Save["streak"]> = {}): Save => {
  const save = createEmptySave("t", NOW);
  const yesterday = dayKey(NOW - 86_400_000, 0);
  return { ...save, daily: { ...save.daily, day: TODAY, xp }, streak: { ...save.streak, count, best: count, lastDay: counted ? TODAY : yesterday, ...extra } };
};

describe("the 7 lanterns: the right one is today", () => {
  it("lights the last days that count; today dark while it has under 15 XP, the lit ones end at yesterday", () => {
    expect(dailyReadout(withStreak(6, false, 10), NOW, 0).lanterns).toEqual([false, true, true, true, true, true, false]);
    expect(dailyReadout(withStreak(6, true, 40), NOW, 0).lanterns).toEqual([false, true, true, true, true, true, true]);
    expect(dailyReadout(withStreak(2, true, 20), NOW, 0).lanterns).toEqual([false, false, false, false, false, true, true]);
    expect(dailyReadout(withStreak(0, false, 0), NOW, 0).lanterns).toEqual([false, false, false, false, false, false, false]);
  });
  it("more than 7 days light all 7 once today counts", () => {
    expect(dailyReadout(withStreak(12, true, 20), NOW, 0).lanterns.every(Boolean)).toBe(true);
    expect(dailyReadout(withStreak(12, true, 20), NOW, 0).count).toBe(12);
  });
  it("the sun's fraction is today's XP over the goal, and 1 once met", () => {
    expect(dailyReadout(withStreak(6, true, 40), NOW, 0).fraction).toBeCloseTo(40 / 60);
    expect(dailyReadout({ ...withStreak(6, true, 70), daily: { ...withStreak(6, true, 70).daily, goalMet: true } }, NOW, 0).fraction).toBe(1);
  });
  it("a save from yesterday shows today's empty goal", () => {
    const old = withStreak(3, true, 50);
    const later = NOW + 86_400_000;
    expect(dailyReadout(old, later, 0)).toMatchObject({ xp: 0, fraction: 0, goalMet: false });
  });
});

describe("the title's quiet line", () => {
  it("shows for a streak of 1 or more while today does not count yet, and never otherwise", () => {
    expect(streakWaits(dailyReadout(withStreak(4, false, 3), NOW, 0))).toBe(true);
    expect(streakWaits(dailyReadout(withStreak(4, true, 30), NOW, 0))).toBe(false);
    expect(streakWaits(dailyReadout(withStreak(0, false, 0), NOW, 0))).toBe(false);
    expect(titleLineFor(JSON.stringify(withStreak(4, false, 3)), NOW, 0)).toBe("4 days in a row. A little XP today keeps it going.");
    expect(titleLineFor(JSON.stringify(withStreak(4, true, 30)), NOW, 0)).toBeNull();
    expect(titleLineFor("not json", NOW, 0)).toBeNull();
    expect(titleLineFor(null, NOW, 0)).toBeNull();
  });
});

describe("the moments on the map's sign", () => {
  it("plays the streak moments this browser has not shown, one line each, and nothing on the first look", () => {
    const save = withStreak(7, true, 30, { moments: [3, 7] });
    expect(pendingMoments(save, null)).toEqual([]);
    expect(pendingMoments(save, { moments: [3], freezes: 1, comebackOld: 0 }).map((item) => item.line)).toEqual(["7 days in a row: a full week"]);
    expect(pendingMoments(save, { moments: [3, 7], freezes: 0, comebackOld: 0 })).toEqual([]);
  });
  it("says a rest day saved was used, and a comeback done", () => {
    const used = withStreak(7, true, 30, { freezes: 0 });
    expect(pendingMoments(used, { moments: [], freezes: 1, comebackOld: 0 }).map((item) => item.line)).toEqual(["A rest day saved kept your days going"]);
    const back = withStreak(12, true, 30, { comeback: { oldCount: 0, offeredAt: null, xp: 0, lastUsedDay: TODAY } });
    expect(pendingMoments(back, { moments: [], freezes: 0, comebackOld: 12 }).map((item) => item.line)).toEqual(["Comeback done: 12 days in a row are back"]);
  });
});

describe("the day off", () => {
  it("can change again 14 days after the last change, and says how many days are left", () => {
    const save = withStreak(2, true, 20, { restChangedDay: TODAY });
    expect(daysUntilDayOffChanges(save, NOW, 0)).toBe(14);
    expect(daysUntilDayOffChanges(save, NOW + 13 * 86_400_000, 0)).toBe(1);
    expect(daysUntilDayOffChanges(save, NOW + 14 * 86_400_000, 0)).toBe(0);
    expect(daysUntilDayOffChanges(withStreak(2, true, 20), NOW, 0)).toBe(0);
  });
});
