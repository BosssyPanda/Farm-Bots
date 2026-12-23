/*
 * The schema 3 strict parser (AGENTS.md §5.6; universe brief v2 section 7.1, item U1): every field checked at
 * the boundary, unknown keys refused at every level, every id matched against a pattern and every map and
 * array capped, and a fresh object built in canonical key order, so `parseSave(JSON.parse(JSON.stringify(save)))`
 * returns a value equal to `save` and serialises to the same text. It returns a typed error and never throws
 * on bad input. Schema 2 is read only by the migration (schemaV2.ts).
 */

import {
  DAILY_GOALS,
  DEFAULT_DAILY_GOAL,
  FARM_LEGACY_MAX_HEIGHT,
  FARM_LEGACY_MAX_WIDTH,
  FARM_START_HEIGHT,
  FARM_START_WIDTH,
  FIRST_ISLAND_ID,
  MAX_DECORATION_COPIES,
  MAX_FREEZES,
  PLACE_COORD_MAX,
  SLOTS_MAX,
  SLOTS_PER_ISLAND,
  SLOTS_START,
  STREAK_MOMENTS,
} from "@/content/economy/params";
import { OBJECTIVE_ID_PATTERN, RUN_ID_PATTERN } from "@/lib/runner/contract";
import {
  CONCEPT_CODE,
  DRILL_ID,
  SETTING_KEY,
  Invalid,
  bad,
  bool,
  exact,
  int,
  map,
  readCode,
  readConcept,
  readDrill,
  readObjective,
  readSetting,
  str,
} from "./parseKit";
import {
  type AlbumGroup,
  type BestValue,
  type CoinsGroup,
  type ComebackState,
  type CosmeticsGroup,
  type DailyGroup,
  type FarmGroup,
  type FarmTile,
  type NoticesGroup,
  type ReviewGroup,
  type ReviewTopic,
  type ObjectiveBests,
  type PlacedItem,
  type Result,
  type Save,
  type StepRecord,
  type StepsGroup,
  type StreakGroup,
  type UnlocksGroup,
  type XpGroup,
  BEST_METRICS,
  CROP_ID_PATTERN,
  DAY_KEY_PATTERN,
  ITEM_ID_PATTERN,
  MAX_ALBUM_SEEN,
  MAX_ALBUM_SETS,
  MAX_BADGES,
  MAX_CONCEPTS,
  MAX_CROP_IDS,
  MAX_DECORATION_ITEMS,
  MAX_DRILLS,
  MAX_ISLANDS,
  MAX_NOTICES,
  MAX_OBJECTIVES,
  MAX_REVIEW_TOPICS,
  MAX_SET_REWARDS,
  MAX_SETTINGS,
  MAX_SKINS,
  MAX_STEP_RECORDS,
  MAX_UNLOCK_IDS,
  MAX_XP_SOURCES,
  SAVE_SCHEMA,
  STEP_ID_PATTERN,
  UNLOCK_ID_PATTERN,
  fail,
  ok,
} from "./types";

/** Placement slots available when `openedIslands` islands are open (brief 5.3): 12, plus 6 for each island after the first, 60 at most. */
export function slotsAvailable(openedIslands: number): number {
  return Math.min(SLOTS_MAX, SLOTS_START + SLOTS_PER_ISLAND * Math.max(0, openedIslands - 1));
}

const SOURCE_KEY = /^(step|challenge|mastery):(.{1,200})$/;

function dayKey(value: unknown, path: string): string {
  if (typeof value !== "string" || !DAY_KEY_PATTERN.test(value)) {
    bad(path, "is not a day key (YYYY-MM-DD)");
  }
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    bad(path, "is not a real calendar date");
  }
  return value;
}

function nullable<T>(value: unknown, read: (entry: unknown) => T): T | null {
  return value === null ? null : read(value);
}

function idList(value: unknown, path: string, max: number, pattern: RegExp): string[] {
  if (!Array.isArray(value) || value.length > max) {
    bad(path, `is not an array of at most ${max}`);
  }
  const seen = new Set<string>();
  return value.map((entry: unknown, index: number) => {
    const id = str(entry, `${path}[${index}]`, pattern);
    if (seen.has(id)) {
      bad(`${path}[${index}]`, "repeats an earlier entry");
    }
    seen.add(id);
    return id;
  });
}

