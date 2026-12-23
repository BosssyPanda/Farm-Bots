/**
 * A checked reader for backend's challenge catalog, lib/content/challenges.generated.json (written by
 * content:gen, gitignored): every island's challenges in island order, with each challenge's title, goal,
 * briefing, three hints, IB tag, wrapper, kind, visible test call and starter files. Founder rulings 2026-12-13:
 * after a pass, Next leads through all of an island's challenges in island order.
 *
 * Pure by design: this module never imports the JSON. A server module reads the file and passes it to
 * parseChallengeCatalog, so the catalog never ships in a client bundle; tests/ui/challenges.test.ts fails if
 * a client module (or a module a client module imports) ever imports the JSON.
 *
 * Any drift from the agreed shape throws a ChallengeCatalogError naming the field: a missing or unknown key, a
 * wrong type, a repeated id or order, a hint count other than 3, a strategy-body challenge whose starter is not
 * exactly Strategy.java. No silent fallbacks.
 */
import { GROWING_CROPS } from "@/lib/sim/crops";
import type { StartField } from "@/lib/sim/startField";
import type { IbTag, IslandId } from "@/fixtures/engine/first-pass/types";
import { isIslandId } from "@/components/world/islands/registry";
import { FixtureError, fieldReader, type FieldReader } from "./fixtureFields";

const FILE = "challenges.generated.json";
/** Contract v2 RunRequestV2.objectiveId: lowercase words joined by hyphens, at most 64 characters. */
const CHALLENGE_ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const CHALLENGE_ID_MAX_CHARS = 64;
/** An IB DP CS understanding code, such as "B2.3.1" (fixtures/engine/first-pass/types.ts IbCode). */
const IB_CODE = /^[AB][1-4]\.\d\.\d+$/;
/** Contract v2 SourceFileV2.name. */
const JAVA_FILE_NAME = /^[A-Z]\w{0,40}\.java$/;
/** Contract v2: a strategy-body run sends exactly this one file. */
const STRATEGY_FILE = "Strategy.java";
const MAX_STARTER_FILES = 12;
const HINT_COUNT = 3;
const MAX_ORDER = 1_000;
const MIN_CATALOG_VERSION = 1;
/** A Java identifier: a method or parameter name in visibleCall. */
const JAVA_IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

export const CHALLENGE_WRAPPERS = ["strategy-body", "none"] as const;
export const CHALLENGE_KINDS = ["run", "method"] as const;
export type ChallengeWrapper = (typeof CHALLENGE_WRAPPERS)[number];
/** "method": the hidden cases call the player's Strategy method (the reply's run.call is set). */
export type ChallengeKind = (typeof CHALLENGE_KINDS)[number];

export interface ChallengeStarterFile {
  readonly name: string;
  /** May be empty. */
  readonly content: string;
  /** The learner may not edit it (only later islands have such files). */
  readonly readOnly: boolean;
}

/**
 * What a method challenge's visible test calls (backend pin ed6c7bf): the method, which an engine test holds equal
 * to what the visible case really calls, and its parameter names exactly as the starter declares them, in order.
 * A run reply's run.call.args are the values in the same order.
 */
export interface ChallengeVisibleCall {
  readonly method: string;
  readonly params: readonly string[];
}

export interface Challenge {
  readonly id: string;
  readonly title: string;
  /** The one-line goal shown over the kit, or null when the challenge has none. */
  readonly goal: string | null;
  readonly briefing: string;
  readonly hints: readonly [string, string, string];
  readonly ib: IbTag;
  readonly wrapper: ChallengeWrapper;
  readonly kind: ChallengeKind;
  /** Set exactly when kind is "method"; null on a run challenge. */
  readonly visibleCall: ChallengeVisibleCall | null;
  /** The field the shown test starts on, with the crops that stand there; null on a method challenge. */
  readonly startField: StartField | null;
  readonly starter: readonly ChallengeStarterFile[];
}

export interface ChallengeIsland {
  readonly id: IslandId;
  readonly name: string;
  readonly order: number;
  /** In island order: the order Next walks. */
  readonly challenges: readonly Challenge[];
}

export interface ChallengeCatalog {
  readonly catalogVersion: number;
  /** Sorted by order. */
  readonly islands: readonly ChallengeIsland[];
}

export class ChallengeCatalogError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ChallengeCatalogError";
  }
}

const CATALOG_KEYS = ["catalogVersion", "islands"] as const;
const ISLAND_KEYS = ["id", "name", "order", "challenges"] as const;
const CHALLENGE_KEYS = ["id", "title", "goal", "briefing", "hints", "ib", "wrapper", "kind", "visibleCall", "startField", "starter"] as const;
const START_FIELD_KEYS = ["width", "height", "crops"] as const;
const START_CROP_KEYS = ["x", "y", "crop", "ripe"] as const;
const MAX_FIELD_SIDE = 64;
const VISIBLE_CALL_KEYS = ["method", "params"] as const;
const IB_KEYS = ["primary", "secondary", "subskills"] as const;
const FILE_KEYS = ["name", "content", "readOnly"] as const;

