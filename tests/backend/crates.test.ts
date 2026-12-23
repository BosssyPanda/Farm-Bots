// @vitest-environment node
// The surprise crate: one every 10 lessons (a lesson counts when all its steps are done), 11 in the whole game, each
// with 1 free small decoration from a fixed order, once each. Never bought with coins.
import { describe, expect, it } from "vitest";
import { CRATE_ORDER, CRATE_COUNT, cratesState, lessonsDone, openCrate } from "@/lib/game/crates";
import { buildRegistry } from "@/lib/game/registry";
import { createEmptySave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";
import { NOW } from "./fixtures/gameFixtures";

/** 25 one-step lessons L01 to L25 on 1 island, so lessons are easy to finish one at a time. */
const concepts = Array.from({ length: 25 }, (_, i) => `L${String(i + 1).padStart(2, "0")}`);
const registry = buildRegistry(
  {
    islands: [{ id: "a", order: 1, objectives: concepts.map((c) => `o-${c}`) }],
    objectives: concepts.map((c) => ({ id: `o-${c}`, island: "a", ib: { primary: c, secondary: [] } })),
  },
  Object.fromEntries(concepts.map((c) => [c, [`${c}/watch`, `${c}/write`]])),
);

function withLessons(save: Save, n: number, skipped = 0): Save {
  const records: Record<string, Save["steps"]["records"][string]> = {};
  concepts.slice(0, n).forEach((c, index) => {
    for (const step of registry.stepsOf(c)) {
      records[step] = { done: true, xp: 5, firstTry: true, skipped: index < skipped ? "test-out" : null } as unknown as Save["steps"]["records"][string];
    }
  });
  return { ...save, steps: { ...save.steps, records } };
}
const fresh = (): Save => createEmptySave("crate", NOW);

describe("when a crate comes", () => {
  it("counts a lesson only when every step of it is done", () => {
    let save = withLessons(fresh(), 9);
    const half = { ...save, steps: { ...save.steps, records: { ...save.steps.records, "L10/watch": save.steps.records["L01/watch"] } } };
    expect(lessonsDone(half, registry)).toBe(9);
    save = withLessons(fresh(), 10);
    expect(lessonsDone(save, registry)).toBe(10);
  });
  it("brings the 1st at 10 lessons, the 2nd at 20, and none in between", () => {
    expect(cratesState(withLessons(fresh(), 9), registry).earned).toBe(0);
    expect(cratesState(withLessons(fresh(), 10), registry).earned).toBe(1);
    expect(cratesState(withLessons(fresh(), 19), registry).earned).toBe(1);
    expect(cratesState(withLessons(fresh(), 20), registry).earned).toBe(2);
  });
  it("counts a lesson passed by test too: a pass finishes the lesson (the owner)", () => {
    expect(lessonsDone(withLessons(fresh(), 10, 3), registry)).toBe(10);
  });
  it("is 11 in the whole game, however many lessons", () => {
    expect(CRATE_COUNT).toBe(11);
    expect(cratesState(withLessons(fresh(), 25), registry).earned).toBe(2);
  });
});

describe("opening a crate", () => {
  it("gives the next decoration of the fixed order and marks that crate opened, once", () => {
    const save = withLessons(fresh(), 10);
    expect(cratesState(save, registry).pending).toBe(1);
    const opened = openCrate(save, registry, NOW);
    if (!opened.ok) throw new Error("refused");
    expect(opened.value.item).toBe(CRATE_ORDER[0]);
    expect(opened.value.save.cosmetics.decorations[CRATE_ORDER[0]]).toBe(1);
    expect(opened.value.save.coins.count).toBe(save.coins.count);
    expect(cratesState(opened.value.save, registry).pending).toBeNull();
    expect(openCrate(opened.value.save, registry, NOW).ok).toBe(false);
  });
  it("skips a decoration the player already owns", () => {
    const save = withLessons(fresh(), 10);
    const owned = { ...save, cosmetics: { ...save.cosmetics, decorations: { [CRATE_ORDER[0]]: 1, [CRATE_ORDER[1]]: 1 } } };
    const opened = openCrate(owned, registry, NOW);
    expect(opened.ok && opened.value.item).toBe(CRATE_ORDER[2]);
  });
  it("brings a second copy once all 10 are owned", () => {
    const save = withLessons(fresh(), 10);
    const all = { ...save, cosmetics: { ...save.cosmetics, decorations: Object.fromEntries(CRATE_ORDER.map((id) => [id, 1])) } };
    const opened = openCrate(all, registry, NOW);
    expect(opened.ok && opened.value.save.cosmetics.decorations[opened.value.item]).toBe(2);
  });
  it("is refused when no crate is waiting", () => {
    expect(openCrate(withLessons(fresh(), 9), registry, NOW).ok).toBe(false);
  });
  it("starts with Wind Chime in the plan's order of ids", () => {
    expect(CRATE_ORDER).toHaveLength(10);
    expect(CRATE_ORDER).toContain("wind-chime");
  });
});
