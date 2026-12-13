/*
 * Unlock grants (universe brief v2 sections 4 and 7.1): a gate challenge's first pass grants the objective's
 * catalog `unlocks` as `feature:<id>` ids. Items U6 (and U5 for crops, machines and fields) fill the lists.
 */

import { MAX_UNLOCK_IDS, type Save } from "@/lib/save/types";
import type { ConceptRegistry } from "./registry";

export function featureUnlockId(featureId: string): string {
  return `feature:${featureId}`;
}

/** The unlock ids an objective's catalog entry grants. */
export function unlockIdsOf(registry: ConceptRegistry, objectiveId: string): ReadonlyArray<string> {
  return (registry.unlocksOf.get(objectiveId) ?? []).map(featureUnlockId);
}

export interface GrantResult {
  readonly save: Save;
  /** The ids newly added. */
  readonly granted: ReadonlyArray<string>;
}

/** Adds unlock ids the save lacks (up to the cap). Returns the same save when nothing is new. */
export function grantUnlocks(save: Save, ids: ReadonlyArray<string>): GrantResult {
  const have = new Set(save.unlocks.ids);
  const granted = [...new Set(ids)].filter((id) => !have.has(id)).slice(0, Math.max(0, MAX_UNLOCK_IDS - save.unlocks.ids.length));
  if (granted.length === 0) {
    return { save, granted: [] };
  }
  return { save: { ...save, unlocks: { ...save.unlocks, ids: [...save.unlocks.ids, ...granted] } }, granted };
}
