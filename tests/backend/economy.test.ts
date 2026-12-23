// @vitest-environment node
// The game's pure rules, stage 3 of item U1: streak, daily goal and Daily Review, coins and the farm pay
// schedule, cosmetics and placement, the album and notices.
import { describe, expect, it } from "vitest";
import { addDays, dayKey, weekdayOf } from "@/lib/game/clock";
import { registerOpen } from "@/lib/game/day";
import { earnBadge, completeSet, markSeen } from "@/lib/game/album";
import { applyFarmRun, payPercent } from "@/lib/game/coins";
import { buyDecoration, buySkin, equip, grantSetReward, move, place, remove } from "@/lib/game/cosmetics";
import { recordReviewCard, reviewUnlocked, setGoal, setRestWeekday } from "@/lib/game/daily";
import { exportReminderDue, hasSeenNotice, markNoticeShown, scheduleExportReminder } from "@/lib/game/notices";
import { payXp } from "@/lib/game/xp";
import { parseSave } from "@/lib/save/schema";
import type { Result, Save } from "@/lib/save/types";
import { DAY, pass, saveWith, smallRegistry } from "./fixtures/gameFixtures";

/** Noon UTC on a day index: far from the 04:00 boundary at offset 0. */
const BASE = Date.UTC(2026, 2, 1, 12, 0);
const at = (dayIndex: number, hours = 0) => BASE + dayIndex * DAY + hours * 3_600_000;
const start = (): Save => saveWith(["home-farm"]);

/** Learns `amount` XP on a day (unkeyed). */
const learn = (save: Save, dayIndex: number, amount = 15, hours = 0, offset = 0): Save => payXp(save, { amount, key: null }, at(dayIndex, hours), offset).save;
const value = <T>(result: Result<T>): T => {
  if (!result.ok) {
    throw new Error(result.error.message);
  }
  return result.value;
};

