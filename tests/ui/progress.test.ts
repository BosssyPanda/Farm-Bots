// @vitest-environment node
import { describe, expect, it } from "vitest";
import catalogJson from "@/fixtures/engine/first-pass/catalog.json";
import conceptsJson from "@/fixtures/engine/first-pass/concepts.json";
import progressJson from "@/fixtures/engine/first-pass/progress.json";
import type { ConceptProgress } from "@/fixtures/engine/first-pass/types";
import { catalogIslandOrder, parseIslandOrder } from "@/lib/ui/catalog";
import { conceptTitle, parseConcepts } from "@/lib/ui/concepts";
import { conceptStatus, getProgress, islandProgress, parseProgressView } from "@/lib/ui/progress";

const ORDER = [
  "home-farm",
  "market-town",
  "clockwork-workshop",
  "harbor-warehouse",
  "archive-tower",
  "signal-lighthouse",
  "windmill-works",
  "hedge-maze",
  "observatory",
];
const TOTAL_CONCEPTS = 112;

/** A deep copy of a fixture with one edit, for the broken-fixture cases. */
function broken<T>(fixture: T, edit: (copy: Record<string, unknown>) => void): unknown {
  const copy = JSON.parse(JSON.stringify(fixture)) as Record<string, unknown>;
  edit(copy);
  return copy;
}

function islandAt(copy: Record<string, unknown>, index: number): Record<string, unknown> {
  return (copy.islands as Record<string, unknown>[])[index];
}

describe("catalog island order (fixtures/engine/first-pass/catalog.json)", () => {
  it("lists the 9 islands in unlock order", () => {
    expect(catalogIslandOrder()).toEqual(ORDER);
  });

  it("rejects a catalog with a repeated order", () => {
    const bad = broken(catalogJson, (copy) => {
      islandAt(copy, 1).order = 1;
    });
    expect(() => parseIslandOrder(bad)).toThrow(/catalog\.json: islands\[1\]\.order/);
  });
});

describe("progress accessor (lib/ui/progress.ts)", () => {
  it("validates the fixture once and keeps the catalog order", () => {
    const progress = getProgress();
    expect(getProgress()).toBe(progress);
    expect(progress.islands.map((island) => island.id)).toEqual(ORDER);
    expect(progress.suggestedNext).toBe("home-farm");
    expect(progress.currentIsland).toBe("home-farm");
    expect(progress.islands.reduce((sum, island) => sum + island.conceptsTotal, 0)).toBe(TOTAL_CONCEPTS);
    expect(progress.islands.every((island) => !island.locked && island.conceptsDone === 0)).toBe(true);
  });

  it("finds one island's progress and refuses an unknown id", () => {
    expect(islandProgress("market-town").conceptsTotal).toBe(5);
    expect(islandProgress("hedge-maze").concepts).toHaveLength(16);
    expect(islandProgress("hedge-maze").concepts.slice(-2).map((concept) => concept.code)).toEqual(["B2.4.4", "B2.4.5"]);
    expect(() => islandProgress("atlantis" as never)).toThrow(RangeError);
  });

  it.each([
    ["a done count above the total", (copy: Record<string, unknown>) => (islandAt(copy, 2).conceptsDone = 11), /islands\[2\]\.conceptsDone/],
    ["a total that is not the concept count", (copy: Record<string, unknown>) => (islandAt(copy, 0).conceptsTotal = 11), /islands\[0\]\.conceptsTotal/],
    ["islands out of catalog order", (copy: Record<string, unknown>) => (copy.islands as unknown[]).reverse(), /islands\[0\]\.id/],
    ["an unknown suggested island", (copy: Record<string, unknown>) => (copy.suggestedNext = "atlantis"), /suggestedNext/],
    [
      "credits above 3",
      (copy: Record<string, unknown>) => (((islandAt(copy, 0).concepts as Record<string, unknown>[])[3].credits = 4)),
      /islands\[0\]\.concepts\[3\]\.credits/,
    ],
    [
      "a code that is not an IB code",
      (copy: Record<string, unknown>) => (((islandAt(copy, 1).concepts as Record<string, unknown>[])[0].code = "loops")),
      /islands\[1\]\.concepts\[0\]\.code/,
    ],
  ])("throws naming the field for %s", (_case, edit, field) => {
    expect(() => parseProgressView(broken(progressJson, edit), catalogIslandOrder())).toThrow(field);
  });

  it("derives each concept's status from its lesson, challenges and credits", () => {
    const base: ConceptProgress = { code: "B2.3.1", lessonSeen: false, challenges: [], credits: 0, recapDue: false };
    const tried = { objectiveId: "first-sprout", status: "tried", bestCases: { passed: 3, total: 20 } } as const;
    const passed = { objectiveId: "first-sprout", status: "passed", bestCases: { passed: 20, total: 20 } } as const;
    expect(conceptStatus(base)).toBe("not-started");
    expect(conceptStatus({ ...base, lessonSeen: true })).toBe("in-progress");
    expect(conceptStatus({ ...base, challenges: [tried] })).toBe("in-progress");
    expect(conceptStatus({ ...base, challenges: [passed], credits: 1 })).toBe("done");
    expect(conceptStatus({ ...base, challenges: [passed], credits: 3 })).toBe("mastered");
  });
});

describe("concept titles (fixtures/engine/first-pass/concepts.json)", () => {
  it("has a working title for every concept in the progress fixture", () => {
    const codes = getProgress().islands.flatMap((island) => island.concepts.map((concept) => concept.code));
    expect(codes).toHaveLength(TOTAL_CONCEPTS);
    for (const code of codes) expect(conceptTitle(code).length).toBeGreaterThan(0);
    expect(conceptTitle("B1.1.1")).toBe("Problem specification");
  });

  it("refuses an unknown code and a broken fixture, naming the field", () => {
    expect(() => conceptTitle("Z9.9.9")).toThrow(RangeError);
    const blankTitle = broken({ list: conceptsJson }, (copy) => {
      (copy.list as Record<string, unknown>[])[4].title = "";
    });
    expect(() => parseConcepts((blankTitle as { list: unknown }).list, catalogIslandOrder())).toThrow(/concepts\.json: \[4\]\.title/);
    const repeated = broken({ list: conceptsJson }, (copy) => {
      (copy.list as Record<string, unknown>[])[1].code = "B1.1.1";
    });
    expect(() => parseConcepts((repeated as { list: unknown }).list, catalogIslandOrder())).toThrow(/concepts\.json: \[1\]\.code/);
  });
});