function readStep(value: unknown, path: string): StepRecord {
  const r = exact(value, path, ["done", "solvedOnTry", "xpPaid", "answerShown", "skipped"]);
  const done = bool(r.done, `${path}.done`);
  const solvedOnTry = r.solvedOnTry === null ? null : int(r.solvedOnTry, `${path}.solvedOnTry`, 1);
  const xpPaid = int(r.xpPaid, `${path}.xpPaid`);
  if (r.skipped !== null && r.skipped !== "test-out") {
    bad(`${path}.skipped`, 'is not null or "test-out"');
  }
  const skipped = r.skipped;
  if (!done && (solvedOnTry !== null || xpPaid > 0)) {
    bad(path, "is not done but has a solve or paid XP");
  }
  if (skipped !== null && xpPaid > 0) {
    bad(path, "was skipped but paid XP");
  }
  return { done, solvedOnTry, xpPaid, answerShown: bool(r.answerShown, `${path}.answerShown`), skipped };
}

function readSteps(value: unknown): StepsGroup {
  const g = exact(value, "save.steps", ["records", "current"]);
  return {
    records: map(g.records, "save.steps.records", MAX_STEP_RECORDS, STEP_ID_PATTERN, readStep),
    current: nullable(g.current, (entry) => str(entry, "save.steps.current", STEP_ID_PATTERN)),
  };
}

function readXp(value: unknown): XpGroup {
  const g = exact(value, "save.xp", ["total", "paid"]);
  const total = int(g.total, "save.xp.total");
  let sum = 0;
  const paid = map(g.paid, "save.xp.paid", MAX_XP_SOURCES, SOURCE_KEY, (entry, path, key) => {
    const kind = SOURCE_KEY.exec(key)?.[1];
    const rest = key.slice((kind ?? "").length + 1);
    const pattern = kind === "step" ? STEP_ID_PATTERN : kind === "challenge" ? OBJECTIVE_ID_PATTERN : CONCEPT_CODE;
    if (!pattern.test(rest)) {
      bad(path, "is not a valid source key");
    }
    const amount = int(entry, path);
    sum += amount;
    return amount;
  });
  if (sum > total) {
    bad("save.xp.paid", "pays more XP than the total");
  }
  return { total, paid };
}

function readDaily(value: unknown): DailyGroup {
  const g = exact(value, "save.daily", ["goal", "day", "xp", "goalMet", "reviewCards", "farmRuns"]);
  const goal = DAILY_GOALS.find((size) => size === g.goal);
  if (goal === undefined) {
    bad("save.daily.goal", `is not one of ${DAILY_GOALS.join(", ")}`);
  }
  return {
    goal,
    day: nullable(g.day, (entry) => dayKey(entry, "save.daily.day")),
    xp: int(g.xp, "save.daily.xp"),
    goalMet: bool(g.goalMet, "save.daily.goalMet"),
    reviewCards: int(g.reviewCards, "save.daily.reviewCards", 0, 3),
    farmRuns: int(g.farmRuns, "save.daily.farmRuns"),
  };
}

function readComeback(value: unknown): ComebackState {
  const g = exact(value, "save.streak.comeback", ["oldCount", "offeredAt", "xp", "lastUsedDay"]);
  const oldCount = int(g.oldCount, "save.streak.comeback.oldCount");
  const offeredAt = nullable(g.offeredAt, (entry) => int(entry, "save.streak.comeback.offeredAt"));
  if ((oldCount > 0) !== (offeredAt !== null)) {
    bad("save.streak.comeback", "has an old count without an offer time, or the reverse");
  }
  return { oldCount, offeredAt, xp: int(g.xp, "save.streak.comeback.xp"), lastUsedDay: nullable(g.lastUsedDay, (entry) => dayKey(entry, "save.streak.comeback.lastUsedDay")) };
}