/** The record at `path`, with exactly these keys: a missing or an unknown key is drift. */
function exactRecord(read: FieldReader, value: unknown, path: string, keys: readonly string[]): Readonly<Record<string, unknown>> {
  const record = read.record(value, path);
  for (const key of keys) if (!(key in record)) read.fail(`${path}.${key}`, "is missing");
  for (const key of Object.keys(record)) if (!keys.includes(key)) read.fail(`${path}.${key}`, "is not in the agreed shape");
  return record;
}

function readStrings(read: FieldReader, value: unknown, path: string): readonly string[] {
  return read.array(value, path).map((item, index) => read.string(item, `${path}[${index}]`));
}

function readIbCode(read: FieldReader, value: unknown, path: string): string {
  const code = read.string(value, path);
  if (!IB_CODE.test(code)) read.fail(path, `"${code}" is not an IB code like B2.3.1`);
  return code;
}

function readIbTag(read: FieldReader, value: unknown, path: string): IbTag {
  const ib = exactRecord(read, value, path, IB_KEYS);
  const secondary = read.array(ib.secondary, `${path}.secondary`).map((code, index) => readIbCode(read, code, `${path}.secondary[${index}]`));
  return { primary: readIbCode(read, ib.primary, `${path}.primary`), secondary, subskills: readStrings(read, ib.subskills, `${path}.subskills`) };
}

function readStarter(read: FieldReader, value: unknown, path: string, wrapper: ChallengeWrapper): readonly ChallengeStarterFile[] {
  const files = read.array(value, path).map((item, index): ChallengeStarterFile => {
    const file = exactRecord(read, item, `${path}[${index}]`, FILE_KEYS);
    const name = read.string(file.name, `${path}[${index}].name`);
    if (!JAVA_FILE_NAME.test(name)) read.fail(`${path}[${index}].name`, `"${name}" is not a Java file name`);
    if (typeof file.content !== "string") read.fail(`${path}[${index}].content`, "must be a string");
    return { name, content: String(file.content), readOnly: read.boolean(file.readOnly, `${path}[${index}].readOnly`) };
  });
  if (files.length === 0 || files.length > MAX_STARTER_FILES) read.fail(path, `must hold 1 to ${MAX_STARTER_FILES} files, got ${files.length}`);
  failOnRepeat(read, files.map((file) => file.name), (index) => `${path}[${index}].name`);
  if (wrapper === "strategy-body" && (files.length !== 1 || files[0]?.name !== STRATEGY_FILE)) {
    read.fail(path, `a strategy-body challenge starts from exactly ${STRATEGY_FILE}`);
  }
  return files;
}

function readHints(read: FieldReader, value: unknown, path: string): readonly [string, string, string] {
  const hints = readStrings(read, value, path);
  const [first, second, third] = hints;
  if (hints.length !== HINT_COUNT || first === undefined || second === undefined || third === undefined) {
    return read.fail(path, `must hold exactly ${HINT_COUNT} hints, got ${hints.length}`);
  }
  return [first, second, third];
}

function readJavaName(read: FieldReader, value: unknown, path: string): string {
  const name = read.string(value, path);
  if (!JAVA_IDENTIFIER.test(name)) read.fail(path, `"${name}" is not a Java name`);
  return name;
}

/** A method challenge's visible call ({ method, params }); a run challenge's is null. Either the other way is drift. */
function readVisibleCall(read: FieldReader, value: unknown, path: string, kind: ChallengeKind): ChallengeVisibleCall | null {
  if (kind === "run") return value === null ? null : read.fail(path, "must be null on a run challenge");
  if (value === null) return read.fail(path, "must name the method and parameters on a method challenge");
  const call = exactRecord(read, value, path, VISIBLE_CALL_KEYS);
  const params = read.array(call.params, `${path}.params`).map((param, index) => readJavaName(read, param, `${path}.params[${index}]`));
  failOnRepeat(read, params, (index) => `${path}.params[${index}]`);
  return { method: readJavaName(read, call.method, `${path}.method`), params };
}

/** A run challenge's start field (start-fields.lock.json by way of content:gen); a method challenge's is null. */
function readStartField(read: FieldReader, value: unknown, path: string, kind: ChallengeKind): StartField | null {
  if (kind === "method") return value === null ? null : read.fail(path, "must be null on a method challenge");
  if (value === null) return read.fail(path, "must hold the shown test's field on a run challenge: run npm run content:verify");
  const field = exactRecord(read, value, path, START_FIELD_KEYS);
  const width = read.integer(field.width, `${path}.width`, 1, MAX_FIELD_SIDE);
  const height = read.integer(field.height, `${path}.height`, 1, MAX_FIELD_SIDE);
  const crops = read.array(field.crops, `${path}.crops`).map((item, index) => {
    const at = `${path}.crops[${index}]`;
    const crop = exactRecord(read, item, at, START_CROP_KEYS);
    return { x: read.integer(crop.x, `${at}.x`, 0, width - 1), y: read.integer(crop.y, `${at}.y`, 0, height - 1), crop: read.oneOf(crop.crop, GROWING_CROPS, `${at}.crop`), ripe: read.boolean(crop.ripe, `${at}.ripe`) };
  });
  return { width, height, crops };
}

