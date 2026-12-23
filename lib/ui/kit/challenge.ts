/**
 * The kit's challenges (founder rulings 2026-12-13, "More challenges in a row" and "Include all 25"): the page
 * hands the screen its island's challenges in island order (lib/ui/kitChallenges.ts reads them on the server),
 * and these rules pick the one that opens. Plain data and pure rules, safe on the server and in the browser.
 */
import type { CatalogObjective } from "@/fixtures/engine/first-pass/types";
import type { StartField } from "@/lib/sim/startField";
import type { ChallengeVisibleCall } from "@/lib/ui/challenges";
import { objectiveSignText } from "./objectiveText";

/**
 * One challenge as the kit holds it: what the clipboard, the sign, the help and the run need. No briefing: the
 * page computes the sign's text on the server and hands it over as `goal`.
 */
export type KitChallenge = Pick<CatalogObjective, "id" | "island" | "title" | "hints" | "starter" | "ib" | "wrapper"> & {
  /** The sign's text: content's goal, else the briefing's first sentence within 48 characters (objectiveSignText). */
  readonly goal: string;
  /**
   * What a method challenge's visible test calls, its method and parameter names (lib/ui/challenges.ts, backend
   * ed6c7bf): the results board's method line. Null on a challenge where Bossy acts, which has no board.
   */
  readonly visibleCall: ChallengeVisibleCall | null;
  /** The field the shown test starts on, with the crops that stand there: what the island shows before Run. Null on a method challenge. */
  readonly startField: StartField | null;
};

/** What a challenge is made from: a catalog objective's fields, briefing included, its visible call and its start field. */
export type KitChallengeSource = Pick<CatalogObjective, "id" | "island" | "title" | "goal" | "briefing" | "hints" | "starter" | "ib" | "wrapper"> & {
  readonly visibleCall: ChallengeVisibleCall | null;
  readonly startField?: StartField | null;
};

/** A catalog objective as the kit holds it, its briefing turned into the sign's text (server side). */
export function kitChallengeOf(source: KitChallengeSource): KitChallenge {
  const { id, island, title, goal, briefing, hints, starter, ib, wrapper, visibleCall, startField = null } = source;
  return { id, island, title, goal: objectiveSignText({ goal, briefing }), hints, starter, ib, wrapper, visibleCall, startField };
}

/** The query parameter that names the open challenge: /island/home-farm?challenge=store-the-reading. */
export const CHALLENGE_PARAM = "challenge";

/** The island's first challenge; an island the kit holds always has one. */
export function firstChallenge(challenges: readonly KitChallenge[]): KitChallenge {
  const first = challenges[0];
  if (first === undefined) throw new RangeError("the kit was handed an island with no challenges");
  return first;
}

/** The challenge with this id; throws for one the island does not have. */
export function challengeIn(challenges: readonly KitChallenge[], id: string): KitChallenge {
  const found = challenges.find((challenge) => challenge.id === id);
  if (found === undefined) throw new RangeError(`challenge "${id}" is not one of this island's`);
  return found;
}

/** The id `?challenge=` names when it is one of the island's challenges; null for none, an unknown id or a repeat. */
export function namedChallenge(challenges: readonly KitChallenge[], param: string | readonly string[] | null | undefined): string | null {
  if (typeof param !== "string") return null;
  return challenges.some((challenge) => challenge.id === param) ? param : null;
}

/**
 * Which challenge opens: the one `?challenge=` names (`named`, from namedChallenge); else the first not yet
 * passed in the save (`passed`: null while the save is unread); else the first.
 */
export function openingChallenge(challenges: readonly KitChallenge[], named: string | null, passed: ReadonlySet<string> | null): string {
  if (named !== null) return challengeIn(challenges, named).id;
  const first = firstChallenge(challenges);
  if (passed === null) return first.id;
  return (challenges.find((challenge) => !passed.has(challenge.id)) ?? first).id;
}
