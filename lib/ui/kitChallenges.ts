/**
 * An island's challenges for the kit, in island order (founder rulings 2026-12-13: all 25 of Home Farm's):
 * today from backend's generated catalog (lib/content/catalog.generated.json), its order island.json's
 * (`islands[].objectives`). This function is the only place that knows the source: backend's slim file
 * replaces the catalog here, and nowhere else. For server components only (KitIslandPage), as objectiveGoal.ts
 * is: the catalog stays out of the browser bundle, and the page hands the screen plain data, with no briefing:
 * the sign's text is worked out here (kitChallengeOf). Anything the kit cannot use throws, never guessed.
 */
import catalog from "@/lib/content/catalog.generated.json";
import type { IbTag, IslandId, PlayerFile } from "@/fixtures/engine/first-pass/types";
import { kitChallengeOf, type KitChallenge } from "@/lib/ui/kit/challenge";

interface SourceObjective {
  readonly id: string;
  readonly island: string;
  readonly title: string;
  readonly goal?: unknown;
  readonly briefing: string;
  readonly hints: readonly string[];
  readonly starter: readonly PlayerFile[];
  readonly ib: IbTag;
  readonly wrapper: string;
}

interface SourceIsland {
  readonly id: string;
  readonly objectives: readonly string[];
}

const OBJECTIVES: readonly SourceObjective[] = catalog.objectives;
const ISLANDS: readonly SourceIsland[] = catalog.islands;

function challengeOf(source: SourceObjective, islandId: IslandId): KitChallenge {
  const where = `challenge "${source.id}"`;
  if (source.island !== islandId) throw new RangeError(`${where} belongs to "${source.island}", not "${islandId}"`);
  const [look, approach, skeleton, ...extra] = source.hints;
  if (look === undefined || approach === undefined || skeleton === undefined || extra.length > 0) {
    throw new RangeError(`${where} has ${source.hints.length} hints; the kit takes exactly 3`);
  }
  if (source.wrapper !== "strategy-body" && source.wrapper !== "none") throw new RangeError(`${where} has an unknown wrapper "${source.wrapper}"`);
  const goal = source.goal ?? null;
  if (goal !== null && typeof goal !== "string") throw new TypeError(`${where} has a goal that is not text`);
  const { id, title, briefing, starter, ib, wrapper } = source;
  return kitChallengeOf({ id, island: islandId, title, goal, briefing, hints: [look, approach, skeleton], starter, ib, wrapper });
}

export function kitChallenges(islandId: IslandId): readonly KitChallenge[] {
  const island = ISLANDS.find((candidate) => candidate.id === islandId);
  if (island === undefined) throw new RangeError(`island "${islandId}" is not in the generated catalog`);
  return island.objectives.map((id) => {
    const source = OBJECTIVES.find((objective) => objective.id === id);
    if (source === undefined) throw new RangeError(`island "${islandId}" lists "${id}", which the generated catalog does not hold`);
    return challengeOf(source, islandId);
  });
}
