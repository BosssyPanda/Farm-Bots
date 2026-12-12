// @vitest-environment node
import { describe, expect, it } from "vitest";
import catalogJson from "@/fixtures/engine/first-pass/catalog.json";
import lessonJson from "@/fixtures/engine/first-pass/lesson.B2.3.1.json";
import type { IslandId } from "@/fixtures/engine/first-pass/types";
import { OBJECTIVE_WRAPPERS, parseCatalog } from "@/lib/ui/catalog";
import {
  challengeConcept,
  checkConceptCodes,
  conceptTitle,
  getObjective,
  lessonFor,
  objectivesFor,
  parseLesson,
} from "@/lib/ui/content";

type Json = Record<string, unknown>;

/** The real fixture with one edit: a copy, so the cached originals stay intact. */
function broken(raw: unknown, edit: (copy: Json) => void): unknown {
  const copy = structuredClone(raw) as Json;
  edit(copy);
  return copy;
}

const objectiveAt = (catalog: Json, index: number): Json => (catalog.objectives as Json[])[index];
const LESSON_FILE = "lesson.B2.3.1.json";
/** The first objective of each wrapper in the catalog copy, or undefined while it has none. */
const sampleOf = (wrapper: string) => catalogJson.objectives.find((objective) => objective.wrapper === wrapper);
const WHOLE_FILE = sampleOf("none");
const CLASS_DECLARATION = /\bclass Strategy\b/;
/** Positions in the catalog copy, derived so the cases hold for any catalog size. */
const STRATEGY_BODY_AT = catalogJson.objectives.findIndex((objective) => objective.wrapper === "strategy-body");
const HOME_AT = catalogJson.islands.findIndex((island) => island.id === "home-farm");
const DROPPED = catalogJson.islands[HOME_AT].objectives[catalogJson.islands[HOME_AT].objectives.length - 1];
const DROPPED_AT = catalogJson.objectives.findIndex((objective) => objective.id === DROPPED);

/** A regular expression matching `text` literally. */
const literally = (text: string): RegExp => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));

describe("content accessor", () => {
  it("lists each island's objectives in the catalog's curriculum order, an empty island as none", () => {
    for (const island of catalogJson.islands) {
      expect(objectivesFor(island.id as IslandId).map((objective) => objective.id)).toEqual(island.objectives);
    }
  });

  it("keeps every objective exactly as the catalog has it", () => {
    for (const raw of catalogJson.objectives) expect(getObjective(raw.id)).toEqual(raw);
  });

  it("reads a strategy-body objective: one Strategy.java holding only run()'s body", () => {
    const objective = getObjective(sampleOf("strategy-body")?.id ?? "missing");
    expect(objective.starter.map((file) => file.name)).toEqual(["Strategy.java"]);
    expect(objective.starter[0].content).not.toMatch(CLASS_DECLARATION);
  });

  it.skipIf(WHOLE_FILE === undefined)("reads a none objective: the whole Strategy.java with method shells", () => {
    const objective = getObjective(WHOLE_FILE?.id ?? "missing");
    expect(objective.wrapper).toBe("none");
    expect(objective.starter.some((file) => file.name === "Strategy.java" && CLASS_DECLARATION.test(file.content))).toBe(true);
  });

  it("finds an objective, the concept its challenge teaches and the concept's title", () => {
    const objective = getObjective("first-sprout");
    expect(objective.title).toBe("First Sprout");
    expect(objective.wrapper).toBe("strategy-body");
    expect(objective.starter.map((file) => file.name)).toEqual(["Strategy.java"]);
    expect(objective.hints).toHaveLength(3);
    expect(challengeConcept("first-sprout")).toBe("B2.3.1");
    expect(challengeConcept("harvest-til-done")).toBe("B2.3.3");
    expect(conceptTitle(challengeConcept("sweep-the-field"))).toBe("Loops");
  });

  it("returns B2.3.1's lesson and null for a concept without a lesson yet", () => {
    const lesson = lessonFor("B2.3.1");
    expect(lesson?.title).toBe("Steps in order");
    expect(lesson?.walkthrough.map((step) => step.line)).toEqual([1, 2, 3, 4]);
    expect(lesson?.example.kind).toBe("java");
    expect(lessonFor("B2.3.3")).toBeNull();
  });

  it("throws a RangeError for an unknown objective, island or IB code", () => {
    expect(() => getObjective("not-an-objective")).toThrow(RangeError);
    expect(() => challengeConcept("not-an-objective")).toThrow(RangeError);
    expect(() => objectivesFor("atlantis" as IslandId)).toThrow(RangeError);
    expect(() => lessonFor("Z9.9.9")).toThrow(RangeError);
  });
});

