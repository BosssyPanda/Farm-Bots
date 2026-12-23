/*
 * Coins of a farm run (universe brief v2 sections 4.2, 4.3 and 5.1). The engine does not count coins: a farm run's reply
 * carries one event per harvested crop (with the bonus rule that applied) and one per pack the Packing Press made, and
 * this pure function turns them into raw coins and the per-crop harvest counts that applyFarmRun (coins.ts) takes. The
 * day's pay schedule and the first-harvest bonus are applyFarmRun's job.
 */

import { CHECKERBOARD_MULTIPLIER, CROP_VALUE, PACK_COINS, ROW_BONUS, STRIP_BONUS } from "@/content/economy/params";
import type { FarmPart } from "@/lib/runner/contract";
import type { FarmRunResult } from "./coins";

/** The raw coins of a run: crop values, the bonus rules and the press. A crop without a value (not built yet) pays 0. */
export function farmPay(farm: Pick<FarmPart, "harvests" | "packs">): FarmRunResult {
  const harvested: Record<string, number> = {};
  let coins = 0;
  for (const event of farm.harvests) {
    harvested[event.crop] = (harvested[event.crop] ?? 0) + 1;
    const value = CROP_VALUE[event.crop] ?? 0;
    switch (event.bonus) {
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
  }
  for (const pack of farm.packs) {
    coins += pack.packs * PACK_COINS;
  }
  return { harvested, coins };
}
