// @vitest-environment node
// A SQL pass through the real progress reducer (AGENTS.md §5.6, §5.7): the registry that knows the SQL challenge, the
// synthetic result applyRun reads, and the credit rules (a new code and a new seed for every credit).
import { describe, expect, it } from "vitest";
import registryData from "@/lib/content/registry.generated.json";
import sqlGenerated from "@/lib/content/sql/archive-tower.generated.json";
import { applyRun, masteredConcepts } from "@/lib/game/progress";
import { createEmptySave, parseSave } from "@/lib/save/schema";
import type { Save } from "@/lib/save/types";
import type { SqlResponse } from "@/lib/runtimes/sql/core.mjs";
import { buildSqlRegistry, freshRunSeed, sqlCrashResponse, sqlGradeResponse, sqlRunRequest } from "@/lib/runtimes/sql/progress";

const NOW = 1_800_000_000_000;
const ID = "harvest-report";
const registry = buildSqlRegistry(registryData, registryData.steps, [sqlGenerated]);
const save = (): Save => ({ ...createEmptySave("sql-save", NOW), unlocks: { ids: [], fieldLevel: 0, islands: registry.islands.map((island) => island.id) } });

const credits = (current: Save) => current.progress.objectives[ID].passes.filter((pass) => pass.credited).length;

const grade = (passed: boolean): SqlResponse => ({
  ok: true,
  passed,
  cases: { passed: passed ? 4 : 1, total: 4 },
  shown: null,
  failure: passed ? null : { case: "visible", code: "rows", message: "The number of rows is right, but some rows hold other values than the goal needs." },
});

function run(current: Save, query: string, seed: number, passed = true) {
  return applyRun(current, registry, sqlRunRequest(ID, query), sqlGradeResponse(ID, query, seed, grade(passed)), NOW, 0);
}

describe("the registry with the SQL challenge", () => {
  it("makes the challenge A3.3.2's gate challenge on Archive Tower, with the 7 steps in walk order", () => {
    expect(registry.gateOf.get("A3.3.2")).toBe(ID);
    expect(registry.islandOf.get(ID)).toBe("archive-tower");
    expect(registry.conceptsOf.get(ID)).toEqual(["A3.3.2"]);
    expect(registry.stepsOf("A3.3.2")).toEqual(["watch", "predict", "tweak", "watch-2", "fill", "fix", "write"].map((kind) => `A3.3.2/${kind}`));
  });
  it("leaves the Java objectives as they were", () => {
    const javaOnly = buildSqlRegistry(registryData, registryData.steps, []);
    for (const [id, codes] of javaOnly.conceptsOf) expect(registry.conceptsOf.get(id)).toEqual(codes);
    expect(registry.conceptsOf.size).toBe(javaOnly.conceptsOf.size + sqlGenerated.concepts.length);
  });
  it("refuses a SQL challenge that reuses a Java objective id", () => {
    const clash = { ...sqlGenerated, concepts: [{ ...sqlGenerated.concepts[0], challenge: { ...sqlGenerated.concepts[0].challenge!, id: "first-sprout" } }] };
    expect(() => buildSqlRegistry(registryData, registryData.steps, [clash])).toThrow("already a Java objective");
  });
});