describe("catalog parser", () => {
  it("ignores top-level keys it does not read, such as api and research", () => {
    const extended = broken(catalogJson, (c) => {
      c.api = { drone: [] };
      c.research = [];
    });
    expect(parseCatalog(extended).objectives.size).toBe(catalogJson.objectives.length);
  });

  it.each(OBJECTIVE_WRAPPERS.map((wrapper) => [wrapper] as const))("accepts a %s objective with its own starter shape", (wrapper) => {
    const content = wrapper === "none" ? "public class Strategy {\n    public int fullBaskets() {\n        return 0;\n    }\n}\n" : "drone.moveEast();\n";
    const copy = broken(catalogJson, (c) => {
      objectiveAt(c, 0).wrapper = wrapper;
      objectiveAt(c, 0).starter = [{ name: "Strategy.java", content, readOnly: false }];
    });
    const id = catalogJson.objectives[0].id;
    expect(parseCatalog(copy).objectives.get(id)).toMatchObject({ wrapper, starter: [{ name: "Strategy.java", content, readOnly: false }] });
  });
});

describe("a broken fixture throws naming the field", () => {
  it.each<[string, (catalog: Json) => void, RegExp]>([
    ["a case count outside 20-40", (c) => (objectiveAt(c, 1).caseCount = 5), /catalog\.json: objectives\[1\]\.caseCount/],
    ["two hints", (c) => (objectiveAt(c, 0).hints = ["a", "b"]), /catalog\.json: objectives\[0\]\.hints must hold exactly 3/],
    ["an unknown wrapper", (c) => (objectiveAt(c, 0).wrapper = "class"), /catalog\.json: objectives\[0\]\.wrapper/],
    [
      "a second file in a strategy-body starter",
      (c) => {
        const starter = objectiveAt(c, STRATEGY_BODY_AT).starter as Json[];
        starter.push({ name: "Helper.java", content: "", readOnly: true });
      },
      literally(`catalog.json: objectives[${STRATEGY_BODY_AT}].starter must be exactly one Strategy.java`),
    ],
    ["a read-only flag that is not a boolean", (c) => ((objectiveAt(c, 0).starter as Json[])[0].readOnly = "no"), /objectives\[0\]\.starter\[0\]\.readOnly/],
    ["a repeated objective id", (c) => (objectiveAt(c, 1).id = objectiveAt(c, 0).id), /catalog\.json: objectives\[1\]\.id repeats/],
    [
      "an objective its island does not list",
      (c) => {
        const home = (c.islands as Json[])[HOME_AT];
        home.objectives = (home.objectives as string[]).filter((id) => id !== DROPPED);
      },
      literally(`catalog.json: objectives[${DROPPED_AT}].island home-farm does not list "${DROPPED}"`),
    ],
  ])("catalog: %s", (_name, edit, field) => {
    expect(() => parseCatalog(broken(catalogJson, edit))).toThrow(field);
  });

  it("catalog: an IB code that concepts.json does not hold", () => {
    const catalog = parseCatalog(broken(catalogJson, (c) => ((objectiveAt(c, 0).ib as Json).primary = "B9.9.9")));
    expect(() => checkConceptCodes(catalog)).toThrow(/catalog\.json: objectives\[0\]\.ib\.primary "B9\.9\.9" is not in concepts\.json/);
  });

  it.each<[string, (lesson: Json) => void, RegExp]>([
    ["a walkthrough line of 0", (l) => ((l.walkthrough as Json[])[2].line = 0), /lesson\.B2\.3\.1\.json: walkthrough\[2\]\.line/],
    ["another concept's code", (l) => (l.code = "B2.3.2"), /lesson\.B2\.3\.1\.json: code must be "B2\.3\.1"/],
    ["another island", (l) => (l.island = "market-town"), /lesson\.B2\.3\.1\.json: island/],
    ["an example kind not read yet", (l) => ((l.example as Json).kind = "sql"), /lesson\.B2\.3\.1\.json: example\.kind/],
    ["four mistakes to watch out for", (l) => (l.watchOut = ["a", "b", "c", "d"]), /lesson\.B2\.3\.1\.json: watchOut must hold 1 to 3/],
  ])("lesson: %s", (_name, edit, field) => {
    expect(() => parseLesson(broken(lessonJson, edit), LESSON_FILE, "B2.3.1")).toThrow(field);
  });
});
