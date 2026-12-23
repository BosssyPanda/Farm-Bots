import { describe, expect, it } from "vitest";
import catalog from "@/lib/content/catalog.generated.json";
import { getObjective } from "@/lib/ui/content";
import { challengeIn, kitChallengeOf, namedChallenge, openingChallenge } from "@/lib/ui/kit/challenge";
import { SIGN_TEXT_MAX_CHARS, objectiveSignText } from "@/lib/ui/kit/objectiveText";
import { challengeParamOf } from "@/lib/ui/kit/challengeParam";
import { kitChallenges } from "@/lib/ui/kitChallenges";

const HOME = kitChallenges("home-farm");
/** Home Farm's challenges 20-25, which the fixture catalog does not hold. */
const LATE = ["safe-reading", "bug-hunt", "field-setup", "hay-pyramid", "follow-the-chart", "test-the-packer"];

describe("kitChallenges: an island's challenges in island order, from the generated catalog", () => {
  it("hands over all 25 of Home Farm's, in island.json's order, each with what the kit needs", () => {
    const order = catalog.islands.find((island) => island.id === "home-farm")?.objectives;
    expect(HOME).toHaveLength(25);
    expect(HOME.map((challenge) => challenge.id)).toEqual(order);
    expect(HOME.slice(19).map((challenge) => challenge.id)).toEqual(LATE);
    for (const challenge of HOME) {
      expect(Object.keys(challenge).sort()).toEqual(["goal", "hints", "ib", "id", "island", "startField", "starter", "title", "visibleCall", "wrapper"]);
      expect(challenge.island).toBe("home-farm");
      expect(challenge.hints).toHaveLength(3);
      expect(challenge.starter.some((file) => !file.readOnly)).toBe(true);
      expect(typeof challenge.goal).toBe("string");
    }
  });

  it("sends no briefing: the sign's text comes as the goal, the briefing's first sentence when content has no goal", () => {
    const harvest = getObjective("harvest-til-done");
    const withGoal = kitChallengeOf({ ...harvest, goal: "Harvest the whole run", visibleCall: null });
    expect(withGoal.goal).toBe("Harvest the whole run");
    expect(withGoal).not.toHaveProperty("briefing");
    const fallback = kitChallengeOf({ ...harvest, goal: null, visibleCall: null });
    expect(fallback.goal).toBe(objectiveSignText({ briefing: harvest.briefing, goal: null }));
    expect(fallback.goal.length).toBeGreaterThan(0);
    expect(fallback.goal.length).toBeLessThanOrEqual(SIGN_TEXT_MAX_CHARS);
  });

  it("throws for an island the catalog does not hold", () => {
    expect(() => kitChallenges("not-an-island" as never)).toThrow(RangeError);
  });
});

describe("the challenge that opens", () => {
  it("is the one ?challenge= names when it is the island's, whatever the save says", () => {
    const named = namedChallenge(HOME, "hay-pyramid");
    expect(named).toBe("hay-pyramid");
    expect(openingChallenge(HOME, named, new Set(["first-sprout"]))).toBe("hay-pyramid");
  });

  it("is otherwise the first one not yet passed, once the save is read, else the first", () => {
    expect(openingChallenge(HOME, null, null)).toBe("first-sprout");
    expect(openingChallenge(HOME, null, new Set())).toBe("first-sprout");
    expect(openingChallenge(HOME, null, new Set(["first-sprout", "split-the-harvest"]))).toBe("store-the-reading");
    expect(openingChallenge(HOME, null, new Set(HOME.map((challenge) => challenge.id)))).toBe("first-sprout");
  });

  it("falls back the same way for an unknown, missing or repeated ?challenge=", () => {
    expect(namedChallenge(HOME, "not-a-challenge")).toBeNull();
    expect(namedChallenge(HOME, "sum-the-row-2")).toBeNull();
    expect(namedChallenge(HOME, null)).toBeNull();
    expect(namedChallenge(HOME, ["first-sprout", "bug-hunt"])).toBeNull();
    expect(challengeParamOf({ challenge: "bug-hunt" })).toBe("bug-hunt");
    expect(challengeParamOf({ challenge: ["bug-hunt", "hay-pyramid"] })).toBeNull();
    expect(challengeParamOf(undefined)).toBeNull();
  });

  it("opens each of challenges 20-25 by name", () => {
    for (const id of LATE) expect(challengeIn(HOME, openingChallenge(HOME, namedChallenge(HOME, id), null)).id).toBe(id);
  });
});
