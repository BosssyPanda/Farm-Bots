// @vitest-environment node
// Save schema 3 (universe brief v2 section 7.1, item U1): the parser group by group, the placement rules, the
// 2-to-3 migration from schema 2 fixtures, storage and the export/import round trip.
import { describe, expect, it } from "vitest";
import { createEmptySave, parseSave, slotsAvailable } from "@/lib/save/schema";
import { MIGRATIONS, createMemoryStore, loadSave, migrate, writeSave } from "@/lib/save/storage";
import { commitImport, exportSave, previewImport, sha256Hex } from "@/lib/save/transfer";
import { type Save, SAVE_KEY } from "@/lib/save/types";

const NOW = 1_800_000_000_000;
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const fresh = (): Json => JSON.parse(JSON.stringify(createEmptySave("abc", NOW)));
const refused = (mutate: (s: Json) => void): boolean => {
  const value = fresh();
  mutate(value);
  const parsed = parseSave(value);
  if (!parsed.ok) {
    expect(parsed.error.code).toBe("invalid");
  }
  return !parsed.ok;
};

/** A schema 2 save as the previous build wrote it: with the three empty slots, some progress, code and a setting. */
function v2Fixture(): Json {
  const pass = { at: NOW - 5, codeHash: "0123456789abcdef", seed: 11, assisted: false, credited: true };
  return {
    schema: 2,
    saveId: "old-save",
    updatedAt: NOW - 1000,
    world: { tick: 0, islands: {} },
    economy: { resources: {} },
    research: { completed: [] },
    progress: {
      objectives: { "first-sprout": { status: "passed", passes: [pass], failedRuns: 1, lastRunHash: "fedcba9876543210", solutionUnlocked: false, assistNext: false } },
      concepts: { "B2.3.1": { credits: 1, failStreak: 0, recapDue: false, mastered: false } },
      current: "first-sprout",
    },
    code: { "first-sprout": { wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }] } },
    practice: { "methods-p1": { attempts: 2, correct: 1, solved: true, lastAt: NOW - 50 } },
    settings: { "audio.volume": 0.5 },
  };
}

