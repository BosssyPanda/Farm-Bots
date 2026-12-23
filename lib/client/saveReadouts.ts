/*
 * What play's screens read from the save store's snapshot (founder ruling 2026-12-13, "More challenges in a row"):
 * plain functions over `SaveSnapshot.save`, so a screen wraps them in its own hooks. They read and never write: the
 * RunController commits every run (lib/client/runController.ts), and what a pass paid arrives on its done state as
 * `reward` (lib/runner/contract.ts RunDone).
 */

import { levelProgress } from "@/lib/game/level";
import type { Save, SavedCode } from "@/lib/save/types";

/** The top bar: the level, the XP into it and the XP it needs to finish (0 at the top level), and the coins. */
export interface TopBar {
  readonly level: number;
  readonly into: number;
  readonly needed: number;
  readonly coins: number;
  /** Every crop harvested in a run the player saw (the crop sign at rest). */
  readonly crops: number;
}

/** The top bar's numbers, or null before a save is loaded. The level comes from the XP total (lib/game/level.ts). */
export function topBar(save: Save | null): TopBar | null {
  if (save === null) {
    return null;
  }
  const { level, into, needed } = levelProgress(save.xp.total);
  return { level, into, needed, coins: save.coins.count, crops: save.coins.cropsSeen };
}

/** A challenge's latest saved submission (its wrapper and files), or null when there is none or no save is loaded. */
export function savedSubmission(save: Save | null, objectiveId: string): SavedCode | null {
  if (save === null || !Object.prototype.hasOwnProperty.call(save.code, objectiveId)) {
    return null;
  }
  return save.code[objectiveId];
}
