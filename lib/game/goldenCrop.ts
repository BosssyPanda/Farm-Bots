/*
 * The golden crop (owner, 23 Dec 2026): now and then 1 crop of a farm run is golden, with a big flash and 10 extra coins. Pure.
 *
 * Which run and which crop is worked out from the save's id, the farm clock at the start of the run and the run's number of the day,
 * never from a random number: the show and the pay ask the same question at different moments and must get the same answer, and
 * running again with another program does not change a run that was already played. Only a run that pays in full can have one.
 */

import { GOLDEN_EVERY, GOLDEN_MIN_HARVESTS } from "@/content/economy/params";
import type { FarmPart } from "@/lib/runner/contract";
import type { Save } from "@/lib/save/types";
import { payPercent } from "./coins";
import { rollover } from "./day";

/** FNV-1a, 32 bit, over the text's code units, with a last mix so that neighbours differ. */
function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  value ^= value >>> 15;
  value = Math.imul(value, 0x2c1b3c6d);
  value ^= value >>> 12;
  return value >>> 0;
}

/** The index of the golden crop in `farm.harvests`, or null: the save as it was before the run was written. */
export function goldenHarvest(save: Save, farm: Pick<FarmPart, "harvests">, now: number, offsetMinutes: number): number | null {
  if (farm.harvests.length < GOLDEN_MIN_HARVESTS) return null;
  const run = rollover(save, now, offsetMinutes).save.daily.farmRuns + 1;
  if (payPercent(run) !== 100) return null;
  const paid = farm.harvests.flatMap((event, index) => (event.bonus === "unpaid" ? [] : [index]));
  if (paid.length < GOLDEN_MIN_HARVESTS) return null;
  const draw = hash(`${save.saveId}:${save.farm.tick}:${run}`);
  if (draw % GOLDEN_EVERY !== 0) return null;
  // The middle of the run: the player is looking, and a few crops have already been picked.
  const from = Math.floor(paid.length / 4);
  return paid[from + (Math.floor(draw / GOLDEN_EVERY) % (paid.length - from))] ?? null;
}
