/**
 * Island world fields (content/islands/<id>/world.json) and the generated island registry (CLAUDE.md
 * rule 5). Plain JavaScript without imports, so the app (through registry.ts) and the Node generator
 * (scripts/world/registry.mjs) run exactly the same checks. Types: worldFields.d.mts.
 *
 * Every check throws a typed error naming the file and the field; nothing falls back.
 */

export const WORLD_FIELDS_VERSION = 1;
export const REGISTRY_VERSION = 1;
export const SUPPORTED_CATALOG_VERSION = 1;
export const GENERATED_BY = "scripts/world/registry.mjs (npm run world:registry); do not edit by hand";

/** The generator's inputs and output, relative to the repo root: the only place the catalog path lives. */
export const REGISTRY_INPUTS = Object.freeze({
  catalog: "fixtures/engine/first-pass/catalog.json",
  worldDir: "content/islands",
  worldFile: "world.json",
  output: "components/world/islands/registry.generated.json",
});

/**
 * An island's look (founder ruling 2026-12-12, "Locked, 'coming soon'"). "placeholder": today's stand-in
 * primitives, for testing mechanics only. It changes to "approved" only after the founder approves that
 * island's real look at the end of the island build order (approved brief, island built alone as its own
 * page, founder looks at it live); only then is the island playable.
 */
export const ISLAND_LOOKS = Object.freeze(["placeholder", "approved"]);
/** Per island in the registry: "coming-soon" until its look is approved, then "playable". */
export const ISLAND_AVAILABILITIES = Object.freeze(["coming-soon", "playable"]);

/** What a look means for the player: only an approved look is playable. */
export function availabilityOf(look) {
  return look === "approved" ? "playable" : "coming-soon";
}

const ROOT_FIELD = "(root)";
const DEFAULT_WORLD_FILE = "world.json";
const WORLD_KEYS = ["v", "id", "look", "anchor", "radius", "model", "mapProxy", "approach", "music", "unlock"];
const ANCHOR_KEYS = ["x", "z"];
const POINT_KEYS = ["x", "y", "z"];
const CATALOG_ISLAND_KEYS = ["id", "name", "order", "goal", "hlOnly", "objectives"];
const REGISTRY_KEYS = ["registryVersion", "generatedBy", "catalog", "catalogVersion", "islands"];
const ISLAND_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** A world.json, catalog or registry value that breaks the schema: `<file>: <field> <problem>`. */
export class IslandWorldError extends Error {
  constructor(file, field, problem) {
    super(`${file}: ${field} ${problem}`);
    this.name = "IslandWorldError";
    this.file = file;
    this.field = field;
  }
}

/** Inputs that are valid one by one but do not join: id sets that differ, a repeated id or order. */
export class IslandRegistryError extends Error {
  constructor(message) {
    super(message);
    this.name = "IslandRegistryError";
  }
}

function describe(value) {
  if (value === null) return "null";
  if (Array.isArray(value)) return "an array";
  if (typeof value === "object") return "an object";
  if (typeof value === "string") return JSON.stringify(value);
  return String(value);
}

const fieldPath = (at, key) => (at === "" ? key : `${at}.${key}`);

function objectAt(value, file, field) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new IslandWorldError(file, field, `must be an object, got ${describe(value)}`);
  }
  return value;
}

function checkKeys(record, keys, file, at) {
  for (const key of Object.keys(record)) {
    if (!keys.includes(key)) throw new IslandWorldError(file, fieldPath(at, key), "is not a known field");
  }
  for (const key of keys) {
    if (!Object.hasOwn(record, key)) throw new IslandWorldError(file, fieldPath(at, key), "is missing");
  }
}

function finite(value, file, field) {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new IslandWorldError(file, field, `must be a finite number, got ${describe(value)}`);
  }
  return value;
}

function text(value, file, field) {
  if (typeof value !== "string" || value.length === 0) {
    throw new IslandWorldError(file, field, `must be a non-empty string, got ${describe(value)}`);
  }
  return value;
}

function islandId(value, file, field) {
  if (typeof value !== "string" || !ISLAND_ID_PATTERN.test(value)) {
    throw new IslandWorldError(file, field, `must be a lowercase kebab-case island id, got ${describe(value)}`);
  }
  return value;
}

function optionalKey(value, file, field) {
  if (value === null || (typeof value === "string" && value.length > 0)) return value;
  throw new IslandWorldError(file, field, `must be a non-empty string or null, got ${describe(value)}`);
}

function oneOf(value, choices, file, field) {
  if (!choices.includes(value)) {
    throw new IslandWorldError(file, field, `must be one of ${choices.map((choice) => JSON.stringify(choice)).join(", ")}, got ${describe(value)}`);
  }
  return value;
}

