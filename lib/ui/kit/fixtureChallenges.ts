/**
 * The FIXTURE kit's challenges, for /dev/island/[id] only: the FIXTURE transport answers only the objectives
 * its fixture catalog holds (19 of Home Farm's 25), so the dev page hands the screen those, in their order, with
 * content's goal lines (objectiveGoal.ts) as before. The live route never reads this (lib/ui/kitChallenges.ts).
 * The fixture catalog predates the visible call (backend ed6c7bf), so these challenges carry none and the dev page
 * shows no results board. Server components only.
 */
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { objectivesFor } from "@/lib/ui/content";
import { kitChallengeOf, type KitChallenge } from "@/lib/ui/kit/challenge";
import { objectiveGoal } from "@/lib/ui/objectiveGoal";

export function fixtureChallenges(islandId: IslandId): readonly KitChallenge[] {
  return objectivesFor(islandId).map((objective) => kitChallengeOf({ ...objective, goal: objectiveGoal(objective.id), visibleCall: null }));
}
