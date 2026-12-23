/*
 * Unlock grants (universe brief v2 sections 4 and 7.1): a gate challenge's first pass grants the objective's
 * catalog `unlocks` as `feature:<id>` ids. Items U6 (and U5 for crops, machines and fields) fill the lists.
 */

import { FARM_FIELD_SIZES } from "@/content/economy/params";
import { MAX_UNLOCK_IDS, type Save } from "@/lib/save/types";
import { growFarm } from "./farmField";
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

const FIELD_UNLOCK = /^field:(\d+)x(\d+)$/;

/**
 * Opens what a challenge's first pass opens on the player's own farm: its crops and machines join `unlocks.ids`, a field size
 * raises `unlocks.fieldLevel` (never lowers it) and the saved field grows to it with its crops in place. A first pass pays this whether it was a gate or an extra challenge, and
 * whether the answer was shown. Returns the same save when nothing is new, and the ids newly opened.
 */
export function grantFarmUnlocks(save: Save, registry: ConceptRegistry, objectiveId: string): GrantResult {
  const ids = registry.farmUnlocksOf.get(objectiveId) ?? [];
  const granted = grantUnlocks(save, ids.filter((id) => !FIELD_UNLOCK.test(id)));
  let level = save.unlocks.fieldLevel;
  const opened: string[] = [];
  for (const id of ids) {
    const match = FIELD_UNLOCK.exec(id);
    const at = match === null ? -1 : FARM_FIELD_SIZES.findIndex((size) => size.width === Number(match[1]) && size.height === Number(match[2]));
    if (at > level) {
      level = at;
      opened.push(id);
    }
  }
  if (opened.length === 0) {
    return granted;
  }
  return { save: growFarm({ ...granted.save, unlocks: { ...granted.save.unlocks, fieldLevel: level } }), granted: [...granted.granted, ...opened] };
}