function listAt(value, file, field) {
  if (!Array.isArray(value)) throw new IslandWorldError(file, field, `must be an array, got ${describe(value)}`);
  return value;
}

function parsePoint(value, keys, file, at) {
  const record = objectAt(value, file, at);
  checkKeys(record, keys, file, at);
  return Object.freeze(Object.fromEntries(keys.map((key) => [key, finite(record[key], file, fieldPath(at, key))])));
}

/** Validates one world.json value (or a registry entry's `world`, with `at` naming its path). */
export function parseIslandWorld(value, file = DEFAULT_WORLD_FILE, at = "") {
  const record = objectAt(value, file, at === "" ? ROOT_FIELD : at);
  checkKeys(record, WORLD_KEYS, file, at);
  if (record.v !== WORLD_FIELDS_VERSION) {
    throw new IslandWorldError(file, fieldPath(at, "v"), `must be ${WORLD_FIELDS_VERSION}, got ${describe(record.v)}`);
  }
  const radius = finite(record.radius, file, fieldPath(at, "radius"));
  if (radius <= 0) throw new IslandWorldError(file, fieldPath(at, "radius"), `must be above 0, got ${describe(radius)}`);
  const approach = listAt(record.approach, file, fieldPath(at, "approach"));
  return Object.freeze({
    v: WORLD_FIELDS_VERSION,
    id: islandId(record.id, file, fieldPath(at, "id")),
    look: oneOf(record.look, ISLAND_LOOKS, file, fieldPath(at, "look")),
    anchor: parsePoint(record.anchor, ANCHOR_KEYS, file, fieldPath(at, "anchor")),
    radius,
    model: optionalKey(record.model, file, fieldPath(at, "model")),
    mapProxy: optionalKey(record.mapProxy, file, fieldPath(at, "mapProxy")),
    approach: Object.freeze(approach.map((point, index) => parsePoint(point, POINT_KEYS, file, `${fieldPath(at, "approach")}[${index}]`))),
    music: optionalKey(record.music, file, fieldPath(at, "music")),
    unlock: optionalKey(record.unlock, file, fieldPath(at, "unlock")),
  });
}

/** One catalog island, strictly: a key the registry does not know fails loudly instead of being dropped. */
function parseCatalogIsland(value, file, at, extraKeys = []) {
  const island = objectAt(value, file, at);
  checkKeys(island, [...CATALOG_ISLAND_KEYS, ...extraKeys], file, at);
  if (!Number.isInteger(island.order) || island.order < 1) {
    throw new IslandWorldError(file, `${at}.order`, `must be a whole number from 1, got ${describe(island.order)}`);
  }
  if (typeof island.hlOnly !== "boolean") throw new IslandWorldError(file, `${at}.hlOnly`, `must be true or false, got ${describe(island.hlOnly)}`);
  const objectives = listAt(island.objectives, file, `${at}.objectives`);
  return Object.freeze({
    id: islandId(island.id, file, `${at}.id`),
    name: text(island.name, file, `${at}.name`),
    order: island.order,
    goal: text(island.goal, file, `${at}.goal`),
    hlOnly: island.hlOnly,
    objectives: Object.freeze(objectives.map((objective, index) => text(objective, file, `${at}.objectives[${index}]`))),
  });
}

function catalogVersion(value, file, field) {
  if (value !== SUPPORTED_CATALOG_VERSION) {
    throw new IslandWorldError(file, field, `must be ${SUPPORTED_CATALOG_VERSION}, got ${describe(value)}`);
  }
  return value;
}

/** The catalog's `islands`; the catalog's other sections (objectives, features, crops) are not read here. */
export function parseCatalogIslands(value, file) {
  const catalog = objectAt(value, file, ROOT_FIELD);
  catalogVersion(catalog.catalogVersion, file, "catalogVersion");
  const islands = listAt(catalog.islands, file, "islands");
  return Object.freeze(islands.map((island, index) => parseCatalogIsland(island, file, `islands[${index}]`)));
}

function repeated(values) {
  return [...new Set(values.filter((value, index) => values.indexOf(value) !== index))];
}

function checkUnique(islands, source) {
  const [twiceId] = repeated(islands.map((island) => island.id));
  if (twiceId !== undefined) throw new IslandRegistryError(`${source} lists island ${twiceId} twice`);
  const [twiceOrder] = repeated(islands.map((island) => island.order));
  if (twiceOrder === undefined) return;
  const ids = islands.filter((island) => island.order === twiceOrder).map((island) => island.id).sort();
  throw new IslandRegistryError(`unlock order ${twiceOrder} is used twice: ${ids.join(", ")}`);
}

