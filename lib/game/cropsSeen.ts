/*
 * The crop sign's ALL TIME number: every crop harvested in a run the player saw on the field. A harvest frame that
 * took a crop holds the tile in `d` (the same rule as the results sheet's crops row, lib/ui/kit/results.ts). Counting
 * is not paying: coins.harvested and the coins stay with the farm runs (lib/game/coins.ts).
 */
import type { RunPart } from "@/lib/runner/contract";
import type { Save } from "@/lib/save/types";

/** Harvest frames of a run that took a crop (the frames the engine kept: a cut-short replay shows only these). */
export function harvestFrames(run: RunPart | null): number {
  return run === null ? 0 : run.frames.filter((frame) => frame.a === "harvest" && Object.keys(frame.d).length > 0).length;
}

/** The save with `crops` more crops seen; the same object when there are none. */
export function addCropsSeen(save: Save, crops: number): Save {
  return crops <= 0 ? save : { ...save, coins: { ...save.coins, cropsSeen: save.coins.cropsSeen + crops } };
}