describe("streak", () => {
  it("counts a day at 15 XP, not 14, and once per day", () => {
    let save = learn(start(), 0, 14);
    expect(save.streak.count).toBe(0);
    save = learn(save, 0, 1);
    expect(save.streak).toMatchObject({ count: 1, best: 1, lastDay: dayKey(at(0), 0) });
    save = learn(save, 0, 50);
    expect(save.streak.count).toBe(1);
  });

  it("does not count farm runs or coins", () => {
    const save = value(applyFarmRun(start(), { harvested: { WHEAT: 5 }, coins: 10 }, at(0), 0)).save;
    expect(save.streak.count).toBe(0);
    expect(save.daily.xp).toBe(0);
  });

  it("draws the day at local 04:00 for any offset", () => {
    for (const offset of [-720, -300, 0, 330, 840]) {
      const local = (d: number, hh: number, mm: number) => Date.UTC(2026, 2, d, hh, mm) - offset * 60_000;
      let save = start();
      save = payXp(save, { amount: 15, key: null }, local(10, 3, 59), offset).save; // still March 9
      save = payXp(save, { amount: 15, key: null }, local(10, 4, 0), offset).save; // March 10
      expect(save.streak.count, `offset ${offset}`).toBe(2);
      expect(save.streak.lastDay).toBe("2026-03-10");
      save = payXp(save, { amount: 15, key: null }, local(11, 3, 59), offset).save; // still March 10
      expect(save.streak.count, `offset ${offset}`).toBe(2);
    }
  });

  it("follows a change of offset between two days", () => {
    // Day 1: 20:00 UTC at UTC-8 is 12:00 the same day. Day 2: 20:00 UTC next day at UTC+8 is 04:00 on day 3.
    let save = payXp(start(), { amount: 15, key: null }, Date.UTC(2026, 5, 1, 20, 0), -480).save;
    expect(save.streak.lastDay).toBe("2026-06-01");
    save = payXp(save, { amount: 15, key: null }, Date.UTC(2026, 5, 2, 20, 0), 480).save;
    expect(save.streak.lastDay).toBe("2026-06-03");
    // Day 2 was skipped on the player's own clock, so with no freeze the streak broke.
    expect(save.streak.count).toBe(1);
  });

  it("earns a freeze at 7 and 14, holds at most 2, and flags moments once", () => {
    let save = start();
    for (let day = 0; day < 7; day++) save = learn(save, day);
    expect(save.streak).toMatchObject({ count: 7, freezes: 1, freezePaidAt: 7, moments: [3, 7] });
    for (let day = 7; day < 14; day++) save = learn(save, day);
    expect(save.streak).toMatchObject({ count: 14, freezes: 2, freezePaidAt: 14 });
    for (let day = 14; day < 21; day++) save = learn(save, day);
    expect(save.streak).toMatchObject({ count: 21, freezes: 2, freezePaidAt: 21 });
    const events = payXp(learn(save, 21, 14), { amount: 1, key: null }, at(21), 0).events.filter((event) => event.kind === "moment");
    expect(events).toEqual([]);
  });

  it("uses one freeze for one missed day and keeps counting", () => {
    let save = start();
    for (let day = 0; day < 7; day++) save = learn(save, day); // count 7, one freeze
    save = learn(save, 8); // day 7 missed
    expect(save.streak).toMatchObject({ count: 8, freezes: 0, best: 8 });
  });

  it("two missed days with one freeze: the first is covered, the second resets and keeps the best", () => {
    let save = start();
    for (let day = 0; day < 7; day++) save = learn(save, day);
    const returned = payXp(save, { amount: 15, key: null }, at(9), 0); // days 7 and 8 missed
    expect(returned.events.map((event) => event.kind)).toContain("freeze-used");
    expect(returned.events).toContainEqual({ kind: "reset", oldCount: 7, comebackOffered: true });
    expect(returned.save.streak).toMatchObject({ count: 1, best: 7, freezes: 0 });
  });

  it("an idle week with no freeze resets to 0, keeping the best, with no event storm on reopening", () => {
    let save = start();
    for (let day = 0; day < 3; day++) save = learn(save, day);
    const opened = registerOpen(save, at(10), 0);
    expect(opened.save.streak).toMatchObject({ count: 0, best: 3, lastDay: null });
    expect(registerOpen(opened.save, at(10, 1), 0).events).toEqual([]);
  });

  describe("the rest day", () => {
    it("holds the streak on the rest weekday with no freeze", () => {
      let save = start();
      for (let day = 0; day < 3; day++) save = learn(save, day);
      const restDay = weekdayOf(addDays(dayKey(at(3), 0), 0)); // day 3 is the rest day
      save = value(setRestWeekday(save, restDay, at(2), 0));
      const returned = payXp(save, { amount: 15, key: null }, at(4), 0);
      expect(returned.events).toContainEqual({ kind: "rest-held", day: dayKey(at(3), 0) });
      expect(returned.save.streak).toMatchObject({ count: 4, freezes: 0 });
    });
    it("does not hold a day that is not the rest weekday", () => {
      let save = start();
      for (let day = 0; day < 3; day++) save = learn(save, day);
      save = value(setRestWeekday(save, (weekdayOf(dayKey(at(3), 0)) + 1) % 7, at(2), 0));
      expect(payXp(save, { amount: 15, key: null }, at(4), 0).save.streak.count).toBe(1);
    });
    it("can change once in 14 days, and the first pick is free", () => {
      let save = value(setRestWeekday(start(), 2, at(0), 0));
      expect(save.streak).toMatchObject({ restWeekday: 2, restChangedDay: dayKey(at(0), 0) });
      expect(setRestWeekday(save, 3, at(13), 0).ok).toBe(false);
      expect(setRestWeekday(save, 2, at(13), 0).ok).toBe(true); // no change, no cost
      save = value(setRestWeekday(save, 3, at(14), 0));
      expect(save.streak.restWeekday).toBe(3);
      expect(value(setRestWeekday(save, null, at(28), 0)).streak.restWeekday).toBeNull();
      expect(setRestWeekday(start(), 7, at(0), 0).ok).toBe(false);
    });
  });

  describe("comeback day", () => {
    /** A streak of 5, broken by two missed days, found again at day 7 noon. */
    function broken(): Save {
      let save = start();
      for (let day = 0; day < 5; day++) save = learn(save, day);
      return registerOpen(save, at(7), 0).save;
    }

    it("is offered when the break is found", () => {
      expect(broken().streak).toMatchObject({ count: 0, best: 5, comeback: { oldCount: 5, offeredAt: at(7), xp: 0, lastUsedDay: null } });
    });
    it("restores the old count after 30 XP within 24 hours, and uses up the offer", () => {
      let save = learn(broken(), 7, 15, 1);
      expect(save.streak).toMatchObject({ count: 1, comeback: { oldCount: 5, xp: 15 } });
      const done = payXp(save, { amount: 15, key: null }, at(7, 23), 0);
      expect(done.events).toContainEqual({ kind: "comeback-restored", count: 5 });
      save = done.save;
      expect(save.streak).toMatchObject({ count: 5, best: 5, comeback: { oldCount: 0, offeredAt: null, xp: 0, lastUsedDay: dayKey(at(7, 23), 0) } });
      expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
    });
    it("does not pay a second freeze for multiples of 7 it restores past", () => {
      let save = start();
      for (let day = 0; day < 8; day++) save = learn(save, day); // count 8, freezePaidAt 7, one freeze
      save = registerOpen({ ...save, streak: { ...save.streak, freezes: 0 } }, at(12), 0).save;
      save = learn(save, 12, 30);
      expect(save.streak).toMatchObject({ count: 8, freezes: 0, freezePaidAt: 7 });
    });
    it("expires after 24 hours", () => {
      const save = learn(broken(), 8, 15, 1); // 25 hours after the opening
      expect(save.streak).toMatchObject({ count: 1, comeback: { oldCount: 0, offeredAt: null } });
      expect(learn(save, 8, 30).streak.count).toBe(1);
    });
    it("is offered once in 30 days", () => {
      let save = learn(learn(broken(), 7, 15, 1), 7, 15, 2); // restored at day 7
      expect(save.streak.count).toBe(5);
      // A new break 4 days later: no offer.
      save = registerOpen(save, at(13), 0).save;
      expect(save.streak).toMatchObject({ count: 0, comeback: { oldCount: 0, offeredAt: null, lastUsedDay: dayKey(at(7), 0) } });
      // After 30 days a new break is offered again.
      let later = learn(save, 14);
      for (let day = 15; day < 20; day++) later = learn(later, day);
      later = registerOpen(later, at(40), 0).save;
      expect(later.streak.comeback).toMatchObject({ oldCount: 6, offeredAt: at(40) });
    });
    it("is not offered for a streak that was 0", () => {
      expect(registerOpen(start(), at(30), 0).save.streak.comeback.oldCount).toBe(0);
    });
  });
});