function readStreak(value: unknown): StreakGroup {
  const g = exact(value, "save.streak", ["count", "best", "lastDay", "freezes", "freezePaidAt", "restWeekday", "restChangedDay", "comeback", "moments"]);
  const count = int(g.count, "save.streak.count");
  const best = int(g.best, "save.streak.best");
  if (best < count) {
    bad("save.streak.best", "is below the current count");
  }
  if (!Array.isArray(g.moments) || g.moments.length > STREAK_MOMENTS.length) {
    bad("save.streak.moments", "is not a list of reached moments");
  }
  const moments = g.moments.map((entry: unknown, index: number) => {
    const moment = int(entry, `save.streak.moments[${index}]`);
    if (!STREAK_MOMENTS.includes(moment)) {
      bad(`save.streak.moments[${index}]`, `is not one of ${STREAK_MOMENTS.join(", ")}`);
    }
    return moment;
  });
  if (moments.some((moment: number, index: number) => index > 0 && moment <= moments[index - 1])) {
    bad("save.streak.moments", "is not ascending without repeats");
  }
  return {
    count,
    best,
    lastDay: nullable(g.lastDay, (entry) => dayKey(entry, "save.streak.lastDay")),
    freezes: int(g.freezes, "save.streak.freezes", 0, MAX_FREEZES),
    freezePaidAt: int(g.freezePaidAt, "save.streak.freezePaidAt"),
    restWeekday: nullable(g.restWeekday, (entry) => int(entry, "save.streak.restWeekday", 0, 6)),
    restChangedDay: nullable(g.restChangedDay, (entry) => dayKey(entry, "save.streak.restChangedDay")),
    comeback: readComeback(g.comeback),
    moments,
  };
}

function readCoins(value: unknown): CoinsGroup {
  // cropsSeen came after the first schema 3 saves: a save without it has seen 0.
  const given = typeof value === "object" && value !== null && !Array.isArray(value) && !("cropsSeen" in value) ? { ...(value as Record<string, unknown>), cropsSeen: 0 } : value;
  const g = exact(given, "save.coins", ["count", "lifetime", "firstHarvest", "harvested", "cropsSeen"]);
  const count = int(g.count, "save.coins.count");
  const lifetime = int(g.lifetime, "save.coins.lifetime");
  if (lifetime < count) {
    bad("save.coins.lifetime", "is below the coin count");
  }
  return {
    count,
    lifetime,
    firstHarvest: map(g.firstHarvest, "save.coins.firstHarvest", MAX_CROP_IDS, CROP_ID_PATTERN, (entry, path) => int(entry, path)),
    harvested: map(g.harvested, "save.coins.harvested", MAX_CROP_IDS, CROP_ID_PATTERN, (entry, path) => int(entry, path)),
    cropsSeen: int(g.cropsSeen, "save.coins.cropsSeen"),
  };
}

function readBest(value: unknown, path: string): BestValue | null {
  if (value === null) {
    return null;
  }
  const b = exact(value, path, ["value", "at"]);
  return { value: int(b.value, `${path}.value`), at: int(b.at, `${path}.at`) };
}

function readObjectiveBests(value: unknown, path: string): ObjectiveBests {
  const b = exact(value, path, BEST_METRICS);
  return {
    ticks: readBest(b.ticks, `${path}.ticks`),
    compares: readBest(b.compares, `${path}.compares`),
    swaps: readBest(b.swaps, `${path}.swaps`),
    probes: readBest(b.probes, `${path}.probes`),
  };
}

function readUnlocks(value: unknown): UnlocksGroup {
  const g = exact(value, "save.unlocks", ["ids", "fieldLevel", "islands"]);
  return {
    ids: idList(g.ids, "save.unlocks.ids", MAX_UNLOCK_IDS, UNLOCK_ID_PATTERN),
    fieldLevel: int(g.fieldLevel, "save.unlocks.fieldLevel"),
    islands: idList(g.islands, "save.unlocks.islands", MAX_ISLANDS, ITEM_ID_PATTERN),
  };
}

function readTile(value: unknown, path: string): FarmTile {
  const hasNumber = typeof value === "object" && value !== null && Object.prototype.hasOwnProperty.call(value, "number");
  const t = exact(value, path, hasNumber ? ["crop", "plantedAt", "growth", "number", "moisture"] : ["crop", "plantedAt", "growth", "moisture"]);
  return {
    crop: nullable(t.crop, (entry) => str(entry, `${path}.crop`, CROP_ID_PATTERN)),
    // A crop planted before tick 0 has a negative plantedAt (contract: harvest-til-done).
    plantedAt: int(t.plantedAt, `${path}.plantedAt`, Number.MIN_SAFE_INTEGER),
    growth: int(t.growth, `${path}.growth`),
    ...(hasNumber ? { number: int(t.number, `${path}.number`, 0, 9) } : {}),
    moisture: int(t.moisture, `${path}.moisture`, 0, 100),
  };
}