function readChallenge(read: FieldReader, value: unknown, path: string): Challenge {
  const challenge = exactRecord(read, value, path, CHALLENGE_KEYS);
  const id = read.string(challenge.id, `${path}.id`);
  if (!CHALLENGE_ID.test(id) || id.length > CHALLENGE_ID_MAX_CHARS) read.fail(`${path}.id`, `"${id}" is not a lowercase hyphenated id of at most ${CHALLENGE_ID_MAX_CHARS} characters`);
  const wrapper = read.oneOf(challenge.wrapper, CHALLENGE_WRAPPERS, `${path}.wrapper`);
  const kind = read.oneOf(challenge.kind, CHALLENGE_KINDS, `${path}.kind`);
  return {
    id,
    title: read.string(challenge.title, `${path}.title`),
    goal: challenge.goal === null ? null : read.string(challenge.goal, `${path}.goal`),
    briefing: read.string(challenge.briefing, `${path}.briefing`),
    hints: readHints(read, challenge.hints, `${path}.hints`),
    ib: readIbTag(read, challenge.ib, `${path}.ib`),
    wrapper,
    kind,
    visibleCall: readVisibleCall(read, challenge.visibleCall, `${path}.visibleCall`, kind),
    startField: readStartField(read, challenge.startField, `${path}.startField`, kind),
    starter: readStarter(read, challenge.starter, `${path}.starter`, wrapper),
  };
}

function readIslandId(read: FieldReader, value: unknown, path: string): IslandId {
  const id = read.string(value, path);
  return isIslandId(id) ? id : read.fail(path, `"${id}" is not an island in the registry`);
}

function readIsland(read: FieldReader, value: unknown, path: string): ChallengeIsland {
  const island = exactRecord(read, value, path, ISLAND_KEYS);
  const id = readIslandId(read, island.id, `${path}.id`);
  const challenges = read.array(island.challenges, `${path}.challenges`).map((item, index) => readChallenge(read, item, `${path}.challenges[${index}]`));
  return { id, name: read.string(island.name, `${path}.name`), order: read.integer(island.order, `${path}.order`, 1, MAX_ORDER), challenges };
}

function failOnRepeat<T>(read: FieldReader, values: readonly T[], pathOf: (index: number) => string): void {
  const seen = new Set<T>();
  values.forEach((value, index) => {
    if (seen.has(value)) read.fail(pathOf(index), `repeats ${JSON.stringify(value)}`);
    seen.add(value);
  });
}

function readCatalog(read: FieldReader, raw: unknown): ChallengeCatalog {
  const catalog = exactRecord(read, raw, "catalog", CATALOG_KEYS);
  const islands = read.array(catalog.islands, "islands").map((item, index) => readIsland(read, item, `islands[${index}]`));
  failOnRepeat(read, islands.map((island) => island.id), (index) => `islands[${index}].id`);
  failOnRepeat(read, islands.map((island) => island.order), (index) => `islands[${index}].order`);
  const ids = islands.flatMap((island, i) => island.challenges.map((challenge, j) => ({ id: challenge.id, path: `islands[${i}].challenges[${j}].id` })));
  failOnRepeat(read, ids.map((entry) => entry.id), (index) => ids[index]?.path ?? "islands");
  const catalogVersion = read.integer(catalog.catalogVersion, "catalogVersion", MIN_CATALOG_VERSION, Number.MAX_SAFE_INTEGER);
  return { catalogVersion, islands: [...islands].sort((a, b) => a.order - b.order) };
}

/** Validates the generated catalog; throws a ChallengeCatalogError naming the field on any drift. */
export function parseChallengeCatalog(raw: unknown): ChallengeCatalog {
  try {
    return readCatalog(fieldReader(FILE), raw);
  } catch (error: unknown) {
    if (error instanceof FixtureError) throw new ChallengeCatalogError(error.message);
    throw error;
  }
}

/** The island's challenges in island order (empty for an island with none yet); an island not in the catalog throws. */
export function islandChallenges(catalog: ChallengeCatalog, islandId: IslandId): readonly Challenge[] {
  const island = catalog.islands.find((entry) => entry.id === islandId);
  if (island === undefined) throw new ChallengeCatalogError(`${FILE}: island "${islandId}" is not in the catalog`);
  return island.challenges;
}

/** The challenge after `id` in `list`, or null after the last; an id not in the list throws. */
export function nextChallenge(list: readonly Challenge[], id: string): Challenge | null {
  const index = list.findIndex((challenge) => challenge.id === id);
  if (index < 0) throw new ChallengeCatalogError(`${FILE}: challenge "${id}" is not in this list`);
  return list[index + 1] ?? null;
}