describe("daily goal and Daily Review", () => {
  it("accepts the four sizes, keeps a met goal met, and refuses others", () => {
    expect(setGoal(start(), 45, at(0), 0).ok).toBe(false);
    let save = value(setGoal(start(), 30, at(0), 0));
    expect(save.daily.goal).toBe(30);
    save = learn(save, 0, 30);
    expect(save.daily.goalMet).toBe(true);
    save = value(setGoal(save, 200, at(0), 0));
    expect(save.daily).toMatchObject({ goal: 200, goalMet: true });
    expect(value(setGoal(learn(start(), 0, 40), 30, at(0), 0)).daily.goalMet).toBe(true);
  });

  describe("Daily Review", () => {
    const small = smallRegistry();
    /** Two passed gates (g1, g2) on island a. */
    const ready = (): Save => pass(pass(saveWith(["a"]), small, "g1", 1, {}, at(0) - DAY).save, small, "g2", 2, {}, at(0) - DAY).save;

    it("opens only after 2 concepts have a passed gate", () => {
      const one = pass(saveWith(["a"]), small, "g1", 1).save;
      expect(reviewUnlocked(one, small)).toBe(false);
      expect(recordReviewCard(one, small, at(0), 0).ok).toBe(false);
      expect(reviewUnlocked(ready(), small)).toBe(true);
    });
    it("pays 6 XP a card, 3 cards a day, 18 XP at most, and resets the next day", () => {
      let save = ready();
      const before = save.xp.total;
      for (let card = 1; card <= 3; card++) {
        const done = value(recordReviewCard(save, small, at(0), 0));
        expect(done.xp).toBe(6);
        save = done.save;
        expect(save.daily.reviewCards).toBe(card);
      }
      expect(save.xp.total - before).toBe(18);
      expect(recordReviewCard(save, small, at(0), 0).ok).toBe(false);
      expect(value(recordReviewCard(save, small, at(1), 0)).save.daily.reviewCards).toBe(1);
    });
    it("counts toward the day and the streak without a key", () => {
      const save = ready();
      let next = save;
      next = value(recordReviewCard(next, small, at(5), 0)).save;
      next = value(recordReviewCard(next, small, at(5), 0)).save;
      next = value(recordReviewCard(next, small, at(5), 0)).save;
      expect(next.daily.xp).toBe(18);
      expect(next.streak.lastDay).toBe(dayKey(at(5), 0));
      expect(next.streak.count).toBe(1);
      expect(Object.keys(next.xp.paid).sort()).toEqual(Object.keys(save.xp.paid).sort());
    });
  });
});

