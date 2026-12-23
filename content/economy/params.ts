/*
 * The single home of the game's numbers (universe brief v2, item U1; item U9 adds crop values and prices).
 * Every figure the reducers in lib/game/ and the save parser in lib/save/ use is defined here, once, with its
 * source: a brief section, and a drafted-figure id (D1 to D12, brief section 10 "Drafted figures") where it
 * has one. The founder approved every drafted figure as drafted on 2026-12-13; they are tuned at balance
 * checkpoint C1. Pure data: no I/O, no clock.
 */

// ---- XP (brief 5.4) --------------------------------------------------------------------------------

/** The six lesson step types, in the order of the standard 5-step walk (brief 3.1). */
export const STEP_KINDS = ["watch", "predict", "tweak", "fill", "fix", "write"] as const;
export type StepKind = (typeof STEP_KINDS)[number];

/** XP for finishing a step, once per step: Watch / Predict / Tweak / Fill / Fix / Write (brief 5.4, D11). */
export const STEP_XP: Readonly<Record<StepKind, number>> = { watch: 2, predict: 5, tweak: 6, fill: 8, fix: 10, write: 12 };

/** A Predict step pays 5 on the first try, 2 on the second and 1 after two wrong ones (brief 3.1, Predict row). */
export const PREDICT_XP_BY_TRY: ReadonlyArray<number> = [5, 2, 1];

/** A step whose answer was shown pays this and still counts as done (brief 3.1 and 5.4). */
export const SHOWN_ANSWER_XP = 1;

/** First pass of a concept's gate challenge (brief 5.4, D11). Not when the pass was assisted (the answer was shown with Show me): that pays SHOWN_ANSWER_XP instead. A test-out pass pays it too. */
export const GATE_CHALLENGE_XP = 60;

/** First pass of any other challenge of the concept: an extra challenge (brief 5.4, D11). */
export const EXTRA_CHALLENGE_XP = 20;

/** A concept becoming mastered, once (brief 5.4, D11). */
export const MASTERY_XP = 100;

/** One Daily Review card (brief 5.4, D7). */
export const REVIEW_CARD_XP = 6;

/** Daily Review cards per day: 3 cards of 6 XP make the 18 XP cap (brief 5.4, D7). They pay from the first day on (owner, 2026-12-23; before: only after 2 passed gate challenges). */
export const REVIEW_CARDS_PER_DAY = 3;

// ---- Practice: what the player got wrong comes back (lib/game/practice.ts) ---------------------------------

/** The exact missed step comes back first after the player has finished this many more lessons (owner, 23 December: "After 3 more lessons"). */
export const REVIEW_FIRST_RETURN_LESSONS = 3;
/** Days after a right return until the next one: the topic's predict-2 after 3, its fill-2 after 7 more. */
export const REVIEW_GAP_DAYS = [3, 7] as const;
/** Days until a return that was not right comes again. */
export const REVIEW_RETRY_DAYS = 1;
/** The tries a Show me counts as, so a topic the player gave up on comes first. */
export const REVIEW_SHOW_ME_TRIES = 99;
/** A challenge with this many wrong runs (or its Show me) makes its topic come back. */
export const REVIEW_CHALLENGE_WRONG_RUNS = 2;
/** Fewer finished topics than this and nothing due: no practice. */
export const REVIEW_MIN_FINISHED = 2;

// ---- Level curve (brief 5.5, D11) ------------------------------------------------------------------

/** XP from level n to n + 1 is LEVEL_BASE_XP + LEVEL_STEP_XP x (n - 1). */
export const LEVEL_BASE_XP = 60;
export const LEVEL_STEP_XP = 12;
/** The top level; XP past it changes nothing (brief 5.5: "Level curve to 50"). */
export const MAX_LEVEL = 50;
/** Titles, 5 levels each, from level 1 (brief 5.5, ruled "10 titles, 5 levels each"). */
export const LEVEL_TITLES: ReadonlyArray<string> = [
  "Seedling",
  "Farmhand",
  "Row Runner",
  "Field Foreman",
  "Barn Boss",
  "Mill Mechanic",
  "Dock Captain",
  "Island Surveyor",
  "Sky Steward",
  "Archipelago Master",
];
export const LEVELS_PER_TITLE = 5;

// ---- Daily goal and the day (brief 5.6, 5.7) --------------------------------------------------------

/** XP per day the player can choose: 30 / 60 / 100 / 200, ruled (brief 5.6, row 18). */
export const DAILY_GOALS = [30, 60, 100, 200] as const;
export type DailyGoal = (typeof DAILY_GOALS)[number];
/** The default goal, ruled "default 60" (brief 5.6, row 18). */
export const DEFAULT_DAILY_GOAL: DailyGoal = 60;
/** A day starts at local 04:00 (brief 5.7, D4). */
export const DAY_BOUNDARY_HOURS = 4;
/** The device's UTC offset in minutes, east positive: UTC-12:00 to UTC+14:00 (the range of real time zones). */
export const UTC_OFFSET_MIN_MINUTES = -720;
export const UTC_OFFSET_MAX_MINUTES = 840;

// ---- Streak (brief 5.7, D4) -------------------------------------------------------------------------

/** A day counts at this much learning XP, ruled "Earn 15 XP of learning" (brief 5.7, row 19). */
export const STREAK_BAR_XP = 15;
/** One freeze is earned each time the count reaches a multiple of this (brief 5.7, D4). */
export const FREEZE_EVERY_DAYS = 7;
/** Freezes held at most (brief 5.7, D4). */
export const MAX_FREEZES = 2;
/** The rest weekday can change once in this many days (brief 5.7, D4). */
export const REST_DAY_CHANGE_DAYS = 14;
/** Comeback day: earn this much XP ... (brief 5.7, D4) */
export const COMEBACK_XP = 30;
/** ... within this many hours of the next opening ... (brief 5.7, D4) */
export const COMEBACK_WINDOW_HOURS = 24;
/** ... allowed once in this many days (brief 5.7, D4). */
export const COMEBACK_COOLDOWN_DAYS = 30;
/** Streak counts that play a reward moment once (brief 6, section 7.1 "reward-moment flags"). */
export const STREAK_MOMENTS: ReadonlyArray<number> = [3, 7, 30, 100];

