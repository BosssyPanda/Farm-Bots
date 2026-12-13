/**
 * The real catalog copy (fixtures/engine/first-pass/catalog.json, FIXTURE until the
 * integration PR bundles lib/content's catalog), validated once on first use: the 9
 * islands in unlock order (CatalogIsland.order 1-9), each island's objective ids in
 * curriculum order, and every objective. A broken fixture throws naming the field.
 * Cross-file checks (IB codes against concepts.json) live in content.ts.
 */
import catalogJson from "@/fixtures/engine/first-pass/catalog.json";
import type { CatalogObjective, IbTag, IslandId, PlayerFile } from "@/fixtures/engine/first-pass/types";
import { fieldReader, type FieldReader } from "./fixtureFields";

const FILE = "catalog.json";
const ISLAND_ID = /^[a-z]+(-[a-z]+)*$/;
/** Contract v2 RunRequestV2.objectiveId: lowercase words joined by hyphens, at most 64 characters. */
const OBJECTIVE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const OBJECTIVE_ID_MAX_CHARS = 64;
/** Contract v2 SourceFileV2.name. */
const JAVA_FILE_NAME = /^[A-Z]\w{0,40}\.java$/;
/** Contract v2: a strategy-body run sends exactly this one file. */
const STRATEGY_FILE = "Strategy.java";
const MAX_FILES = 12;
/** Contract v2 Wrapper: how the files become a program. */
export const OBJECTIVE_WRAPPERS = ["strategy-body", "none"] as const;
const RUNTIMES = ["java", "sql", "gates"] as const;
/** types.ts CatalogObjective.caseCount: 20-40 hidden cases per run. */
const MIN_CASES = 20;
const MAX_CASES = 40;
const HINT_COUNT = 3;

export interface CatalogData {
  /** The island ids in unlock order. */
  readonly islandOrder: readonly IslandId[];
  /** Each island's objective ids, in curriculum order. */
  readonly islandObjectives: ReadonlyMap<IslandId, readonly string[]>;
  /** Every objective by id, in file order. */
  readonly objectives: ReadonlyMap<string, CatalogObjective>;
}

interface IslandEntry {
  /** Where the island sits in the file, for error paths. */
  readonly index: number;
  readonly id: IslandId;
  readonly order: number;
  readonly objectives: readonly string[];
}

function failOnRepeat<T>(read: FieldReader, values: readonly T[], path: (index: number) => string): void {
  values.forEach((value, index) => {
    if (values.indexOf(value) !== index) read.fail(path(index), `repeats ${JSON.stringify(value)}`);
  });
}

function readStrings(read: FieldReader, value: unknown, path: string): readonly string[] {
  return read.array(value, path).map((item, index) => read.string(item, `${path}[${index}]`));
}

function readIslands(read: FieldReader, raw: unknown): readonly IslandEntry[] {
  const islands = read.array(read.record(raw, "catalog").islands, "islands");
  const entries = islands.map((value, index): IslandEntry => {
    const island = read.record(value, `islands[${index}]`);
    const id = read.string(island.id, `islands[${index}].id`);
    if (!ISLAND_ID.test(id)) read.fail(`islands[${index}].id`, `"${id}" is not a kebab-case id`);
    return {
      index,
      id: id as IslandId,
      order: read.integer(island.order, `islands[${index}].order`, 1, islands.length),
      objectives: readStrings(read, island.objectives, `islands[${index}].objectives`),
    };
  });
  failOnRepeat(read, entries.map((entry) => entry.order), (index) => `islands[${index}].order`);
  failOnRepeat(read, entries.map((entry) => entry.id), (index) => `islands[${index}].id`);
  return [...entries].sort((a, b) => a.order - b.order);
}

/**
 * Validates the catalog's islands (unique kebab-case ids, orders exactly 1 to n)
 * and returns the ids in unlock order. The catalog is where IslandId comes from
 * (backend's content:gen writes both), so an id that passes is an IslandId.
 */
export function parseIslandOrder(raw: unknown): readonly IslandId[] {
  return readIslands(fieldReader(FILE), raw).map((entry) => entry.id);
}

function readIbTag(read: FieldReader, value: unknown, path: string): IbTag {
  const ib = read.record(value, path);
  return {
    primary: read.string(ib.primary, `${path}.primary`),
    secondary: readStrings(read, ib.secondary, `${path}.secondary`),
    subskills: readStrings(read, ib.subskills, `${path}.subskills`),
  };
}

/** One editor file: a Java file name, its text (may be empty) and whether the learner may edit it. */
export function readPlayerFile(read: FieldReader, value: unknown, path: string): PlayerFile {
  const file = read.record(value, path);
  const name = read.string(file.name, `${path}.name`);
  if (!JAVA_FILE_NAME.test(name)) read.fail(`${path}.name`, `"${name}" is not a Java file name`);
  if (typeof file.content !== "string") read.fail(`${path}.content`, "must be a string");
  return { name, content: file.content as string, readOnly: read.boolean(file.readOnly, `${path}.readOnly`) };
}