describe("coins and farm pay", () => {
  const run = (save: Save, coins: number, harvested: Record<string, number> = { WHEAT: 2 }, now = at(0)) => value(applyFarmRun(save, { harvested, coins }, now, 0));

  it("pays runs 1 to 4 in full, 5 to 10 at 25 percent rounded down, and 11 on nothing", () => {
    expect([1, 4, 5, 10, 11, 50].map(payPercent)).toEqual([100, 100, 25, 25, 0, 0]);
    let save = start();
    const paid: number[] = [];
    for (let n = 1; n <= 12; n++) {
      const outcome = run(save, 10, { WHEAT: 1 });
      expect(outcome.runNumber).toBe(n);
      paid.push(outcome.coinsPaid);
      save = outcome.save;
    }
    expect(paid).toEqual([10, 10, 10, 10, 2, 2, 2, 2, 2, 2, 0, 0]);
    expect(save.coins.count).toBe(4 * 10 + 6 * 2 + 25); // plus the one first-harvest bonus
    expect(save.coins.lifetime).toBe(save.coins.count);
  });
  it("counts harvested crops and first-harvest dates on every run, paid or not", () => {
    let save = start();
    for (let n = 0; n < 11; n++) save = run(save, 0, { WHEAT: 3 }, at(0, n)).save;
    save = run(save, 0, { CARROT: 2 }).save; // run 12: pays 0 coins but counts
    expect(save.coins.harvested).toEqual({ WHEAT: 33, CARROT: 2 });
    expect(Object.keys(save.coins.firstHarvest).sort()).toEqual(["CARROT", "WHEAT"]);
    expect(save.coins.firstHarvest.WHEAT).toBe(at(0, 0));
  });
  it("pays the first-harvest bonus once per crop, never for a crop with 0 harvested", () => {
    const first = run(start(), 0, { WHEAT: 1, CORN: 0 });
    expect(first).toMatchObject({ bonus: 25, newCrops: ["WHEAT"], coinsPaid: 0 });
    expect(Object.keys(first.save.coins.harvested)).toEqual(["WHEAT"]);
    expect(run(first.save, 0, { WHEAT: 1 }).bonus).toBe(0);
  });
  it("starts a new day at run 1 and rounds 25 percent down", () => {
    let save = start();
    for (let n = 0; n < 5; n++) save = run(save, 7, { WHEAT: 1 }, at(0, n)).save;
    expect(save.daily.farmRuns).toBe(5);
    const next = run(save, 7, { WHEAT: 1 }, at(1));
    expect(next).toMatchObject({ runNumber: 1, coinsPaid: 7 });
    const fifth = value(applyFarmRun({ ...save, daily: { ...save.daily, farmRuns: 4 } }, { harvested: {}, coins: 7 }, at(0, 9), 0));
    expect(fifth.coinsPaid).toBe(1);
  });
  it("never pays XP and refuses bad input", () => {
    const outcome = run(start(), 100);
    expect(outcome.save.xp).toEqual({ total: 0, paid: {} });
    expect(applyFarmRun(start(), { harvested: { wheat: 1 }, coins: 1 }, at(0), 0).ok).toBe(false);
    expect(applyFarmRun(start(), { harvested: { WHEAT: -1 }, coins: 1 }, at(0), 0).ok).toBe(false);
    expect(applyFarmRun(start(), { harvested: {}, coins: 1.5 }, at(0), 0).ok).toBe(false);
    expect(parseSave(JSON.parse(JSON.stringify(outcome.save))).ok).toBe(true);
  });
});