describe("schema 3 parser, group by group", () => {
  it("accepts the default groups and round-trips them in canonical order", () => {
    const save = createEmptySave("abc", NOW);
    const parsed = parseSave(JSON.parse(JSON.stringify(save)));
    expect(parsed).toEqual({ ok: true, value: save });
    expect(JSON.stringify((parsed as { value: Save }).value)).toBe(JSON.stringify(save));
    expect(save.farm).toMatchObject({ width: 6, height: 4 });
    expect(save.farm.tiles).toHaveLength(24);
  });

  it.each<[string, (s: Json) => void]>([
    ["an unknown top-level key", (s) => (s.extra = 1)],
    ["the dropped world slot", (s) => (s.world = {})],
    ["a missing group", (s) => delete s.notices],
    ["an unknown key inside steps", (s) => (s.steps.extra = 1)],
    ["an unknown key inside a streak comeback", (s) => (s.streak.comeback.extra = 1)],
    ["a bad openedAt", (s) => (s.openedAt = -1)],
    ["a step id with a space", (s) => (s.steps.records["bad id"] = { done: false, solvedOnTry: null, xpPaid: 0, answerShown: false, skipped: null })],
    ["a step id with four parts", (s) => (s.steps.records["a/b/c/d"] = { done: false, solvedOnTry: null, xpPaid: 0, answerShown: false, skipped: null })],
    ["a step record that is not done but paid", (s) => (s.steps.records["a/b"] = { done: false, solvedOnTry: null, xpPaid: 5, answerShown: false, skipped: null })],
    ["a skipped step that paid XP", (s) => (s.steps.records["a/b"] = { done: true, solvedOnTry: 1, xpPaid: 5, answerShown: false, skipped: "test-out" })],
    ["a step solved on try 0", (s) => (s.steps.records["a/b"] = { done: true, solvedOnTry: 0, xpPaid: 5, answerShown: false, skipped: null })],
    ["more than 1,024 step records", (s) => {
      for (let i = 0; i < 1025; i++) s.steps.records[`s${i}`] = { done: false, solvedOnTry: null, xpPaid: 0, answerShown: false, skipped: null };
    }],
    ["an xp source key of another kind", (s) => (s.xp.paid["coins:x"] = 1)],
    ["an xp challenge key with capitals", (s) => (s.xp.paid["challenge:Bad_Id"] = 1)],
    ["paid XP above the total", (s) => ((s.xp.total = 5), (s.xp.paid["mastery:B2.1.1"] = 6))],
    ["a daily goal of 45", (s) => (s.daily.goal = 45)],
    ["4 review cards", (s) => (s.daily.reviewCards = 4)],
    ["a day key that is not a date", (s) => (s.daily.day = "2026-02-30")],
    ["a best below the count", (s) => (s.streak.count = 3)],
    ["3 freezes", (s) => (s.streak.freezes = 3)],
    ["a rest weekday of 7", (s) => (s.streak.restWeekday = 7)],
    ["a streak moment of 5", (s) => (s.streak.moments = [5])],
    ["streak moments out of order", (s) => (s.streak.moments = [7, 3])],
    ["a comeback offer without a time", (s) => (s.streak.comeback.oldCount = 4)],
    ["lifetime coins below the count", (s) => (s.coins.count = 5)],
    ["a crop id in lower case", (s) => (s.coins.harvested.wheat = 1)],
    ["more than 64 crop ids", (s) => {
      for (let i = 0; i < 65; i++) s.coins.harvested[`CROP_${i}`] = 1;
    }],
    ["a best with an unknown metric", (s) => (s.bests["first-sprout"] = { ticks: null, compares: null, swaps: null, probes: null, extra: null })],
    ["a negative best", (s) => (s.bests["first-sprout"] = { ticks: { value: -1, at: 1 }, compares: null, swaps: null, probes: null })],
    ["an unlock id with no namespace", (s) => (s.unlocks.ids = ["java.arraylist"])],
    ["a repeated unlock id", (s) => (s.unlocks.ids = ["feature:a", "feature:a"])],
    ["a farm whose tile count is wrong", (s) => (s.farm.tiles.pop())],
    ["a farm wider than 16", (s) => ((s.farm.width = 17), (s.farm.tiles = new Array(68).fill(s.farm.tiles[0])))],
    ["a tile moisture of 101", (s) => (s.farm.tiles[0].moisture = 101)],
    ["a tile with a lower-case crop", (s) => (s.farm.tiles[0].crop = "wheat")],
    ["a farm program with a bad file", (s) => (s.farm.program = { wrapper: "strategy-body", files: [{ name: "x.txt", content: "" }] })],
    ["an equipped skin that is not owned", (s) => (s.cosmetics.equipped = "straw-hat")],
    ["zero copies of a decoration", (s) => (s.cosmetics.decorations.fence = 0)],
    ["61 copies of a decoration", (s) => (s.cosmetics.decorations.fence = 61)],
    ["an item that is both a decoration and a set reward", (s) => ((s.cosmetics.decorations.mirror = 1), (s.cosmetics.setRewards = ["mirror"]))],
    ["a badge repeated", (s) => (s.album.badges = [{ id: "a", at: 1 }, { id: "a", at: 2 }])],
    ["an album id repeated", (s) => (s.album.seen = ["a", "a"])],
    ["a notice id with a space", (s) => (s.notices.shown = ["a b"])],
    ["a negative export reminder", (s) => (s.notices.exportReminderAt = -5)],
  ])("refuses %s with a typed error", (_name, mutate) => {
    expect(refused(mutate)).toBe(true);
  });

  it("accepts a crop planted before tick 0 (a negative plantedAt) and a tick past 2^31", () => {
    expect(refused((s) => ((s.farm.tiles[0] = { crop: "WHEAT", plantedAt: -4, growth: 4, moisture: 30 }), (s.farm.tick = 5_000_000_000)))).toBe(false);
  });

  it("accepts a farm up to 16 x 12 and a Farm Program", () => {
    expect(
      refused((s) => {
        s.farm.width = 16;
        s.farm.height = 12;
        s.farm.tiles = Array.from({ length: 192 }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 0 }));
        s.farm.program = { wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }] };
      }),
    ).toBe(false);
  });
});