function readFarm(value: unknown): FarmGroup {
  const g = exact(value, "save.farm", ["tick", "width", "height", "tiles", "program"]);
  const width = int(g.width, "save.farm.width", 1, FARM_LEGACY_MAX_WIDTH);
  const height = int(g.height, "save.farm.height", 1, FARM_LEGACY_MAX_HEIGHT);
  if (!Array.isArray(g.tiles) || g.tiles.length !== width * height) {
    bad("save.farm.tiles", `is not an array of width x height (${width * height}) tiles`);
  }
  return {
    tick: int(g.tick, "save.farm.tick"),
    width,
    height,
    tiles: g.tiles.map((entry: unknown, index: number) => readTile(entry, `save.farm.tiles[${index}]`)),
    // The Farm Program is saved code: the same submission rules, under the free plot's objective id.
    program: nullable(g.program, (entry) => readCode(entry, "save.farm.program", "free-plot")),
  };
}

function readPlaced(value: unknown, path: string): PlacedItem {
  const p = exact(value, path, ["item", "slot", "x", "y", "rotation"]);
  return {
    item: str(p.item, `${path}.item`, ITEM_ID_PATTERN),
    slot: int(p.slot, `${path}.slot`, 0, SLOTS_MAX - 1),
    x: int(p.x, `${path}.x`, -PLACE_COORD_MAX, PLACE_COORD_MAX),
    y: int(p.y, `${path}.y`, -PLACE_COORD_MAX, PLACE_COORD_MAX),
    rotation: int(p.rotation, `${path}.rotation`, 0, 3),
  };
}

function readCosmetics(value: unknown, openedIslands: number): CosmeticsGroup {
  const g = exact(value, "save.cosmetics", ["skins", "equipped", "decorations", "setRewards", "placed"]);
  const skins = idList(g.skins, "save.cosmetics.skins", MAX_SKINS, ITEM_ID_PATTERN);
  const equipped = nullable(g.equipped, (entry) => str(entry, "save.cosmetics.equipped", ITEM_ID_PATTERN));
  if (equipped !== null && !skins.includes(equipped)) {
    bad("save.cosmetics.equipped", "is not an owned skin");
  }
  const decorations = map(g.decorations, "save.cosmetics.decorations", MAX_DECORATION_ITEMS, ITEM_ID_PATTERN, (entry, path) => int(entry, path, 1, MAX_DECORATION_COPIES));
  const setRewards = idList(g.setRewards, "save.cosmetics.setRewards", MAX_SET_REWARDS, ITEM_ID_PATTERN);
  for (const reward of setRewards) {
    if (Object.prototype.hasOwnProperty.call(decorations, reward)) {
      bad("save.cosmetics.setRewards", `holds "${reward}", which is also a decoration`);
    }
  }
  if (!Array.isArray(g.placed) || g.placed.length > SLOTS_MAX) {
    bad("save.cosmetics.placed", `is not an array of at most ${SLOTS_MAX}`);
  }
  const placed = g.placed.map((entry: unknown, index: number) => readPlaced(entry, `save.cosmetics.placed[${index}]`));
  if (placed.length > slotsAvailable(openedIslands)) {
    bad("save.cosmetics.placed", `holds more items than the ${slotsAvailable(openedIslands)} slots available`);
  }
  const slots = new Set<number>();
  const copies = new Map<string, number>();
  for (const item of placed) {
    if (slots.has(item.slot)) {
      bad("save.cosmetics.placed", `uses slot ${item.slot} twice`);
    }
    slots.add(item.slot);
    const owned = setRewards.includes(item.item) ? 1 : Object.prototype.hasOwnProperty.call(decorations, item.item) ? decorations[item.item] : 0;
    const used = (copies.get(item.item) ?? 0) + 1;
    if (used > owned) {
      bad("save.cosmetics.placed", `places "${item.item}" more often than it is owned`);
    }
    copies.set(item.item, used);
  }
  return { skins, equipped, decorations, setRewards, placed };
}

function readAlbum(value: unknown): AlbumGroup {
  const g = exact(value, "save.album", ["seen", "sets", "badges"]);
  if (!Array.isArray(g.badges) || g.badges.length > MAX_BADGES) {
    bad("save.album.badges", `is not an array of at most ${MAX_BADGES}`);
  }
  const seen = new Set<string>();
  const badges = g.badges.map((entry: unknown, index: number) => {
    const path = `save.album.badges[${index}]`;
    const b = exact(entry, path, ["id", "at"]);
    const id = str(b.id, `${path}.id`, ITEM_ID_PATTERN);
    if (seen.has(id)) {
      bad(path, "repeats an earlier badge");
    }
    seen.add(id);
    return { id, at: int(b.at, `${path}.at`) };
  });
  return {
    seen: idList(g.seen, "save.album.seen", MAX_ALBUM_SEEN, ITEM_ID_PATTERN),
    sets: idList(g.sets, "save.album.sets", MAX_ALBUM_SETS, ITEM_ID_PATTERN),
    badges,
  };
}

