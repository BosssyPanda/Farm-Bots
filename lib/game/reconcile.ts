/*
 * Reconcile (universe brief v2, item U1): brings a loaded save in line with what its progress implies. It
 * opens the first island and every island whose gate is met, pays the challenge and mastery XP owed for passes
 * already made (a migrated schema 2 save has passes and no XP), grants the unlocks owed by passed gate
 * challenges, and marks the steps of passed gates as skipped by test-out. Owed XP goes into `xp.total` and
 * `xp.paid` only, never into today's XP or the streak, so a migrated save cannot meet today's goal by itself.
 * Idempotent: running it twice equals running it once, and it returns the same object when nothing was owed
 * (so the store writes nothing). Safe to call at any time; the store calls it after every load and import.
 */

import { EXTRA_CHALLENGE_XP, GATE_CHALLENGE_XP, MASTERY_XP } from "@/content/economy/params";
import type { Save } from "@/lib/save/types";
import { growFarm } from "./farmField";
import { noteCleanPasses } from "./gold";
import { openIslands } from "./islands";
import { type ConceptRegistry, isGateChallenge } from "./registry";
import { markTestOut } from "./steps";
import { grantFarmUnlocks, grantUnlocks, unlockIdsOf } from "./unlocks";
import { addOwedXp } from "./xp";

/**
 * `alwaysOpen`: islands this copy of the game keeps open whatever the progress (every copy that is not the public
 * site, lib/ui/openIslands.ts): those the content has are added to the save's list, in game order, so progress on
 * them counts. Empty on the public site, where only the chain (lib/game/islands.ts) opens islands.
 */
export function reconcile(save: Save, registry: ConceptRegistry, now: number, alwaysOpen: ReadonlyArray<string> = []): Save {
  let next = save;
  for (const [objectiveId, progress] of Object.entries(save.progress.objectives)) {
    if (progress.status !== "passed" || !registry.conceptsOf.has(objectiveId)) {
      continue;
    }
    next = grantFarmUnlocks(next, registry, objectiveId).save;
    const gate = isGateChallenge(registry, objectiveId);
    next = addOwedXp(next, `challenge:${objectiveId}`, gate ? GATE_CHALLENGE_XP : EXTRA_CHALLENGE_XP);
    if (gate) {
      next = grantUnlocks(next, unlockIdsOf(registry, objectiveId)).save;
      const concept = registry.conceptsOf.get(objectiveId)?.[0];
      if (concept !== undefined) {
        next = markTestOut(next, registry, concept).save;
      }
    }
  }
  next = growFarm(next); // a save whose larger field was opened before the field could grow
  for (const [concept, progress] of Object.entries(save.progress.concepts)) {
    if (progress.mastered) {
      next = addOwedXp(next, `mastery:${concept}`, MASTERY_XP);
    }
  }
  next = noteCleanPasses(next, registry);
  next = openIslands(next, registry, now).save;
  const missing = registry.islands.map((island) => island.id).filter((id) => alwaysOpen.includes(id) && !next.unlocks.islands.includes(id));
  if (missing.length > 0) next = { ...next, unlocks: { ...next.unlocks, islands: [...next.unlocks.islands, ...missing] } };
  return next === save ? save : { ...next, updatedAt: now };
}