describe("placement rules", () => {
  const withCosmetics = (cosmetics: Json, islands = ["home-farm"]) => (s: Json) => {
    s.cosmetics = { skins: [], equipped: null, decorations: {}, setRewards: [], placed: [], ...cosmetics };
    s.unlocks.islands = islands;
  };
  const piece = (item: string, slot: number) => ({ item, slot, x: 0, y: 0, rotation: 0 });

  it("counts slots: 12, plus 6 per island after the first, 60 at most", () => {
    expect([0, 1, 2, 3, 9].map(slotsAvailable)).toEqual([12, 12, 18, 24, 60]);
    expect(slotsAvailable(40)).toBe(60);
  });

  it("allows placed copies up to the copies owned", () => {
    expect(refused(withCosmetics({ decorations: { fence: 2 }, placed: [piece("fence", 0), piece("fence", 1)] }))).toBe(false);
    expect(refused(withCosmetics({ decorations: { fence: 2 }, placed: [piece("fence", 0), piece("fence", 1), piece("fence", 2)] }))).toBe(true);
  });

  it("allows a set reward once, and never an item that is not owned", () => {
    expect(refused(withCosmetics({ setRewards: ["scarecrow"], placed: [piece("scarecrow", 3)] }))).toBe(false);
    expect(refused(withCosmetics({ setRewards: ["scarecrow"], placed: [piece("scarecrow", 3), piece("scarecrow", 4)] }))).toBe(true);
    expect(refused(withCosmetics({ placed: [piece("fence", 0)] }))).toBe(true);
  });

  it("refuses a repeated slot, a slot past 59, a bad rotation and an offset out of bounds", () => {
    const owned = { decorations: { fence: 5 } };
    expect(refused(withCosmetics({ ...owned, placed: [piece("fence", 4), piece("fence", 4)] }))).toBe(true);
    expect(refused(withCosmetics({ ...owned, placed: [piece("fence", 60)] }, Array.from({ length: 9 }, (_, i) => `i${i}`)))).toBe(true);
    expect(refused(withCosmetics({ ...owned, placed: [{ ...piece("fence", 1), rotation: 4 }] }))).toBe(true);
    expect(refused(withCosmetics({ ...owned, placed: [{ ...piece("fence", 1), x: 65 }] }))).toBe(true);
  });

  it("refuses more placed items than the slots available", () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => piece("fence", i));
    expect(refused(withCosmetics({ decorations: { fence: 20 }, placed: many(12) }))).toBe(false);
    expect(refused(withCosmetics({ decorations: { fence: 20 }, placed: many(13) }))).toBe(true);
    expect(refused(withCosmetics({ decorations: { fence: 20 }, placed: many(18) }, ["home-farm", "market-town"]))).toBe(false);
    expect(refused(withCosmetics({ decorations: { fence: 20 }, placed: many(19) }, ["home-farm", "market-town"]))).toBe(true);
  });
});

describe("the 2-to-3 migration", () => {
  it("carries the schema 2 groups, drops the empty slots and defaults the rest", () => {
    const result = migrate(v2Fixture());
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const save = result.value.save;
    const old = v2Fixture();
    expect(result.value.fromSchema).toBe(2);
    expect(save).toMatchObject({ schema: 3, saveId: "old-save", updatedAt: NOW - 1000, openedAt: NOW - 1000 });
    // A save written before notRightRuns existed reads it as its failed runs (1 here).
    expect(save.progress).toEqual({ ...old.progress, objectives: { "first-sprout": { ...old.progress.objectives["first-sprout"], notRightRuns: 1 } } });
    expect(save.code).toEqual(old.code);
    expect(save.practice).toEqual(old.practice);
    expect(save.settings).toEqual(old.settings);
    expect(save).not.toHaveProperty("world");
    expect(save).not.toHaveProperty("economy");
    expect(save).not.toHaveProperty("research");
    expect(save.unlocks.islands).toEqual(["home-farm"]);
    expect(save.daily.goal).toBe(60);
    expect(save.xp).toEqual({ total: 0, paid: {} });
    // And it is a valid schema 3 save that round-trips.
    expect(parseSave(JSON.parse(JSON.stringify(save)))).toEqual({ ok: true, value: save });
  });

  it("refuses a damaged schema 2 save instead of migrating garbage", () => {
    const damaged = v2Fixture();
    damaged.progress.objectives["first-sprout"].status = "done";
    expect(migrate(damaged)).toMatchObject({ ok: false, error: { code: "invalid" } });
    expect(migrate({ ...v2Fixture(), extra: 1 }).ok).toBe(false);
  });

  it("registers MIGRATIONS[2] only", () => {
    expect(Object.keys(MIGRATIONS)).toEqual(["2"]);
  });
});

