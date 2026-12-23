/*
 * Coins of a farm run (universe brief v2 sections 4.2, 4.3 and 5.1). The engine does not count coins: a farm run's reply
 * carries one event per harvested crop (with the bonus rule that applied) and one per pack the Packing Press made, and
 * this pure function turns them into raw coins and the per-crop harvest counts that applyFarmRun (coins.ts) takes. The
 * day's pay schedule and the first-harvest bonus are applyFarmRun's job.
 */

import {
  BOARD_COINS,
  CHECKERBOARD_MULTIPLIER,
  CLOVER_COINS,
  CROP_VALUE,
  GROUP_MULTIPLIER,
  PACK_COINS,
  ROW_BONUS,
  SILO_COINS,
  STACKER_COINS,
  STRIP_BONUS,
} from "@/content/economy/params";
import type { FarmPart } from "@/lib/runner/contract";
import type { FarmRunResult } from "./coins";

/** The raw coins of a run: crop values, the bonus rules and the press. A crop without a value (not built yet) pays 0. */
export function farmPay(farm: Pick<FarmPart, "harvests" | "packs" | "deals">): FarmRunResult {
  const harvested: Record<string, number> = {};
  let coins = 0;
  for (const event of farm.harvests) {
    harvested[event.crop] = (harvested[event.crop] ?? 0) + 1;
    const value = CROP_VALUE[event.crop] ?? 0;
    switch (event.bonus) {
      case "unpaid":
        continue;
      case "group":
        coins += value * GROUP_MULTIPLIER + event.plus * CLOVER_COINS;
        continue;
      case "checkerboard":
        coins += value * CHECKERBOARD_MULTIPLIER;
        break;
      case "row":
        coins += value + ROW_BONUS;
        break;
      case "strip":
        coins += value + STRIP_BONUS;
        break;
      default:
        coins += value;
    }
    coins += event.plus * CLOVER_COINS;
  }
  for (const pack of farm.packs) {
    coins += pack.packs * PACK_COINS;
  }
  for (const deal of farm.deals) {
    coins += deal.what === "silo" ? deal.count * SILO_COINS : deal.what === "stacker" ? deal.count * STACKER_COINS : Math.max(0, BOARD_COINS - deal.count);
  }
  return { harvested, coins };
}