const listOrNone = (ids) => (ids.length === 0 ? "none" : [...ids].sort().join(", "));

/**
 * Joins world fields with catalog islands by id. The two id sets must be equal; the result is in unlock
 * order, and each island carries its availability, from its look.
 */
export function joinIslands(worlds, islands) {
  checkUnique(islands, "the catalog");
  const [twiceWorld] = repeated(worlds.map((world) => world.id));
  if (twiceWorld !== undefined) throw new IslandRegistryError(`island ${twiceWorld} has two world.json files`);
  const worldIds = worlds.map((world) => world.id);
  const catalogIds = islands.map((island) => island.id);
  const worldOnly = worldIds.filter((id) => !catalogIds.includes(id));
  const catalogOnly = catalogIds.filter((id) => !worldIds.includes(id));
  if (worldOnly.length > 0 || catalogOnly.length > 0) {
    throw new IslandRegistryError(
      `island ids differ: world.json without a catalog island: ${listOrNone(worldOnly)}; catalog islands without a world.json: ${listOrNone(catalogOnly)}`,
    );
  }
  const sorted = [...islands].sort((a, b) => a.order - b.order);
  return Object.freeze(
    sorted.map((island) => {
      const world = worlds.find((candidate) => candidate.id === island.id);
      return Object.freeze({ ...island, availability: availabilityOf(world.look), world });
    }),
  );
}

/** The generator's pure core: parsed, checked and joined, ready for renderRegistry. */
export function buildRegistry(inputs) {
  const worlds = inputs.worldFiles.map(({ file, folder, value }) => {
    const world = parseIslandWorld(value, file);
    if (world.id !== folder) {
      throw new IslandWorldError(file, "id", `must match its folder ${JSON.stringify(folder)}, got ${JSON.stringify(world.id)}`);
    }
    return world;
  });
  const { file, value } = inputs.catalogFile;
  const islands = parseCatalogIslands(value, file);
  return Object.freeze({
    registryVersion: REGISTRY_VERSION,
    generatedBy: GENERATED_BY,
    catalog: file,
    catalogVersion: SUPPORTED_CATALOG_VERSION,
    islands: joinIslands(worlds, islands),
  });
}

/** The committed file's exact text (the drift test compares bytes). */
export function renderRegistry(registry) {
  return `${JSON.stringify(registry, null, 2)}\n`;
}

function parseRegistryIsland(value, file, at) {
  const island = parseCatalogIsland(value, file, at, ["availability", "world"]);
  const world = parseIslandWorld(value.world, file, `${at}.world`);
  if (world.id !== island.id) {
    throw new IslandWorldError(file, `${at}.world.id`, `must match the island id ${JSON.stringify(island.id)}, got ${JSON.stringify(world.id)}`);
  }
  const availability = oneOf(value.availability, ISLAND_AVAILABILITIES, file, `${at}.availability`);
  const expected = availabilityOf(world.look);
  if (availability !== expected) {
    throw new IslandWorldError(file, `${at}.availability`, `must be ${JSON.stringify(expected)} for the look ${JSON.stringify(world.look)}, got ${JSON.stringify(availability)}`);
  }
  return Object.freeze({ ...island, availability, world });
}

/** Validates the generated registry as the app loads it. */
export function parseRegistry(value, file) {
  const record = objectAt(value, file, ROOT_FIELD);
  checkKeys(record, REGISTRY_KEYS, file, "");
  if (record.registryVersion !== REGISTRY_VERSION) {
    throw new IslandWorldError(file, "registryVersion", `must be ${REGISTRY_VERSION}, got ${describe(record.registryVersion)}`);
  }
  if (record.generatedBy !== GENERATED_BY) throw new IslandWorldError(file, "generatedBy", `must be ${JSON.stringify(GENERATED_BY)}`);
  const islands = listAt(record.islands, file, "islands").map((entry, index) => parseRegistryIsland(entry, file, `islands[${index}]`));
  checkUnique(islands, file);
  islands.forEach((island, index) => {
    if (index > 0 && island.order < islands[index - 1].order) {
      throw new IslandWorldError(file, `islands[${index}].order`, "must not come before the previous island's order");
    }
  });
  return Object.freeze({
    registryVersion: REGISTRY_VERSION,
    generatedBy: GENERATED_BY,
    catalog: text(record.catalog, file, "catalog"),
    catalogVersion: catalogVersion(record.catalogVersion, file, "catalogVersion"),
    islands: Object.freeze(islands),
  });
}
