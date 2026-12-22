import { describe, expect, it } from "vitest";
import walk331 from "@/content/islands/home-farm/concepts/B2.3.1/concept.json";
import type { KitChallenge } from "@/lib/ui/kit/challenge";
import { challengeAfterLesson, firstUnsettled, lessonBefore, lessonDone, nextUnpassed, openingLesson } from "@/lib/ui/kit/lessonChoice";
import { kitChallenges } from "@/lib/ui/kitChallenges";
import { islandLessons } from "@/lib/ui/islandLessons";

const CHALLENGES = kitChallenges("home-farm");
const LESSONS = await islandLessons("home-farm");
const idOf = (id: string): KitChallenge => CHALLENGES.find((c) => c.id === id) as KitChallenge;
const doneAll = (concept: string): Record<string, { done: boolean; skipped: string | null }> =>
  Object.fromEntries((LESSONS[concept]?.steps ?? []).map((s) => [s.id, { done: true, skipped: null }]));

describe("home farm lessons", () => {
  it("every concept the step file holds has a lesson, in the island's challenge order of first appearance", () => {
    const order = [...new Set(CHALLENGES.map((c) => c.ib.primary))].filter((code) => LESSONS[code] !== undefined);
    expect(order.slice(0, 4)).toEqual(["B2.3.1", "B2.1.1", "B2.3.2", "B2.3.3"]);
    expect(Object.keys(LESSONS).length).toBe(12);
    for (const lesson of Object.values(LESSONS)) {
      expect(lesson.steps.length).toBeGreaterThan(0);
      expect(lesson.pegs.map((p) => p.id)).toEqual(lesson.steps.map((s) => s.id));
      expect(lesson.steps.some((s) => s.server !== null)).toBe(true);
    }
  });
  it("B2.3.1's walk is unchanged: the step file's order matches its concept.json", () => {
    expect(LESSONS["B2.3.1"]!.pegs.map((p) => p.id)).toEqual(walk331.steps.map((s) => `B2.3.1/${s}`));
  });
  it("every challenge's concept has a lesson", () => {
    for (const challenge of CHALLENGES) expect(LESSONS[challenge.ib.primary], challenge.id).toBeDefined();
  });
});

describe("which lesson shows", () => {
  it("a new player opens on the first challenge's concept", () => {
    expect(openingLesson(CHALLENGES, LESSONS, new Set(), {})).toBe("B2.3.1");
  });
  it("a finished concept opens on its challenge, and the next concept's lesson follows the passed one", () => {
    expect(openingLesson(CHALLENGES, LESSONS, new Set(), doneAll("B2.3.1"))).toBeNull();
    expect(openingLesson(CHALLENGES, LESSONS, new Set(["first-sprout"]), doneAll("B2.3.1"))).toBe("B2.1.1");
    expect(lessonBefore(idOf("store-the-reading"), LESSONS, {})).toBe("B2.1.1");
    expect(lessonBefore(idOf("split-the-harvest"), LESSONS, doneAll("B2.1.1"))).toBeNull();
  });
  it("a skipped step counts as done; one undone step keeps the lesson", () => {
    const lesson = LESSONS["B2.1.1"]!;
    const records = Object.fromEntries(lesson.steps.map((s, i) => [s.id, i === 0 ? { done: false, skipped: "later" } : { done: true, skipped: null }]));
    expect(lessonDone(lesson, records)).toBe(true);
    expect(lessonDone(lesson, { ...records, [lesson.steps[1]!.id]: { done: false, skipped: null } })).toBe(false);
  });
  it("a lesson is finished only when its Tweak, Fix and Write steps are done or skipped too", () => {
    const lesson = LESSONS["B2.1.1"]!;
    const server = lesson.steps.find((s) => s.server !== null)!;
    const records = { ...doneAll("B2.1.1"), [server.id]: { done: false, skipped: null } };
    expect(lessonDone(lesson, records)).toBe(false);
    expect(lessonDone(lesson, { ...records, [server.id]: { done: false, skipped: "later" } })).toBe(true);
  });
  it("with every challenge passed there is no lesson", () => {
    expect(nextUnpassed(CHALLENGES, new Set(CHALLENGES.map((c) => c.id)))).toBeNull();
    expect(openingLesson(CHALLENGES, LESSONS, new Set(CHALLENGES.map((c) => c.id)), {})).toBeNull();
  });
});

describe("which challenge a lesson's last plank opens", () => {
  it("the one it came from, else the one ?challenge= names, else the first not passed, else the first", () => {
    expect(challengeAfterLesson(CHALLENGES, "store-the-reading", null, new Set()).id).toBe("store-the-reading");
    expect(challengeAfterLesson(CHALLENGES, null, "store-the-reading", new Set()).id).toBe("store-the-reading");
    expect(challengeAfterLesson(CHALLENGES, "split-the-harvest", "store-the-reading", new Set()).id).toBe("split-the-harvest");
    expect(challengeAfterLesson(CHALLENGES, null, null, new Set()).id).toBe("first-sprout");
    expect(challengeAfterLesson(CHALLENGES, null, null, new Set(["first-sprout"])).id).toBe(CHALLENGES[1]?.id);
    expect(challengeAfterLesson(CHALLENGES, null, "no-such", new Set(CHALLENGES.map((c) => c.id))).id).toBe("first-sprout");
  });
});

describe("a lesson with the 2nd example (watch-2)", () => {
  const lesson = LESSONS["B2.3.3"]!;
  const ids = lesson.steps.map((s) => s.id);
  const done = { done: true, skipped: null };
  const upTo = (last: string) => Object.fromEntries(ids.slice(0, ids.indexOf(last) + 1).filter((id) => id !== "B2.3.3/watch-2").map((id) => [id, done]));
  it("has 7 pegs, the 2nd example right before Fill, and it is a Watch", () => {
    expect(lesson.pegs).toHaveLength(7);
    expect(ids.indexOf("B2.3.3/watch-2")).toBe(ids.indexOf("B2.3.3/fill") - 1);
    expect(lesson.steps.find((s) => s.id === "B2.3.3/watch-2")?.kind).toBe("watch");
  });
  it("a lesson finished before watch-2 existed stays finished", () => {
    const records = doneAll("B2.3.3");
    delete records["B2.3.3/watch-2"];
    expect(lessonDone(lesson, records)).toBe(true);
    expect(lessonBefore(idOf("the-long-rows"), LESSONS, records)).toBeNull();
  });
  it("an open lesson shows watch-2 next, where it stands; one already past Fill does not go back", () => {
    expect(ids[firstUnsettled(lesson.steps, upTo("B2.3.3/tweak"))]).toBe("B2.3.3/watch-2");
    expect(ids[firstUnsettled(lesson.steps, upTo("B2.3.3/fill"))]).toBe("B2.3.3/fix");
    expect(lessonDone(lesson, upTo("B2.3.3/fix"))).toBe(false);
    expect(lessonDone(lesson, { ...upTo("B2.3.3/tweak") })).toBe(false);
  });
});