describe("cosmetics and placement", () => {
  const rich = (islands = ["home-farm"]): Save => ({ ...saveWith(islands), coins: { count: 1000, lifetime: 1000, firstHarvest: {}, harvested: {}, cropsSeen: 0 } });
  const piece = (item: string, slot: number) => ({ item, slot, x: 2, y: -3, rotation: 1 });

  it("buys a skin once, for its price, and wears only an owned skin", () => {
    let save = value(buySkin(rich(), "straw-hat", 150, 1));
    expect(save.coins).toMatchObject({ count: 850, lifetime: 1000 });
    expect(buySkin(save, "straw-hat", 150, 2).ok).toBe(false);
    expect(buySkin({ ...save, coins: { ...save.coins, count: 10 } }, "overalls", 300, 2).ok).toBe(false);
    expect(equip(save, "overalls", 3).ok).toBe(false);
    save = value(equip(save, "straw-hat", 3));
    expect(save.cosmetics.equipped).toBe("straw-hat");
    expect(value(equip(save, null, 4)).cosmetics.equipped).toBeNull();
  });
  it("buys many copies of a decoration, each at its price", () => {
    let save = rich();
    for (let copy = 1; copy <= 3; copy++) {
      save = value(buyDecoration(save, "fence", 40, copy));
      expect(save.cosmetics.decorations.fence).toBe(copy);
    }
    expect(save.coins.count).toBe(880);
    expect(buyDecoration({ ...save, coins: { ...save.coins, count: 39 } }, "fence", 40, 9).ok).toBe(false);
    expect(buyDecoration(save, "fence", -1, 9).ok).toBe(false);
  });
  it("places a copy in a slot and not beyond the copies owned", () => {
    let save = value(buyDecoration(value(buyDecoration(rich(), "fence", 40, 1)), "fence", 40, 2));
    save = value(place(save, piece("fence", 0), 3));
    save = value(place(save, piece("fence", 5), 4));
    expect(place(save, piece("fence", 6), 5).ok).toBe(false); // both copies placed
    expect(place(save, piece("lamp", 6), 5).ok).toBe(false); // not owned
    expect(place(save, piece("fence", 0), 5).ok).toBe(false); // slot taken
    expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
  });
  it("opens slots with islands: 12 on Home Farm alone, 6 more for each island opened", () => {
    let save = { ...rich(), cosmetics: { ...rich().cosmetics, decorations: { fence: 30 } } };
    expect(place(save, piece("fence", 11), 1).ok).toBe(true);
    expect(place(save, piece("fence", 12), 1).ok).toBe(false);
    save = { ...save, unlocks: { ...save.unlocks, islands: ["home-farm", "market-town"] } };
    expect(place(save, piece("fence", 17), 1).ok).toBe(true);
    expect(place(save, piece("fence", 18), 1).ok).toBe(false);
    expect(place(save, piece("fence", 60), 1).ok).toBe(false);
  });
  it("refuses a bad rotation or an offset out of bounds", () => {
    const save = { ...rich(), cosmetics: { ...rich().cosmetics, decorations: { fence: 3 } } };
    expect(place(save, { ...piece("fence", 0), rotation: 4 }, 1).ok).toBe(false);
    expect(place(save, { ...piece("fence", 0), x: 65 }, 1).ok).toBe(false);
    expect(place(save, { ...piece("fence", 0), y: 0.5 }, 1).ok).toBe(false);
  });
  it("grants a set reward once, not for sale, placeable once", () => {
    let save = value(grantSetReward(rich(), "golden-scarecrow", 1));
    expect(value(grantSetReward(save, "golden-scarecrow", 2))).toBe(save);
    expect(buyDecoration(save, "golden-scarecrow", 10, 3).ok).toBe(false);
    save = value(place(save, piece("golden-scarecrow", 2), 4));
    expect(place(save, piece("golden-scarecrow", 3), 5).ok).toBe(false);
    expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
  });
  it("moves, turns and removes a placed copy, which stays owned", () => {
    let save = value(place({ ...rich(), cosmetics: { ...rich().cosmetics, decorations: { fence: 1 } } }, piece("fence", 4), 1));
    save = value(move(save, 4, { x: -5, y: 6, rotation: 3 }, 2));
    expect(save.cosmetics.placed).toEqual([{ item: "fence", slot: 4, x: -5, y: 6, rotation: 3 }]);
    expect(move(save, 9, { x: 0, y: 0, rotation: 0 }, 3).ok).toBe(false);
    expect(move(save, 4, { x: 0, y: 0, rotation: 7 }, 3).ok).toBe(false);
    save = value(remove(save, 4, 4));
    expect(save.cosmetics.placed).toEqual([]);
    expect(save.cosmetics.decorations.fence).toBe(1);
    expect(remove(save, 4, 5).ok).toBe(false);
  });
});

