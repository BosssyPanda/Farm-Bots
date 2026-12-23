/*
 * Coins (universe brief v2 sections 5.1 and 5.8). Coins come only from a farm run of the player's saved Farm
 * Program on the persistent farm, and buy only style. Today's farm runs 1 to 4 pay 100 percent, runs 5 to 10
 * pay 25 percent (rounded down), run 11 and later pay 0 (the run still happens). The day follows the 04:00
 * boundary. Harvested crops and first-harvest dates always count. Farm runs never give XP and never touch the
 * streak. The raw coins come from the caller (crop values arrive with item U9, params.ts); the one-time
 * first-harvest bonus of each crop is added here because only the save knows a crop is new.
 */

import { FARM_PAY_FULL_RUNS, FARM_PAY_REDUCED_PERCENT, FARM_PAY_REDUCED_UNTIL_RUN, FIRST_HARVEST_BONUS, GOLDEN_COINS } from "@/content/economy/params";
import { CROP_ID_PATTERN, MAX_CROP_IDS, type Result, type Save, fail, ok } from "@/lib/save/types";
import { rollover } from "./day";

export interface FarmRunResult {
  /** Crops harvested by this run: crop id -> count. */
  readonly harvested: Readonly<Record<string, number>>;
  /** The raw coins the harvests are worth, before the day's pay schedule. */
  readonly coins: number;
  /** 1 crop of the run was golden (goldenCrop.ts): GOLDEN_COINS on top. */
  readonly golden?: boolean;
}

export interface FarmRunOutcome {
  readonly save: Save;
  /** Which farm run of the day this was, from 1. */
  readonly runNumber: number;
  /** The percent of the raw coins this run paid: 100, 25 or 0. */
  readonly percent: number;
  /** Coins from the harvests after the schedule. */
  readonly coinsPaid: number;
  /** Coins from first harvests of crops new to the player, and from the golden crop. */
  readonly bonus: number;
  /** 1 crop of the run was golden. */
  readonly golden: boolean;
  /** Crops harvested for the first time, with count above 0. */
  readonly newCrops: ReadonlyArray<string>;
}

/** The share of a run's coins that pays, by the day's run number. */
export function payPercent(runNumber: number): number {
  if (runNumber <= FARM_PAY_FULL_RUNS) {
    return 100;
  }
  return runNumber <= FARM_PAY_REDUCED_UNTIL_RUN ? FARM_PAY_REDUCED_PERCENT : 0;
}

export function applyFarmRun(save: Save, run: FarmRunResult, now: number, offsetMinutes: number): Result<FarmRunOutcome> {
  if (!Number.isSafeInteger(run.coins) || run.coins < 0) {
    return fail("rejected", "A farm run's coins are a non-negative whole number.");
  }
  const crops = Object.entries(run.harvested);
  for (const [crop, count] of crops) {
    if (!CROP_ID_PATTERN.test(crop) || !Number.isSafeInteger(count) || count < 0) {
      return fail("rejected", `"${crop.slice(0, 40)}" is not a crop with a harvest count.`);
    }
  }
  const rolled = rollover(save, now, offsetMinutes).save;
  const known = new Set([...Object.keys(rolled.coins.harvested), ...Object.keys(rolled.coins.firstHarvest)]);
  if (crops.filter(([crop, count]) => count > 0 && !known.has(crop)).length + known.size > MAX_CROP_IDS) {
    return fail("rejected", "The save holds too many crops.");
  }
  const runNumber = rolled.daily.farmRuns + 1;
  const percent = payPercent(runNumber);
  const coinsPaid = Math.floor((run.coins * percent) / 100);
  const harvested = { ...rolled.coins.harvested };
  const firstHarvest = { ...rolled.coins.firstHarvest };
  const newCrops: string[] = [];
  for (const [crop, count] of crops) {
    if (count === 0) {
      continue;
    }
    harvested[crop] = (harvested[crop] ?? 0) + count;
    if (!Object.prototype.hasOwnProperty.call(firstHarvest, crop)) {
      firstHarvest[crop] = now;
      newCrops.push(crop);
    }
  }
  const golden = run.golden === true;
  const bonus = newCrops.length * FIRST_HARVEST_BONUS + (golden ? GOLDEN_COINS : 0);
  const gained = coinsPaid + bonus;
  const next: Save = {
    ...rolled,
    updatedAt: now,
    daily: { ...rolled.daily, farmRuns: runNumber },
    coins: { ...rolled.coins, count: rolled.coins.count + gained, lifetime: rolled.coins.lifetime + gained, firstHarvest, harvested },
  };
  return ok({ save: next, runNumber, percent, coinsPaid, bonus, golden, newCrops });
}
