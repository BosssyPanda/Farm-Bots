/**
 * The loop's content accessor (brief-ui-w3a step 1): objectives, concept titles and lessons, all
 * FIXTURE until the integration PR bundles lib/content (catalog.json, concepts.json and the one lesson
 * so far, lesson.B2.3.1.json). Validated once, on first use: a broken fixture throws naming the field,
 * never falls back. The catalog and concept parsers live in catalog.ts and concepts.ts; the lesson
 * parser is the only one here.
 */
import lessonB231Json from "@/fixtures/engine/first-pass/lesson.B2.3.1.json";
import type { CatalogObjective, IbCode, IslandId, Lesson, LessonExample, WalkStep } from "@/fixtures/engine/first-pass/types";
import { OBJECTIVE_WRAPPERS, catalogData, readPlayerFile, type CatalogData } from "./catalog";
import { getConcept, hasConcept } from "./concepts";
import { fieldReader, type FieldReader } from "./fixtureFields";

export { conceptTitle } from "./concepts";

/** Every lesson fixture by IB code; a concept missing here has no lesson yet. */
const LESSON_FILES: Readonly<Record<IbCode, { readonly file: string; readonly raw: unknown }>> = {
  "B2.3.1": { file: "lesson.B2.3.1.json", raw: lessonB231Json },
};

const EXAMPLE_KINDS = ["java", "sql", "gates"] as const;
const MAX_WATCH_OUTS = 3;
const MAX_LINE = Number.MAX_SAFE_INTEGER;

function readStringList(read: FieldReader, value: unknown, path: string): readonly string[] {
  return read.array(value, path).map((item, index) => read.string(item, `${path}[${index}]`));
}

function readExample(read: FieldReader, value: unknown, path: string): LessonExample {
  const example = read.record(value, path);
  const kind = read.oneOf(example.kind, EXAMPLE_KINDS, `${path}.kind`);
  if (kind !== "java") read.fail(`${path}.kind`, `"${kind}" examples arrive with the breadth pass; only java is read today`);
  const files = read.array(example.files, `${path}.files`).map((file, index) => readPlayerFile(read, file, `${path}.files[${index}]`));
  if (files.length === 0) read.fail(`${path}.files`, "must hold at least one file");
  return {
    kind: "java",
    wrapper: read.oneOf(example.wrapper, OBJECTIVE_WRAPPERS, `${path}.wrapper`),
    files,
    output: example.output === null ? null : read.string(example.output, `${path}.output`),
  };
}

function readWalkStep(read: FieldReader, value: unknown, path: string): WalkStep {
  const step = read.record(value, path);
  const base = { line: read.integer(step.line, `${path}.line`, 1, MAX_LINE), text: read.string(step.text, `${path}.text`) };
  if (step.values === undefined) return base;
  const values = Object.entries(read.record(step.values, `${path}.values`));
  return { ...base, values: Object.fromEntries(values.map(([name, shown]) => [name, read.string(shown, `${path}.values.${name}`)])) };
}

/** Validates one lesson fixture filed under `code`: it must carry that code and its concept's island. */
export function parseLesson(raw: unknown, file: string, code: IbCode): Lesson {
  const read = fieldReader(file);
  const lesson = read.record(raw, "lesson");
  if (read.string(lesson.code, "code") !== code) read.fail("code", `must be "${code}", the code the file is filed under`);
  const watchOut = readStringList(read, lesson.watchOut, "watchOut");
  if (watchOut.length < 1 || watchOut.length > MAX_WATCH_OUTS) {
    read.fail("watchOut", `must hold 1 to ${MAX_WATCH_OUTS} mistakes, got ${watchOut.length}`);
  }
  return {
    code,
    island: read.oneOf(lesson.island, [getConcept(code).island], "island"),
    title: read.string(lesson.title, "title"),
    whyHere: read.string(lesson.whyHere, "whyHere"),
    explain: read.string(lesson.explain, "explain"),
    example: readExample(read, lesson.example, "example"),
    walkthrough: read.array(lesson.walkthrough, "walkthrough").map((step, index) => readWalkStep(read, step, `walkthrough[${index}]`)),
    watchOut,
  };
}

/** Every IB code an objective names must be a concept in concepts.json. */
export function checkConceptCodes(catalog: CatalogData): void {
  const read = fieldReader("catalog.json");
  [...catalog.objectives.values()].forEach((objective, index) => {
    const path = `objectives[${index}].ib`;
    if (!hasConcept(objective.ib.primary)) read.fail(`${path}.primary`, `"${objective.ib.primary}" is not in concepts.json`);
    objective.ib.secondary.forEach((code, at) => {
      if (!hasConcept(code)) read.fail(`${path}.secondary[${at}]`, `"${code}" is not in concepts.json`);
    });
  });
}

interface Content {
  readonly catalog: CatalogData;
  readonly lessons: ReadonlyMap<IbCode, Lesson>;
}

let content: Content | null = null;

function loaded(): Content {
  if (content === null) {
    const catalog = catalogData();
    checkConceptCodes(catalog);
    const lessons = Object.entries(LESSON_FILES).map(([code, { file, raw }]) => [code, parseLesson(raw, file, code)] as const);
    content = { catalog, lessons: new Map(lessons) };
  }
  return content;
}

/** The objective with this id; throws a RangeError for an id the catalog does not hold. */
export function getObjective(id: string): CatalogObjective {
  const objective = loaded().catalog.objectives.get(id);
  if (objective === undefined) throw new RangeError(`the catalog has no objective "${id}"`);
  return objective;
}

/** The island's objectives in curriculum order; throws a RangeError for an island the catalog does not hold. */
export function objectivesFor(islandId: IslandId): readonly CatalogObjective[] {
  const ids = loaded().catalog.islandObjectives.get(islandId);
  if (ids === undefined) throw new RangeError(`the catalog has no island "${islandId}"`);
  return ids.map((id) => getObjective(id));
}

/** The concept's lesson, or null while it has none yet; throws a RangeError for an unknown IB code. */
export function lessonFor(code: IbCode): Lesson | null {
  getConcept(code);
  return loaded().lessons.get(code) ?? null;
}

/** The concept a challenge teaches: the catalog objective's ib.primary. */
export function challengeConcept(objectiveId: string): IbCode {
  return getObjective(objectiveId).ib.primary;
}
