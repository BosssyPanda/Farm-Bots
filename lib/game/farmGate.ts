/**
 * When the player's own farm is open (owner, 23 Dec 2026, "After First Sprout"): from the first pass of First Sprout, the first
 * challenge, because by then the player can walk and plant. Pure.
 */
import type { Save } from "@/lib/save/types";

export const FARM_GATE_OBJECTIVE = "first-sprout";

export function farmIsOpen(save: Save): boolean {
  return save.progress.objectives[FARM_GATE_OBJECTIVE]?.status === "passed";
}
