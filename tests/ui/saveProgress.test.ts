// @vitest-environment node
import { describe, expect, it } from "vitest";
import type { IbCode } from "@/fixtures/engine/first-pass/types";
import { catalogIslandOrder } from "@/lib/ui/catalog";
import { islandConceptCodes } from "@/lib/ui/concepts";
import { createFixtureKit } from "@/lib/ui/run/kit";
import type { SaveV2 } from "@/lib/ui/runTypes";
import {
  CONCEPT_STATUSES,
  catalogIslands,
  conceptStatus,
  islandCounts,
  recapsDue,
  solutionUnlocked,
  suggestedIsland,
} from "@/lib/ui/saveProgress";
import { freshSave, withConcept, withObjective } from "./lib/runFixtures";

const { registry } = createFixtureKit({ delayMs: 0 });
const HOME = islandConceptCodes("home-farm");
const PASSED = { status: "passed" } as const;

const masterAll = (codes: readonly IbCode[]): SaveV2 =>
  codes.reduce((save, code) => withConcept(save, code, { credits: 3, mastered: true }), freshSave());

describe("progress from the save (lib/ui/saveProgress.ts)", () => {
  it("reads a new player's save as nothing started: 0 done on every island, Home Farm suggested", () => {
    const save = freshSave();
    expect(HOME).toHaveLength(12);
    expect(catalogIslands().flatMap(({ codes }) => codes)).toHaveLength(77);
    expect(HOME.map((code) => conceptStatus(save, registry, code))).toEqual(HOME.map(() => "not-started"));
    expect(catalogIslands().map(({ id, codes }) => [id, islandCounts(save, registry, codes)])).toEqual(
      catalogIslandOrder().map((id) => [id, { done: 0, total: islandConceptCodes(id).length }]),
    );
    expect(suggestedIsland(save, registry, catalogIslands())).toBe("home-farm");
  });

  it("takes a concept from in progress (a counted run) to done (a pass on any objective covering it) to mastered", () => {
    let save = withObjective(freshSave(), "sweep-the-field", {});
    expect(conceptStatus(save, registry, "B2.3.3")).toBe("in-progress");
    save = withObjective(save, "harvest-til-done", PASSED);
    expect(conceptStatus(save, registry, "B2.3.3")).toBe("done");
    save = withConcept(save, "B2.3.3", { credits: 3, mastered: true });
    expect(conceptStatus(save, registry, "B2.3.3")).toBe("mastered");
    expect(CONCEPT_STATUSES).toEqual(["not-started", "in-progress", "done", "mastered"]);
  });

  it("counts an island's done and mastered concepts out of all of them", () => {
    let save = withObjective(freshSave(), "first-sprout", PASSED);
    save = withObjective(save, "name-scan", {});
    save = withConcept(save, "B2.3.4", { credits: 3, mastered: true });
    expect(islandCounts(save, registry, HOME)).toEqual({ done: 2, total: 12 });
  });

  it("suggests the first island in unlock order with a concept not done, and none once every concept is done", () => {
    expect(suggestedIsland(masterAll(HOME), registry, catalogIslands())).toBe(catalogIslandOrder()[1]);
    expect(suggestedIsland(masterAll(catalogIslands().flatMap(({ codes }) => codes)), registry, catalogIslands())).toBeNull();
  });

  it("help flow, for the results card: the objective's concepts with a recap due, and whether its solution unlocked", () => {
    let save = withConcept(freshSave(), "B2.3.1", { failStreak: 3, recapDue: true });
    save = withObjective(save, "first-sprout", { failedRuns: 5, solutionUnlocked: true });
    expect(recapsDue(save, registry, "first-sprout")).toEqual(["B2.3.1"]);
    expect(recapsDue(freshSave(), registry, "first-sprout")).toEqual([]);
    expect(solutionUnlocked(save, registry, "first-sprout")).toBe(true);
    expect(solutionUnlocked(save, registry, "sweep-the-field")).toBe(false);
    expect(() => recapsDue(save, registry, "not-an-objective")).toThrow(RangeError);
    expect(() => solutionUnlocked(save, registry, "not-an-objective")).toThrow(RangeError);
  });

  it("knows each catalog island's concepts, in concepts.json order, and refuses any other island", () => {
    expect(islandConceptCodes("market-town")).toEqual(["B2.2.1", "B2.2.2", "B2.4.1", "B2.4.2", "B2.4.3"]);
    expect(() => islandConceptCodes("atlantis" as never)).toThrow(RangeError);
  });
});
