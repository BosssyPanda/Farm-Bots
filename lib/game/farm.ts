/*
 * The player's own farm in the save (universe brief v2 sections 5.1, 7.1 and 8.1, item U5). Two pure functions, no I/O:
 *
 *   farmSubmission(save, program)            the /api/run body for one farm run: the Farm Program, the saved field and what the
 *                                            player has unlocked;
 *   applyFarmRunResponse(save, response, ..) writes a finished run into the save.
 *
 * What a run writes (only when it ended ok, a spent 600 ticks included): the field afterwards and the farm clock
 * (save.farm), the coins and the first-harvest bonuses, the day's farm-run count and the lifetime harvests per crop
 * (applyFarmRun, coins.ts, with the crops' values from lib/game/farmPay.ts), and the crop sign's ALL TIME. `startTick` is the farm
 * clock the run started on: when the save moved on since then (a second tab), the run is refused and pays nothing. A crash, a time limit or any other ending
 * leaves the field, the clock and the coins as they were, as the engine promises. The Farm Program is saved after every
 * run, whatever its ending, so the player never loses what they typed.
 */

import { FARM_MAX_HEIGHT, FARM_MAX_WIDTH } from "@/content/economy/params";
import { FARM_ID, type FarmPart, type RunResponseV2, type RunSubmissionV2 } from "@/lib/runner/contract";
import { type FarmGroup, type Result, type Save, type SavedCode, ok } from "@/lib/save/types";
import { type FarmRunOutcome, applyFarmRun } from "./coins";
import { addCropsSeen } from "./cropsSeen";
import { farmPay } from "./farmPay";
import { goldenHarvest } from "./goldenCrop";

/** The farm run request of the player's saved farm and program (mode farm, wrapper and files as the editor holds them). */
export function farmSubmission(save: Save, program: SavedCode): RunSubmissionV2 {
  const { tick, width, height, tiles } = save.farm;
  return {
    v: 2,
    mode: "farm",
    objectiveId: FARM_ID,
    wrapper: program.wrapper,
    files: program.files,
    save: { farm: { tick, width, height, tiles }, unlocks: save.unlocks.ids },
  };
}

export interface FarmRunWrite {
  readonly save: Save;
  /** The coins and first harvests of the run; null when the run did not end ok (nothing was paid). */
  readonly outcome: FarmRunOutcome | null;
  /** The run ended ok, but the saved field is no longer the one it started on (another tab ran it on): nothing is paid and the field stays. */
  readonly refused?: true;
}

/** Whether the farm part describes the same field the run started on, within the farm's 12 x 8. */
function sameField(farm: FarmPart, saved: FarmGroup, startTick: number | undefined): boolean {
  // The farm clock only runs forward and every run moves it, so another clock than at the start means the crops were run on already.
  if (startTick !== undefined && saved.tick !== startTick) return false;
  const { width, height, tiles, tick } = farm.field;
  return width === saved.width && height === saved.height && width <= FARM_MAX_WIDTH && height <= FARM_MAX_HEIGHT && tiles.length === width * height && tick >= saved.tick;
}

export function applyFarmRunResponse(
  save: Save,
  response: RunResponseV2,
  program: SavedCode,
  now: number,
  offsetMinutes: number,
  startTick?: number,
): Result<FarmRunWrite> {
  const withProgram: Save = { ...save, updatedAt: now, farm: { ...save.farm, program } };
  const farm = response.run?.farm;
  if (response.status !== "ok" || farm === undefined) {
    return ok({ save: withProgram, outcome: null });
  }
  if (!sameField(farm, save.farm, startTick)) {
    return ok({ save: withProgram, outcome: null, refused: true });
  }
  const paid = applyFarmRun({ ...withProgram, farm: { ...withProgram.farm, tick: farm.field.tick, tiles: farm.field.tiles } }, { ...farmPay(farm), golden: goldenHarvest(save, farm, now, offsetMinutes) !== null }, now, offsetMinutes);
  if (!paid.ok) {
    return paid;
  }
  return ok({ save: addCropsSeen(paid.value.save, farm.harvests.length), outcome: paid.value });
}