describe("storage and transfer with schema 2 input", () => {
  it("loads a stored schema 2 save as schema 3 and reports the migration", () => {
    const store = createMemoryStore({ [SAVE_KEY]: JSON.stringify(v2Fixture()) });
    const loaded = loadSave(store, NOW, () => "x");
    expect(loaded).toMatchObject({ kind: "loaded", migratedFrom: 2, save: { schema: 3, saveId: "old-save" } });
    expect(store.getItem(SAVE_KEY)).toContain('"schema":2'); // loading alone writes nothing; the store writes it back
  });

  it("writes schema 3 and loads it back unchanged", () => {
    const store = createMemoryStore();
    const save = createEmptySave("abc", NOW);
    expect(writeSave(store, save).ok).toBe(true);
    expect(store.getItem(SAVE_KEY)).toContain('"schema":3');
    expect(loadSave(store, NOW, () => "x")).toEqual({ kind: "loaded", save, migratedFrom: null });
  });

  it("imports a schema 2 export file by migrating it, and exports schema 3", async () => {
    const save = v2Fixture();
    const file = { format: "farmbots-save", schema: 2, exportedAt: "2026-12-12T10:00:00.000Z", sha256: await sha256Hex(JSON.stringify(save)), save };
    const preview = await previewImport(JSON.stringify(file), null);
    expect(preview).toMatchObject({ ok: true, value: { fromSchema: 2, incoming: { schema: 3, saveId: "old-save" } } });
    if (!preview.ok) {
      return;
    }
    const store = createMemoryStore();
    expect(commitImport(store, preview.value).ok).toBe(true);
    expect(loadSave(store, NOW, () => "x")).toMatchObject({ kind: "loaded", migratedFrom: null });
    const exported = await exportSave(preview.value.incoming, new Date("2026-12-13T00:00:00.000Z"));
    expect(exported.ok && JSON.parse(exported.value)).toMatchObject({ schema: 3, save: { schema: 3 } });
  });

  it("round-trips a save with every group filled in through export and import", async () => {
    const save = JSON.parse(JSON.stringify(createEmptySave("full", NOW))) as Json;
    save.xp = { total: 500, paid: { "step:a/b": 5, "challenge:first-sprout": 60, "mastery:B2.3.1": 100 } };
    save.coins = { count: 40, lifetime: 90, firstHarvest: { WHEAT: NOW }, harvested: { WHEAT: 12 }, cropsSeen: 17 };
    save.bests = { "first-sprout": { ticks: { value: 12, at: NOW }, compares: null, swaps: null, probes: { value: 3, at: NOW } } };
    save.unlocks = { ids: ["feature:java.arraylist", "crop:CORN"], fieldLevel: 1, islands: ["home-farm", "market-town"] };
    save.cosmetics = { skins: ["straw-hat"], equipped: "straw-hat", decorations: { fence: 2 }, setRewards: ["scarecrow"], placed: [{ item: "fence", slot: 0, x: -3, y: 4, rotation: 1 }] };
    save.album = { seen: ["WHEAT"], sets: ["crops"], badges: [{ id: "streak-3", at: NOW }] };
    save.notices = { shown: ["welcome"], exportReminderAt: NOW + 1 };
    const exported = await exportSave(save as Save, new Date("2026-12-13T00:00:00.000Z"));
    expect(exported.ok).toBe(true);
    if (!exported.ok) {
      return;
    }
    const preview = await previewImport(exported.value, null);
    expect(preview.ok && JSON.stringify(preview.value.incoming)).toBe(JSON.stringify(save));
  });
});