function readStarter(read: FieldReader, value: unknown, path: string, wrapper: CatalogObjective["wrapper"]): readonly PlayerFile[] {
  const files = read.array(value, path).map((file, index) => readPlayerFile(read, file, `${path}[${index}]`));
  if (files.length < 1 || files.length > MAX_FILES) read.fail(path, `must hold 1 to ${MAX_FILES} files, got ${files.length}`);
  failOnRepeat(read, files.map((file) => file.name), (index) => `${path}[${index}].name`);
  if (wrapper === "strategy-body" && (files.length !== 1 || files[0].name !== STRATEGY_FILE)) {
    read.fail(path, `must be exactly one ${STRATEGY_FILE} for a strategy-body objective`);
  }
  return files;
}

function readHints(read: FieldReader, value: unknown, path: string): CatalogObjective["hints"] {
  const hints = readStrings(read, value, path);
  if (hints.length !== HINT_COUNT) read.fail(path, `must hold exactly ${HINT_COUNT} hints, got ${hints.length}`);
  return [hints[0], hints[1], hints[2]];
}

function readObjective(read: FieldReader, value: unknown, path: string, order: readonly IslandId[]): CatalogObjective {
  const objective = read.record(value, path);
  const id = read.string(objective.id, `${path}.id`);
  if (!OBJECTIVE_ID.test(id) || id.length > OBJECTIVE_ID_MAX_CHARS) read.fail(`${path}.id`, `"${id}" is not an objective id`);
  const wrapper = read.oneOf(objective.wrapper, OBJECTIVE_WRAPPERS, `${path}.wrapper`);
  return {
    id,
    island: read.oneOf(objective.island, order, `${path}.island`),
    title: read.string(objective.title, `${path}.title`),
    goal: objective.goal === null ? null : read.string(objective.goal, `${path}.goal`),
    ib: readIbTag(read, objective.ib, `${path}.ib`),
    wrapper,
    featuresUnlocked: readStrings(read, objective.featuresUnlocked, `${path}.featuresUnlocked`),
    unlocks: readStrings(read, objective.unlocks, `${path}.unlocks`),
    caseCount: read.integer(objective.caseCount, `${path}.caseCount`, MIN_CASES, MAX_CASES),
    briefing: read.string(objective.briefing, `${path}.briefing`),
    hints: readHints(read, objective.hints, `${path}.hints`),
    starter: readStarter(read, objective.starter, `${path}.starter`, wrapper),
    ...(objective.runtime === undefined ? {} : { runtime: read.oneOf(objective.runtime, RUNTIMES, `${path}.runtime`) }),
  };
}

/** Each island lists exactly its own objectives, and every objective is listed once. */
function checkIslandLists(read: FieldReader, islands: readonly IslandEntry[], objectives: readonly CatalogObjective[]): void {
  const listed = new Set<string>();
  for (const island of islands) {
    const at = `islands[${island.index}].objectives`;
    island.objectives.forEach((id, index) => {
      const objective = objectives.find((candidate) => candidate.id === id);
      if (objective === undefined) read.fail(`${at}[${index}]`, `"${id}" is not an objective`);
      else if (objective.island !== island.id) read.fail(`${at}[${index}]`, `"${id}" belongs to ${objective.island}`);
      if (listed.has(id)) read.fail(`${at}[${index}]`, `lists "${id}" a second time`);
      listed.add(id);
    });
  }
  objectives.forEach((objective, index) => {
    if (!listed.has(objective.id)) read.fail(`objectives[${index}].island`, `${objective.island} does not list "${objective.id}"`);
  });
}

/** Validates the whole catalog: islands, objectives and the links between them. */
export function parseCatalog(raw: unknown): CatalogData {
  const read = fieldReader(FILE);
  const islands = readIslands(read, raw);
  const islandOrder = islands.map((entry) => entry.id);
  const list = read.array(read.record(raw, "catalog").objectives, "objectives");
  const objectives = list.map((value, index) => readObjective(read, value, `objectives[${index}]`, islandOrder));
  failOnRepeat(read, objectives.map((objective) => objective.id), (index) => `objectives[${index}].id`);
  checkIslandLists(read, islands, objectives);
  return {
    islandOrder,
    islandObjectives: new Map(islands.map((entry) => [entry.id, entry.objectives])),
    objectives: new Map(objectives.map((objective) => [objective.id, objective])),
  };
}

let catalog: CatalogData | null = null;

/** The validated catalog (validated on the first call, then cached). */
export function catalogData(): CatalogData {
  catalog ??= parseCatalog(catalogJson);
  return catalog;
}

/** The 9 island ids in unlock order, validated on first use. */
export function catalogIslandOrder(): readonly IslandId[] {
  return catalogData().islandOrder;
}
