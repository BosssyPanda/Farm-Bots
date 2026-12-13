/**
 * An island's challenges for the kit, in island order (founder rulings 2026-12-13: all 25 of Home Farm's), from
 * backend's slim challenge file (lib/content/challenges.generated.json, written by content:gen), read once through
 * the checked reader in lib/ui/challenges.ts. This function is the only place that knows the source. For server
 * components only (KitIslandPage), as objectiveGoal.ts is: the file stays out of the browser bundle
 * (tests/ui/challenges.test.ts fails if a client module reaches it), and the page hands the screen plain data, with
 * no briefing: the sign's text is worked out here (kitChallengeOf). Anything the kit cannot use throws, never guessed.
 */
import challengesJson from "@/lib/content/challenges.generated.json";
import type { IslandId, PlayerFile } from "@/fixtures/engine/first-pass/types";
import { islandChallenges, parseChallengeCatalog, type Challenge, type ChallengeCatalog } from "@/lib/ui/challenges";
import { kitChallengeOf, type KitChallenge } from "@/lib/ui/kit/challenge";

/** Checked at load: a drifted file fails the first module that imports this one, with a ChallengeCatalogError. */
const CATALOG: ChallengeCatalog = parseChallengeCatalog(challengesJson);

/**
 * A challenge starts with a read-only file, which the kit's editor cannot lock yet. Only later islands have such
 * files (Harbor Warehouse and Clockwork Workshop today); the lock comes before those islands open in the kit.
 */
export class ReadOnlyStarterError extends Error {
  constructor(challengeId: string, fileName: string) {
    super(`challenge "${challengeId}" starts with the read-only file "${fileName}", which the kit's editor cannot lock yet`);
    this.name = "ReadOnlyStarterError";
  }
}

function starterOf(challenge: Challenge): readonly PlayerFile[] {
  return challenge.starter.map(({ name, content, readOnly }) => {
    if (readOnly) throw new ReadOnlyStarterError(challenge.id, name);
    return { name, content, readOnly };
  });
}

export function kitChallenges(islandId: IslandId): readonly KitChallenge[] {
  if (!CATALOG.islands.some((island) => island.id === islandId)) throw new RangeError(`island "${islandId}" is not in the generated challenge file`);
  return islandChallenges(CATALOG, islandId).map((challenge) => {
    const { id, title, goal, briefing, hints, ib, wrapper, visibleCall } = challenge;
    return kitChallengeOf({ id, island: islandId, title, goal, briefing, hints, starter: starterOf(challenge), ib, wrapper, visibleCall });
  });
}
