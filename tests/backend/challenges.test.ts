// @vitest-environment node
// The challenge list play's screens read on the server (founder ruling 2026-12-13, "More challenges in a row"):
// lib/content/challenges.generated.json, written by content:gen from the catalog. Home Farm's counts are pinned
// here on purpose, so a change to its challenges fails loudly and is checked against the screens.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import catalog from "@/lib/content/catalog.generated.json";
import challenges from "@/lib/content/challenges.generated.json";

const KEYS = ["id", "title", "goal", "briefing", "hints", "ib", "wrapper", "kind", "visibleCall", "startField", "starter"];

/** Whether the spec declares a method the harness calls (the engine's content tests tie this to the cases' call). */
function harnessCalls(objectiveId: string): boolean {
  const spec = JSON.parse(readFileSync(path.join("content", "islands", "home-farm", "objectives", objectiveId, "spec.json"), "utf8")) as {
    structureRules: ReadonlyArray<{ kind: string; caller?: string }>;
  };
  return spec.structureRules.some((rule) => rule.kind === "requiresMethod" && rule.caller === "harness");
}

describe("challenges.generated.json", () => {
  it("carries the catalog's version and every island, in order, with only its id, name and order", () => {
    expect(challenges.catalogVersion).toBe(catalog.catalogVersion);
    expect(challenges.islands.map(({ id, name, order }) => ({ id, name, order }))).toEqual(
      catalog.islands.map(({ id, name, order }) => ({ id, name, order })),
    );
    for (const island of challenges.islands) {
      expect(Object.keys(island)).toEqual(["id", "name", "order", "challenges"]);
    }
  });

  it("lists each island's challenges in island.json order, with what a challenge screen shows", () => {
    for (const island of challenges.islands) {
      const source = catalog.islands.find((entry) => entry.id === island.id);
      expect(island.challenges.map((challenge) => challenge.id)).toEqual(source?.objectives);
      for (const challenge of island.challenges) {
        const objective = catalog.objectives.find((entry) => entry.id === challenge.id);
        expect(Object.keys(challenge)).toEqual(KEYS);
        expect(challenge).toMatchObject({
          title: objective?.title,
          goal: objective?.goal,
          briefing: objective?.briefing,
          hints: objective?.hints,
          ib: objective?.ib,
          wrapper: objective?.wrapper,
          starter: objective?.starter,
        });
        expect(challenge.hints).toHaveLength(3);
        expect(["run", "method"]).toContain(challenge.kind);
      }
    }
  });

  it("has Home Farm's 25 challenges: 12 the drone runs and 13 method calls, as each spec declares", () => {
    const homeFarm = challenges.islands.find((island) => island.id === "home-farm");
    expect(homeFarm?.name).toBe("Home Farm");
    expect(homeFarm?.order).toBe(1);
    expect(homeFarm?.challenges).toHaveLength(25);
    const kinds = homeFarm?.challenges.map((challenge) => challenge.kind) ?? [];
    expect(kinds.filter((kind) => kind === "run")).toHaveLength(12);
    expect(kinds.filter((kind) => kind === "method")).toHaveLength(13);
    for (const challenge of homeFarm?.challenges ?? []) {
      expect(challenge.kind).toBe(harnessCalls(challenge.id) ? "method" : "run");
    }
    expect(homeFarm?.challenges[0]).toMatchObject({ id: "first-sprout", kind: "run", wrapper: "strategy-body" });
  });

  it("asks for no method before the lesson that teaches methods (B2.3.4): a beginner takes the challenges in this order", () => {
    const list = challenges.islands.find((island) => island.id === "home-farm")?.challenges ?? [];
    const lesson = list.findIndex((challenge) => challenge.ib.primary === "B2.3.4");
    expect(lesson).toBeGreaterThan(0);
    expect(list.slice(0, lesson).filter((challenge) => challenge.kind === "method").map((challenge) => challenge.id)).toEqual([]);
  });

  it("names the method each method challenge's visible test calls, with its parameter names; a run challenge has none", () => {
    for (const island of challenges.islands) {
      for (const challenge of island.challenges) {
        if (challenge.kind === "run") {
          expect(challenge.visibleCall).toBeNull();
          continue;
        }
        const visible = challenge.visibleCall;
        expect(visible).not.toBeNull();
        if (visible === null) continue;
        expect(visible.method).toMatch(/^[a-z][A-Za-z0-9]*$/);
        for (const name of visible.params) expect(name).toMatch(/^[A-Za-z_]\w*$/);
        // The starter the player sees declares that method with those parameter names.
        const starter = challenge.starter.map((file) => file.content).join("\n");
        const params = visible.params.map((name) => `[^,()]*\\b${name}`).join("\\s*,");
        expect(starter).toMatch(new RegExp(`\\b${visible.method}\\s*\\(${params}\\s*\\)`));
      }
    }
    const homeFarm = challenges.islands.find((island) => island.id === "home-farm");
    const call = (id: string) => homeFarm?.challenges.find((challenge) => challenge.id === id)?.visibleCall;
    // Several methods: the visible test calls the first one the spec declares.
    expect(call("split-the-harvest")).toEqual({ method: "fullBaskets", params: ["crops", "basketSize"] });
    expect(call("field-setup")?.method).toBe("fenceCost");
    expect(call("first-sprout")).toBeNull();
  });
});