// ---- Coins and farm pay (brief 5.1, 5.8 item 4, D8) -------------------------------------------------

/** Farm runs 1 to this number each day pay 100 percent (brief 5.8, D8). */
export const FARM_PAY_FULL_RUNS = 4;
/** Runs after the full ones, up to this number, pay FARM_PAY_REDUCED_PERCENT; later runs pay 0 (brief 5.8, D8). */
export const FARM_PAY_REDUCED_UNTIL_RUN = 10;
export const FARM_PAY_REDUCED_PERCENT = 25;
/** The golden crop (owner, 23 Dec 2026: "now and then 1 crop is golden: a big flash and 10 extra coins"): only in a run that pays in full. */
export const GOLDEN_COINS = 10;
/** About 1 of this many fully paid runs has a golden crop, at most 1 crop in a run. */
export const GOLDEN_EVERY = 3;
/** A run with fewer harvests than this has none. */
export const GOLDEN_MIN_HARVESTS = 3;
/** The first harvest of each crop pays this once (brief 5.1). */
export const FIRST_HARVEST_BONUS = 25;

/**
 * Coins per harvested crop (brief 4.2 and 5.1). All ten crops are in the engine (2026-12-23).
 */
export const CROP_VALUE: Readonly<Record<string, number>> = {
  WHEAT: 2,
  CARROT: 3,
  CORN: 4,
  SUNFLOWER: 6,
  PUMPKIN: 8,
  BERRY: 5,
  PETAL: 7,
  MELON: 12,
  CLOVER: 1,
  GOURD: 15,
};
/** Corn harvested on a tile where (x + y) % 2 == 0 pays this many times its value (brief 5.1: 4 becomes 8). */
export const CHECKERBOARD_MULTIPLIER = 2;
/** A full row of ripe pumpkins pays this on top, once per row (brief 5.1). */
export const ROW_BONUS = 20;
/** A strip of ripe sunflowers exactly the season's length pays this on top, once per strip (brief 4.2, U-K05). */
export const STRIP_BONUS = 10;
/** Gourds of a group harvested whole pay this many times their value (farm rules page: 30 instead of 15). */
export const GROUP_MULTIPLIER = 2;
/** Each clover touching a harvested crop adds this to it. */
export const CLOVER_COINS = 1;
/** The Bin Silo pays this for each crop kept in a bin at the end of the run. */
export const SILO_COINS = 2;
/** The Price Board pays this minus 1 for every probe made, never below 0. */
export const BOARD_COINS = 40;
/** The Crate Stacker pays this for each crate that reaches the truck in its turn. */
export const STACKER_COINS = 4;
/** The Packing Press pays this for each full pack of 6 (brief 4.3, U-M04). */
export const PACK_COINS = 5;

// ---- Islands (brief 4.5, D1, D10) -------------------------------------------------------------------

/** The island open from the start (brief 4.5, U-I01). */
export const FIRST_ISLAND_ID = "home-farm";
/** Island k + 1 opens when this fraction of island k's gate challenges (rounded up, at least 1) is passed (brief 4.5, D1). */
export const GATE_FRACTION = 0.75;
/** Placement slots on the farmstead from the start, plus this many for each island opened after the first, 60 at most (brief 5.3, D10). */
export const SLOTS_START = 12;
export const SLOTS_PER_ISLAND = 6;
export const SLOTS_MAX = 60;
/** The most copies of one decoration the save holds: no more than there are slots (brief 5.3, ruled "Many copies"). */
export const MAX_DECORATION_COPIES = 60;
/** A placed item's offset from the farmstead centre, in 0.5 m blocks, each way (drafted bound; brief 5.3 gives footprints only). */
export const PLACE_COORD_MAX = 64;

// ---- The persistent farm (brief 4.4) ----------------------------------------------------------------

/** The starting field, U-F01: 6 x 4 = 24 tiles. */
export const FARM_START_WIDTH = 6;
export const FARM_START_HEIGHT = 4;
/** The largest field: 12 x 8 = 96 tiles (the founder's ruling of 2026-12-23). */
export const FARM_MAX_WIDTH = 12;
export const FARM_MAX_HEIGHT = 8;
/**
 * The farm sizes the lessons open, smallest first (brief 4.4 U-F01 to U-F04). The bigger 14 x 10 and 16 x 12 are dropped: the
 * founder's ruling of 2026-12-23 stops the field at 12 x 8. The save's unlocks.fieldLevel is an index into this list.
 */
export const FARM_FIELD_SIZES: ReadonlyArray<{ readonly width: number; readonly height: number }> = [
  { width: 6, height: 4 },
  { width: 8, height: 6 },
  { width: 10, height: 8 },
  { width: 12, height: 8 },
];
/** The largest field an older save may hold and still load (the plan went up to 16 x 12 before 2026-12-23); the engine runs 12 x 8 at most. */
export const FARM_LEGACY_MAX_WIDTH = 16;
export const FARM_LEGACY_MAX_HEIGHT = 12;

// ---- Notices (brief 9, D9) --------------------------------------------------------------------------

/** The "export your save" reminder is due this many days after the last export (brief 9, D9). */
export const EXPORT_REMINDER_DAYS = 14;
