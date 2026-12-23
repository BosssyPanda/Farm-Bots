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
import { openIslands } from "./islands";
import { type ConceptRegistry, isGateChallenge } from "./registry";
import { markTestOut } from "./steps";
import { grantFarmUnlocks, grantUnlocks, unlockIdsOf } from "./unlocks";
import { addOwedXp } from "./xp";

export function reconcile(save: Save, registry: ConceptRegistry, now: number): Save {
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
  for (const [concept, progress] of Object.entries(save.progress.concepts)) {
    if (progress.mastered) {
      next = addOwedXp(next, `mastery:${concept}`, MASTERY_XP);
    }
  }
  next = openIslands(next, registry, now).save;
  return next === save ? save : { ...next, updatedAt: now };
}
