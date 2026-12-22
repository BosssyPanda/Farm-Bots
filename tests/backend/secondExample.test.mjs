// @vitest-environment node
// The 2nd acted-out example of a lesson (<code>/watch-2, kind "watch", right before Fill): the walk with and without it for a
// Java topic and a database topic, its place in content:lint's loader, and its XP (as for the first Watch).
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { loadContent } from "../../scripts/content/lib.mjs";
import { validateBrowserStep } from "../../scripts/content/browser-steps.mjs";
import { validateConcept } from "../../scripts/content/steps.mjs";
import { renderSqlGenerated, sqlLintProblems } from "../../scripts/content/sql.mjs";
import { completeStep } from "../../lib/game/steps";
import { createEmptySave } from "../../lib/save/schema";

vi.setConfig({ testTimeout: 30_000, hookTimeout: 30_000 });
const ROOT = new URL("../../", import.meta.url).pathname;
const work = mkdtempSync(join(tmpdir(), "fb-second-example-"));
afterAll(() => rmSync(work, { recursive: true, force: true }));

describe("the walk of a Java topic", () => {
  const code = "B2.3.3";
  const check = (steps) => validateConcept({ code, steps }, "concept.json", code);
  it("is valid with and without watch-2, for each of the 3 walks", () => {
    for (const walk of [["watch", "predict", "tweak", "fill", "write"], ["watch", "predict", "tweak", "fill", "fix", "write"], ["watch", "predict", "fill", "write"]]) {
      expect(check(walk)).toEqual([]);
      expect(check(walk.flatMap((key) => (key === "fill" ? ["watch-2", key] : [key])))).toEqual([]);
    }
  });
  it("refuses watch-2 anywhere but right before fill, and a 2nd one", () => {
    expect(check(["watch", "watch-2", "predict", "tweak", "fill", "write"])[0]).toContain("steps must be one of the walks");
    expect(check(["watch", "predict", "tweak", "fill", "watch-2", "write"])[0]).toContain("steps must be one of the walks");
    expect(check(["watch", "predict", "tweak", "watch-2", "watch-2", "fill", "write"])[0]).toContain("steps must be one of the walks");
  });
});

describe("content:lint's loader and schema know watch-2", () => {
  it("loads B2.3.3/watch-2 as a watch step, listed before fill, and every other topic without it", () => {
    const content = loadContent(ROOT);
    expect(content.errors).toEqual([]);
    const second = content.browserSteps.find((step) => step.id === "B2.3.3/watch-2");
    expect(second).toMatchObject({ key: "watch-2", kind: "watch", concept: "B2.3.3" });
    const concept = content.concepts.find((item) => item.code === "B2.3.3");
    expect(concept.steps.indexOf("B2.3.3/watch-2")).toBe(concept.steps.indexOf("B2.3.3/fill") - 1);
    expect(content.browserSteps.filter((step) => step.key === "watch-2")).toHaveLength(content.concepts.filter((item) => item.steps.some((id) => id.endsWith("/watch-2"))).length);
  });
  it("wants the id to carry the folder's key, and refuses a question on a watch-2", () => {
    const spec = { id: "B2.3.3/watch-2", kind: "watch", concept: "B2.3.3", title: "A Loop That Skips", wrapper: "strategy-body", goal: "Watch.", field: { width: 6, height: 1 } };
    const crops = new Set(["WHEAT"]);
    expect(validateBrowserStep(spec, "s", { key: "watch-2", concept: "B2.3.3", crops })).toEqual([]);
    expect(validateBrowserStep({ ...spec, id: "B2.3.3/watch" }, "s", { key: "watch-2", concept: "B2.3.3", crops })[0]).toContain('id must be "B2.3.3/watch-2"');
    expect(validateBrowserStep({ ...spec, question: {} }, "s", { key: "watch-2", concept: "B2.3.3", crops })[0]).toContain("belongs to predict");
  });
});

describe("the walk of a database topic", () => {
  const copy = (name) => {
    const root = join(work, name);
    mkdirSync(join(root, "content/islands/archive-tower"), { recursive: true });
    cpSync(join(ROOT, "content/islands/archive-tower/sql"), join(root, "content/islands/archive-tower/sql"), { recursive: true });
    return root;
  };
  const addSecond = (root) => {
    const topic = join(root, "content/islands/archive-tower/sql/A3.1.1");
    cpSync(join(topic, "steps/watch"), join(topic, "steps/watch-2"), { recursive: true });
    const spec = JSON.parse(readFileSync(join(topic, "steps/watch-2/step.json"), "utf8"));
    writeFileSync(join(topic, "steps/watch-2/step.json"), JSON.stringify({ ...spec, id: "A3.1.1/watch-2" }));
    const concept = JSON.parse(readFileSync(join(topic, "concept.json"), "utf8"));
    writeFileSync(join(topic, "concept.json"), JSON.stringify({ ...concept, steps: concept.steps.flatMap((key) => (key === "fill" ? ["watch-2", key] : [key])) }));
  };
  it("is valid without and with watch-2, and the lesson list holds it right before fill", () => {
    const plain = copy("plain");
    expect(sqlLintProblems(plain, "archive-tower").filter((line) => line.includes("A3.1.1"))).toEqual([]);
    const withSecond = copy("with");
    addSecond(withSecond);
    expect(sqlLintProblems(withSecond, "archive-tower").filter((line) => line.includes("A3.1.1") && !line.includes("answer key"))).toEqual([]);
    const topic = JSON.parse(renderSqlGenerated(withSecond, "archive-tower")).concepts.find((item) => item.code === "A3.1.1");
    expect(topic.steps.map((step) => step.id)).toEqual(["A3.1.1/watch", "A3.1.1/predict", "A3.1.1/tweak", "A3.1.1/watch-2", "A3.1.1/fill", "A3.1.1/fix", "A3.1.1/write"]);
    expect(topic.steps[3].kind).toBe("watch");
  });
});

describe("XP", () => {
  it("watch-2 pays as the first Watch does (2), once", () => {
    const save = createEmptySave("second-example", 1_800_000_000_000);
    const first = completeStep(save, { stepId: "B2.3.3/watch-2", kind: "watch", solvedOnTry: 1, answerShown: false }, 1_800_000_000_000, 0);
    expect(first.ok && first.value.xp).toBe(2);
    const again = completeStep(first.value.save, { stepId: "B2.3.3/watch-2", kind: "watch", solvedOnTry: 1, answerShown: false }, 1_800_000_000_100, 0);
    expect(again.ok && again.value.replay).toBe(true);
  });
});