describe("album and notices", () => {
  it("records seen items, set pages and badges once, with the badge's first date", () => {
    let save = value(markSeen(start(), "WHEAT", 1));
    expect(value(markSeen(save, "WHEAT", 2))).toBe(save);
    save = value(completeSet(save, "crops", 3));
    save = value(earnBadge(save, "streak-3", 4));
    expect(value(earnBadge(save, "streak-3", 9))).toBe(save);
    expect(save.album).toEqual({ seen: ["WHEAT"], sets: ["crops"], badges: [{ id: "streak-3", at: 4 }] });
    expect(markSeen(save, "bad id", 5).ok).toBe(false);
    expect(earnBadge(save, "", 5).ok).toBe(false);
    expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
  });
  it("remembers notices and schedules the export reminder 14 days out", () => {
    let save = value(markNoticeShown(start(), "welcome", 1));
    expect(hasSeenNotice(save, "welcome")).toBe(true);
    expect(value(markNoticeShown(save, "welcome", 2))).toBe(save);
    expect(exportReminderDue(save, at(100))).toBe(false);
    save = scheduleExportReminder(save, at(0));
    expect(save.notices.exportReminderAt).toBe(at(14));
    expect(exportReminderDue(save, at(13))).toBe(false);
    expect(exportReminderDue(save, at(14))).toBe(true);
    expect(parseSave(JSON.parse(JSON.stringify(save))).ok).toBe(true);
  });
});