function readNotices(value: unknown): NoticesGroup {
  const g = exact(value, "save.notices", ["shown", "exportReminderAt"]);
  return {
    shown: idList(g.shown, "save.notices.shown", MAX_NOTICES, ITEM_ID_PATTERN),
    exportReminderAt: nullable(g.exportReminderAt, (entry) => int(entry, "save.notices.exportReminderAt")),
  };
}

/** The practice group: every topic's stage, due day, first step and tries. */
function readReview(raw: unknown): ReviewGroup {
  // The first build of the group (no `offered`, no `lessons` on a topic) may be stored already: it loads with the new fields filled.
  const value =
    typeof raw === "object" && raw !== null && !Array.isArray(raw)
      ? {
          ...raw,
          offered: (raw as { offered?: unknown }).offered ?? null,
          gold: (raw as { gold?: unknown }).gold ?? {},
          topics: Object.fromEntries(Object.entries((raw as { topics?: Record<string, unknown> }).topics ?? {}).map(([code, topic]) => [code, typeof topic === "object" && topic !== null ? { lessons: 0, ...topic } : topic])),
        }
      : raw;
  const g = exact(value, "save.review", ["topics", "learned", "seen", "offered", "gold"]);
  const topics = map(g.topics, "save.review.topics", MAX_REVIEW_TOPICS, CONCEPT_CODE, (entry, path): ReviewTopic => {
    const t = exact(entry, path, ["stage", "due", "lessons", "step", "tries"]);
    const stage = int(t.stage, `${path}.stage`, 1);
    if (stage > 3) {
      bad(`${path}.stage`, "is not 1, 2 or 3");
    }
    return { stage: stage as 1 | 2 | 3, due: dayKey(t.due, `${path}.due`), lessons: int(t.lessons, `${path}.lessons`), step: str(t.step, `${path}.step`, STEP_ID_PATTERN), tries: int(t.tries, `${path}.tries`, 1) };
  });
  return {
    topics,
    learned: idList(g.learned, "save.review.learned", MAX_REVIEW_TOPICS, CONCEPT_CODE),
    seen: map(g.seen, "save.review.seen", MAX_REVIEW_TOPICS, CONCEPT_CODE, (entry, path) => dayKey(entry, path)),
    offered: nullable(g.offered, (entry) => dayKey(entry, "save.review.offered")),
    gold: map(g.gold, "save.review.gold", MAX_REVIEW_TOPICS, CONCEPT_CODE, (entry, path) => {
      const n = exact(entry, path, ["clean", "predict", "fill", "retry"]);
      return { clean: bool(n.clean, `${path}.clean`), predict: bool(n.predict, `${path}.predict`), fill: bool(n.fill, `${path}.fill`), retry: nullable(n.retry, (day) => dayKey(day, `${path}.retry`)) };
    }),
  };
}

