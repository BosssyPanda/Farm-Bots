// @vitest-environment node
import { describe, expect, it } from "vitest";
import { islandConceptCodes } from "@/lib/ui/concepts";
import { createFixtureKit } from "@/lib/ui/run/kit";
import { SEEN_KEY, newBlooms, readSeen, seenFrom, skillState, topicTitle, writeSeen, type SkillIslandFacts } from "@/lib/ui/skillTree";
import { freshSave, withConcept, withObjective } from "./lib/runFixtures";

const { registry } = createFixtureKit({ delayMs: 0 });
const ISLANDS: readonly SkillIslandFacts[] = [{ id: "home-farm", name: "Home Farm" }];
const PASSED = { status: "passed" } as const;

describe("the skill tree's facts (lib/ui/skillTree.ts)", () => {
  it("has 9 branches with 12, 5, 10, 8, 19, 12, 13, 16 and 17 topics in game order: 112 in all", () => {
    const state = skillState(freshSave(), registry, ISLANDS);
    expect(state.branches.map((branch) => branch.topics.length)).toEqual([12, 5, 10, 8, 19, 12, 13, 16, 17]);
    expect(state.total).toBe(112);
    expect(state.branches.map((branch) => branch.index)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("keeps each branch in lesson order and gives every topic a title from its first New code card", () => {
    const state = skillState(freshSave(), registry, ISLANDS);
    // The order the game teaches in: the first lesson on Home Farm is B2.3.1, not the first syllabus number.
    const home = state.branches[0]?.topics.map((topic) => topic.code) ?? [];
    expect(home.slice(0, 5)).toEqual(["B2.3.1", "B2.1.1", "B2.3.2", "B2.3.3", "B2.3.4"]);
    for (const branch of state.branches) expect(branch.topics.map((topic) => topic.code).sort()).toEqual([...islandConceptCodes(branch.id)].sort());
    for (const branch of state.branches) for (const topic of branch.topics) expect(topic.title.length).toBeGreaterThan(2);
    expect(topicTitle("home-farm", "B1.1.1")).toBe("Tests at the edge");
  });

  it("calls a topic passed, mastered, next or not yet from the save", () => {
    let save = withObjective(freshSave(), "first-sprout", PASSED);
    save = withObjective(save, "harvest-til-done", PASSED);
    save = withConcept(save, "B2.3.3", { credits: 3, mastered: true });
    const home = skillState(save, registry, ISLANDS).branches[0];
    const by = Object.fromEntries((home?.topics ?? []).map((topic) => [topic.code, topic.state]));
    expect(by["B2.3.3"]).toBe("mastered");
    const states = home?.topics.map((topic) => topic.state) ?? [];
    expect(states.filter((state) => state === "next")).toHaveLength(1);
    expect(states.indexOf("next")).toBe(states.findIndex((state) => state === "todo" || state === "next"));
    expect(home?.passed).toBe(states.filter((state) => state === "passed" || state === "mastered").length);
    expect(home?.gold).toBe(1);
  });

  it("stands a closed island bare, with the island chain's words and the count the player has", () => {
    const state = skillState(freshSave(), registry, ISLANDS);
    const market = state.branches[1];
    expect(market?.open).toBe(false);
    expect(market?.topics.every((topic) => topic.state === "todo")).toBe(true);
    expect(market?.closedText).toMatch(/^Opens after \d+ of \d+ lesson challenges on Home Farm\. You have \d+\.$/);
    expect(state.branches[0]?.closedText).toBeNull();
  });

  it("the glowing bud of a new player is the lesson that Play opens", () => {
    const home = skillState(freshSave(), registry, ISLANDS).branches[0];
    expect(home?.topics.find((topic) => topic.state === "next")?.code).toBe("B2.3.1");
  });

  it("claims no progress and no next bud before the save is read", () => {
    const state = skillState(null, null, ISLANDS);
    expect(state.passed).toBe(0);
    expect(state.branches.flatMap((branch) => branch.topics).every((topic) => topic.state === "todo")).toBe(true);
  });
});

describe("what the map has shown (new blossoms open once)", () => {
  const withPassed = (...ids: string[]) => ids.reduce((save, id) => withObjective(save, id, PASSED), freshSave());
  const homeState = (save: ReturnType<typeof freshSave>) => skillState(save, registry, ISLANDS);

  it("lists a topic passed since the last visit once, as a bud opening to a blossom", () => {
    const before = homeState(withPassed("first-sprout"));
    const seen = seenFrom(before);
    const after = homeState(withPassed("first-sprout", "harvest-til-done"));
    const fresh = newBlooms(seen, after);
    expect(fresh.length).toBeGreaterThan(0);
    expect(fresh.every((bloom) => bloom.from === "bud" && bloom.to === "blossom")).toBe(true);
    const again = newBlooms(seenFrom(after), after);
    expect(again).toEqual([]);
  });

  it("opens a topic that turned gold as a blossom and then an apple, in order", () => {
    const save = withConcept(withPassed("harvest-til-done"), "B2.3.3", { credits: 3, mastered: true });
    const state = homeState(save);
    const blooms = newBlooms({}, state).filter((bloom) => bloom.code === "B2.3.3");
    expect(blooms.map((bloom) => bloom.to)).toEqual(["blossom", "apple"]);
    const seenPassed = { "B2.3.3": "p" } as const;
    expect(newBlooms(seenPassed, state).filter((bloom) => bloom.code === "B2.3.3").map((bloom) => bloom.to)).toEqual(["apple"]);
  });

  it("remembers in storage and never fails when storage refuses", () => {
    const memory = new Map<string, string>();
    const storage = { getItem: (key: string) => memory.get(key) ?? null, setItem: (key: string, value: string) => void memory.set(key, value) };
    expect(readSeen(storage)).toBeNull();
    writeSeen(storage, { "B1.1.1": "p", "B1.1.2": "m" });
    expect(readSeen(storage)).toEqual({ "B1.1.1": "p", "B1.1.2": "m" });
    memory.set(SEEN_KEY, "not json");
    expect(readSeen(storage)).toBeNull();
    expect(() => writeSeen({ setItem: () => { throw new Error("full"); } }, {})).not.toThrow();
  });
});