describe("the save after a SQL run", () => {
  const reload = (current: Save) => parseSave(JSON.parse(JSON.stringify(current)));
  it("can be read again on the next page load: after a wrong query, a query that hit the time limit and a pass", () => {
    const wrong = run(save(), "SELECT 1", 5, false).save;
    const crash = applyRun(wrong, registry, sqlRunRequest(ID, "SELECT 2"), sqlCrashResponse(ID, "time_limit"), NOW, 0).save;
    const passed = run(crash, "SELECT name\nFROM patch", 6).save;
    for (const current of [wrong, crash, passed]) expect(reload(current)).toEqual({ ok: true, value: current });
  });
  it("still refuses any other file name, 2 files, and a query over the size limit", () => {
    const base = run(save(), "SELECT 1", 7).save;
    const withFiles = (files: unknown) => reload({ ...base, code: { [ID]: { wrapper: "none", files } } } as unknown as Save);
    expect(withFiles([{ name: "query.sql", content: "SELECT 1" }]).ok).toBe(true);
    expect(withFiles([{ name: "other.sql", content: "SELECT 1" }]).ok).toBe(false);
    expect(withFiles([{ name: "query.sql", content: "SELECT 1" }, { name: "Crop.java", content: "" }]).ok).toBe(false);
    expect(withFiles([{ name: "query.sql", content: "x".repeat(40_961) }]).ok).toBe(false);
    expect(withFiles([{ name: "query.sql", content: 1 }]).ok).toBe(false);
  });
});

describe("a SQL pass", () => {
  it("is a passing result the reducer credits", () => {
    const result = run(save(), "SELECT 1", 11);
    expect(result.change.kind).toBe("pass");
    const progress = result.save.progress.objectives[ID];
    expect(progress.status).toBe("passed");
    expect(credits(result.save)).toBe(1);
  });
  it("gives 1 credit for the same query run again, even on a new seed, and none for a reflow", () => {
    let current = run(save(), "SELECT a FROM t", 1).save;
    current = run(current, "SELECT a FROM t", 2).save;
    current = run(current, "SELECT\n  a\nFROM   t", 3).save;
    expect(current.progress.objectives[ID].passes).toHaveLength(3);
    expect(credits(current)).toBe(1);
  });
  it("gives no credit for the same seed twice", () => {
    let current = run(save(), "SELECT a FROM t", 5).save;
    current = run(current, "SELECT b FROM t", 5).save;
    expect(current.progress.objectives[ID].passes).toHaveLength(2);
    expect(credits(current)).toBe(1);
  });
  it("counts 3 credits for A3.3.2 with 3 different queries on 3 different seeds; the gold stamp needs the practice questions (their screen is not built yet)", () => {
    let current = run(save(), "SELECT 1", 101).save;
    current = run(current, "SELECT 2", 102).save;
    expect(masteredConcepts(current)).not.toContain("A3.3.2");
    current = run(current, "SELECT 3", 103).save;
    expect(current.progress.concepts["A3.3.2"]).toMatchObject({ credits: 3, mastered: false });
    expect(masteredConcepts(current)).not.toContain("A3.3.2");
  });
  it("records a failed grade as a failure, with no pass", () => {
    const result = run(save(), "SELECT 1", 7, false);
    const progress = result.save.progress.objectives[ID];
    expect(progress.passes).toHaveLength(0);
    expect(progress.failedRuns).toBe(1);
  });
  it("counts a 2 s stop as a failed run, never as a pass", () => {
    const result = applyRun(save(), registry, sqlRunRequest(ID, "SELECT 1"), sqlCrashResponse(ID, "time_limit"), NOW, 0);
    const progress = result.save.progress.objectives[ID];
    expect(progress.passes).toHaveLength(0);
    expect(progress.failedRuns).toBe(1);
  });
  it("turns nothing but a finished grade into a result", () => {
    expect(() => sqlGradeResponse(ID, "SELECT 1", 1, { ok: false, error: { code: "x", message: "y" } })).toThrow("only a finished grade");
  });
  it("draws seeds in range that differ", () => {
    const seeds = Array.from({ length: 20 }, () => freshRunSeed());
    expect(new Set(seeds).size).toBe(20);
    for (const seed of seeds) {
      expect(Number.isSafeInteger(seed)).toBe(true);
      expect(seed).toBeGreaterThanOrEqual(0);
    }
  });
  it("is ignored while the island is shut", () => {
    const shut = { ...save(), unlocks: { ids: [], fieldLevel: 0, islands: ["home-farm"] } };
    const result = run(shut, "SELECT 1", 1);
    expect(result.change).toEqual({ kind: "ignored", reason: "island-locked" });
  });
});