function readSave(input: unknown): Save {
  // A save written before practice existed has no `review`: it loads with an empty one.
  const value = typeof input === "object" && input !== null && !Array.isArray(input) && (input as { review?: unknown }).review === undefined ? { ...input, review: emptyReview() } : input;
  const s = exact(value, "save", [
    "schema",
    "saveId",
    "updatedAt",
    "openedAt",
    "progress",
    "code",
    "practice",
    "settings",
    "steps",
    "xp",
    "daily",
    "streak",
    "coins",
    "bests",
    "unlocks",
    "farm",
    "cosmetics",
    "album",
    "notices",
    "review",
  ]);
  if (s.schema !== SAVE_SCHEMA) {
    bad("save.schema", `is not ${SAVE_SCHEMA}`);
  }
  const progress = exact(s.progress, "save.progress", ["objectives", "concepts", "current"]);
  const objectives = map(progress.objectives, "save.progress.objectives", MAX_OBJECTIVES, OBJECTIVE_ID_PATTERN, readObjective);
  const unlocks = readUnlocks(s.unlocks);
  return {
    schema: SAVE_SCHEMA,
    saveId: str(s.saveId, "save.saveId", RUN_ID_PATTERN),
    updatedAt: int(s.updatedAt, "save.updatedAt"),
    openedAt: int(s.openedAt, "save.openedAt"),
    progress: {
      objectives,
      concepts: map(progress.concepts, "save.progress.concepts", MAX_CONCEPTS, CONCEPT_CODE, readConcept),
      current: progress.current === null ? null : str(progress.current, "save.progress.current", OBJECTIVE_ID_PATTERN),
    },
    code: map(s.code, "save.code", MAX_OBJECTIVES, OBJECTIVE_ID_PATTERN, (entry, path, key) => readCode(entry, path, key)),
    practice: map(s.practice, "save.practice", MAX_DRILLS, DRILL_ID, readDrill),
    settings: map(s.settings, "save.settings", MAX_SETTINGS, SETTING_KEY, readSetting),
    steps: readSteps(s.steps),
    xp: readXp(s.xp),
    daily: readDaily(s.daily),
    streak: readStreak(s.streak),
    coins: readCoins(s.coins),
    bests: map(s.bests, "save.bests", MAX_OBJECTIVES, OBJECTIVE_ID_PATTERN, readObjectiveBests),
    unlocks,
    farm: readFarm(s.farm),
    cosmetics: readCosmetics(s.cosmetics, unlocks.islands.length),
    album: readAlbum(s.album),
    notices: readNotices(s.notices),
    review: readReview(s.review),
  };
}

/** Validates an unknown value (already JSON-parsed) as the current save and returns a fresh canonical copy. */
export function parseSave(value: unknown): Result<Save> {
  try {
    return ok(readSave(value));
  } catch (error) {
    if (error instanceof Invalid) {
      return fail("invalid", `The save is not valid: ${error.message}.`, error.path);
    }
    return fail("invalid", "The save could not be read.");
  }
}

/** The farm's tiles for an empty field: nothing planted, nothing watered. */
export function emptyTiles(width: number, height: number): ReadonlyArray<FarmTile> {
  return Array.from({ length: width * height }, () => ({ crop: null, plantedAt: 0, growth: 0, moisture: 0 }));
}

export function emptyReview(): ReviewGroup {
  return { topics: {}, learned: [], seen: {}, offered: null, gold: {} };
}

/**
 * The defaults of every group added in schema 3, for a fresh save and for the 2-to-3 migration. Home Farm is
 * open, the goal is 60, the farm is the 6 x 4 start field, nothing is owned.
 */
export function defaultGroups(): Pick<Save, "steps" | "xp" | "daily" | "streak" | "coins" | "bests" | "unlocks" | "farm" | "cosmetics" | "album" | "notices" | "review"> {
  return {
    steps: { records: {}, current: null },
    xp: { total: 0, paid: {} },
    daily: { goal: DEFAULT_DAILY_GOAL, day: null, xp: 0, goalMet: false, reviewCards: 0, farmRuns: 0 },
    streak: {
      count: 0,
      best: 0,
      lastDay: null,
      freezes: 0,
      freezePaidAt: 0,
      restWeekday: null,
      restChangedDay: null,
      comeback: { oldCount: 0, offeredAt: null, xp: 0, lastUsedDay: null },
      moments: [],
    },
    coins: { count: 0, lifetime: 0, firstHarvest: {}, harvested: {}, cropsSeen: 0 },
    bests: {},
    unlocks: { ids: [], fieldLevel: 0, islands: [FIRST_ISLAND_ID] },
    farm: { tick: 0, width: FARM_START_WIDTH, height: FARM_START_HEIGHT, tiles: emptyTiles(FARM_START_WIDTH, FARM_START_HEIGHT), program: null },
    cosmetics: { skins: [], equipped: null, decorations: {}, setRewards: [], placed: [] },
    album: { seen: [], sets: [], badges: [] },
    notices: { shown: [], exportReminderAt: null },
    review: emptyReview(),
  };
}

/** A fresh save with no progress. `saveId` must match `^[A-Za-z0-9_-]{1,64}$`. */
export function createEmptySave(saveId: string, now: number): Save {
  return {
    schema: SAVE_SCHEMA,
    saveId,
    updatedAt: now,
    openedAt: now,
    progress: { objectives: {}, concepts: {}, current: null },
    code: {},
    practice: {},
    settings: {},
    ...defaultGroups(),
  };
}

