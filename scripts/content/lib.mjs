// Content loading and validation shared by content:gen, content:lint and content:verify (M1 step 5a;
// AGENTS.md §5.1 and §5.8). Pure Node with no JDK: Vercel builds run content:gen and have no JDK.
//
// Layout: content/islands/<island>/island.json lists the island's objectives in curriculum order, and
// an optional world.json (owned by the play lane) holds its world block. Each objective folder
// content/islands/<island>/objectives/<id>/ holds spec.json, lesson.md (a short briefing), starter/,
// solution/, variants/<name>/ and fakes/<name>/; its checks class is
// engine/src/farmbots/islands/<island id without hyphens>/<PascalCaseId>Checks.java.
//
// loadContent never throws for bad content: it returns every problem in `errors`, each prefixed with the
// file it concerns, so content:gen can refuse with all of them and content:lint can report them.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { loadIslandBrowserSteps, readKeyLock } from "./browser-steps.mjs";
import { crossStepProblems, loadIslandSteps } from "./steps.mjs";
import { readStartFields } from "./start-fields.mjs";

export { validateStep } from "./steps.mjs";

export const ISLANDS_DIR = "content/islands";
export const CHECKS_DIR = "engine/src/farmbots/islands";
export const OBJECTIVE_ID_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
export const MAX_OBJECTIVE_ID_CHARS = 64;
/** The case counts the engine accepts (Limits.MIN_CASES to MAX_CASES, rule R2); content:lint narrows them to 20-40. */
export const ENGINE_MIN_CASES = 10;
export const ENGINE_MAX_CASES = 40;
export const WRAPPERS = ["strategy-body", "none"];
export const STRATEGY_FILE = "Strategy.java";
/** What a starter or fake must fail: a check id, or "gate:<finding code>" for a Gate denial. */
export const GATE_PREFIX = "gate:";
/** The content tool's word for a program that must pass (scripts/content/tool.mjs), so never a check id. */
export const PASS = "pass";
/**
 * The fakes a structure rule needs (fix round 1 item 2), each shipped under exactly this name. The Gate lets each
 * through, since it cannot see that code never runs, so each must fail a check on the hidden cases:
 * - dead-branch: the concept's code sits in a branch that never runs, and plainer code does the work;
 * - empty-inner-loop: a loop inside a loop whose inner loop never runs, so one flat loop does the work;
 * - never-recurses: the rule's method calls itself only where that call never runs, so a loop does the work.
 */
export const REQUIRED_FAKES = {
  requiresNestedLoop: ["dead-branch", "empty-inner-loop"],
  requiresRecursion: ["dead-branch", "never-recurses"],
};
/** Every blank in a hint is exactly these 8 underscores, whatever it hides, so its length gives nothing away. */
export const HINT_BLANK = "________";
/**
 * The content passes (user ruling 2026-12-08, breadth-first). "first": the first full pass, where hidden random
 * tests decide and fakes are optional (a fake that exists must still fail its named check). "deep": the deeper
 * pass adds the anti-shortcut rules (at least 2 fakes, REQUIRED_FAKES, and every check covered by the starter or a
 * fake). content:lint and content:verify run CONTENT_PASS; tests pass a pass explicitly.
 */
export const CONTENT_PASSES = ["first", "deep"];
export const CONTENT_PASS = "first";

/** The pass, checked: one of CONTENT_PASSES, or an Error naming them (no silent default). */
export function contentPass(pass) {
  if (!CONTENT_PASSES.includes(pass)) throw new Error(`unknown content pass ${pass}; the passes are ${CONTENT_PASSES.join(" and ")}`);
  return pass;
}

const PLAYER_FILE = /^[A-Z]\w{0,40}\.java$/;
const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const IB_CODE = /^[AB][1-4]\.\d\.\d+$/;
const FEATURE_ID = /^java\.[a-z]+$/;
const IDENTIFIER = /^[A-Za-z_$][\w$]*$/;
const TYPE_NAME = /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)*(\[\])*$/;
const SYMBOL = /^[A-Za-z_$][\w$]*(\.[A-Za-z_$][\w$]*)+(#[A-Za-z_$][\w$]*)?$/;
const MAX_TITLE_CHARS = 60;

const ISLAND_KEYS = ["id", "name", "order", "goal", "hlOnly", "live", "objectives"];
// No featuresUnlocked: loadContent derives it from the unlocks before each objective (golden rule 5, fix round 1).
const SPEC_REQUIRED = ["id", "title", "ib", "wrapper", "unlocks", "caseCount", "structureRules", "roots", "hints", "starter", "fakes"];
const SPEC_OPTIONAL = ["judgesThrows", "readOnly", "goal", "farmUnlocks"];
// What a challenge's first pass opens on the player's own farm: a crop, a machine or a field size (brief 4.2 to 4.4).
const FARM_UNLOCK_ID = /^(crop:[a-z]+|machine:[a-z]+(-[a-z]+)*|field:(6x4|8x6|10x8|12x8))$/;
// The crops the plan names that the engine does not have yet (brief 4.2): their unlocks may already be filled in.
const LATER_CROPS = ["BERRY", "PETAL", "MELON", "CLOVER", "GOURD"];
// The island sign's one line (2026-12-13). The play lane measured the sign on the production build: it holds 49 to 55
// characters at 1280 x 800, the tightest width, so 48 fits every window from 1024 px wide at the default text size.
export const MAX_GOAL_CHARS = 48;
const GOAL_SENTENCE = /^[A-Z][^\r\n]*\.$/;
const IB_KEYS = ["primary", "secondary", "subskills"];
const RULE_KEYS = {
  requiresNestedLoop: [],
  requiresRecursion: ["method"],
  requiresMethod: ["method", "params", "returns", "caller"],
  forbidsSymbol: ["symbol"],
};
const CALLERS = ["player", "harness"];

/** "home-farm" -> "homefarm": the Java package under farmbots.islands that holds an island's checks. */
export function islandPackage(islandId) {
  return islandId.replaceAll("-", "");
}

/** "first-sprout" -> "FirstSproutChecks": an objective's checks class. */
export function checksClass(objectiveId) {
  return `${objectiveId.split("-").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join("")}Checks`;
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isText(value) {
  return typeof value === "string" && value.trim().length > 0;
}

/** Names in dir (dotfiles skipped), sorted; [] when dir is missing. */
function entries(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => !entry.name.startsWith("."))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
}

function readJson(root, rel, errors) {
  let text;
  try {
    text = readFileSync(join(root, rel), "utf8");
  } catch (error) {
    errors.push(`${rel}: cannot be read (${error.code ?? error.message})`);
    return undefined;
  }
  try {
    return JSON.parse(text);
  } catch (error) {
    errors.push(`${rel}: not valid JSON (${error.message})`);
    return undefined;
  }
}

function unknownKeys(value, allowed, rel, errors, what = "") {
  for (const key of Object.keys(value)) {
    if (!allowed.includes(key)) errors.push(`${rel}: unknown key "${what}${key}"`);
  }
}

function stringList(value, pattern, rel, name, errors, { unique = true } = {}) {
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string" || !pattern.test(item))) {
    errors.push(`${rel}: ${name} must be a list of strings matching ${pattern}`);
    return [];
  }
  if (unique && new Set(value).size !== value.length) errors.push(`${rel}: ${name} lists an entry twice`);
  return value;
}

/** farmUnlocks: the ids a first pass opens on the player's own farm: crop:corn, machine:row-cart, field:8x6. */
function validateFarmUnlocks(list, rel, errors) {
  if (!Array.isArray(list) || list.length === 0) {
    errors.push(`${rel}: farmUnlocks must be a non-empty list of ids such as crop:corn, machine:row-cart or field:8x6`);
    return;
  }
  const ids = new Set();
  for (const [index, id] of list.entries()) {
    const where = `${rel}: farmUnlocks[${index}]`;
    if (typeof id !== "string" || !FARM_UNLOCK_ID.test(id)) errors.push(`${where}: must be crop:<crop>, machine:<name> or field:<WxH of 6x4, 8x6, 10x8, 12x8>`);
    else if (ids.has(id)) errors.push(`${where}: ${id} is listed twice`);
    else ids.add(id);
  }
}

/** A starter's or fake's expected failure: a check id, or gate:<finding code>. */
function validFails(value) {
  if (typeof value !== "string" || value === PASS) return false;
  return value.startsWith(GATE_PREFIX) ? KEBAB.test(value.slice(GATE_PREFIX.length)) : KEBAB.test(value);
}

function validateIb(ib, rel, errors) {
  if (!isObject(ib)) {
    errors.push(`${rel}: ib must be an object {primary, secondary?, subskills}`);
    return;
  }
  unknownKeys(ib, IB_KEYS, rel, errors, "ib.");
  if (typeof ib.primary !== "string" || !IB_CODE.test(ib.primary)) errors.push(`${rel}: ib.primary must be an IB code such as B2.3.1`);
  if (ib.secondary !== undefined) stringList(ib.secondary, IB_CODE, rel, "ib.secondary", errors);
  if (!Array.isArray(ib.subskills) || ib.subskills.length === 0 || !ib.subskills.every(isText)) {
    errors.push(`${rel}: ib.subskills must list at least one subskill`);
  }
}

function validateRule(rule, index, rel, errors) {
  const where = `structureRules[${index}]`;
  if (!isObject(rule) || typeof rule.kind !== "string") {
    errors.push(`${rel}: ${where} must be an object with a kind`);
    return;
  }
  const keys = RULE_KEYS[rule.kind];
  if (!keys) {
    errors.push(`${rel}: unknown structure rule kind "${rule.kind}"`);
    return;
  }
  unknownKeys(rule, ["kind", ...keys], rel, errors, `${where}.`);
  if (keys.includes("method") && (typeof rule.method !== "string" || !IDENTIFIER.test(rule.method))) {
    errors.push(`${rel}: ${where}.method must be a Java method name`);
  }
  if (rule.kind === "forbidsSymbol" && (typeof rule.symbol !== "string" || !SYMBOL.test(rule.symbol))) {
    errors.push(`${rel}: ${where}.symbol must be pkg.Type or pkg.Type#member`);
  }
  if (rule.kind === "requiresMethod") {
    if ((rule.params === undefined) !== (rule.returns === undefined)) {
      errors.push(`${rel}: ${where} needs both params and returns, or neither`);
    }
    if (rule.params !== undefined) stringList(rule.params, TYPE_NAME, rel, `${where}.params`, errors, { unique: false });
    if (rule.returns !== undefined && (typeof rule.returns !== "string" || !TYPE_NAME.test(rule.returns))) {
      errors.push(`${rel}: ${where}.returns must be a type name such as int or int[]`);
    }
    if (rule.caller !== undefined && !CALLERS.includes(rule.caller)) errors.push(`${rel}: ${where}.caller must be "player" or "harness"`);
    if (rule.caller === "harness" && rule.params === undefined) errors.push(`${rel}: ${where}: a harness-called method needs params and returns`);
  }
}

function validateRoots(roots, rel, errors) {
  if (!Array.isArray(roots)) {
    errors.push(`${rel}: roots must be a list`);
    return;
  }
  roots.forEach((root, index) => {
    const where = `roots[${index}]`;
    if (!isObject(root)) {
      errors.push(`${rel}: ${where} must be an object {type, method, params}`);
      return;
    }
    unknownKeys(root, ["type", "method", "params"], rel, errors, `${where}.`);
    if (typeof root.type !== "string" || !IDENTIFIER.test(root.type)) errors.push(`${rel}: ${where}.type must be a class name`);
    if (typeof root.method !== "string" || !IDENTIFIER.test(root.method)) errors.push(`${rel}: ${where}.method must be a method name`);
    stringList(root.params, TYPE_NAME, rel, `${where}.params`, errors, { unique: false });
  });
}

/** Checks spec.json's shape (the schema); returns errors prefixed with rel. folder is the objective folder's name. */
export function validateSpec(spec, rel, folder) {
  const errors = [];
  if (!isObject(spec)) return [`${rel}: must be a JSON object`];
  unknownKeys(spec, [...SPEC_REQUIRED, ...SPEC_OPTIONAL], rel, errors);
  for (const key of SPEC_REQUIRED) {
    if (spec[key] === undefined) errors.push(`${rel}: missing key "${key}"`);
  }
  if (typeof spec.id !== "string" || !OBJECTIVE_ID_PATTERN.test(spec.id) || spec.id.length > MAX_OBJECTIVE_ID_CHARS) {
    errors.push(`${rel}: id must be lowercase words joined by hyphens, at most ${MAX_OBJECTIVE_ID_CHARS} characters`);
  } else if (spec.id !== folder) {
    errors.push(`${rel}: id "${spec.id}" must equal its folder name "${folder}"`);
  }
  if (!isText(spec.title) || spec.title !== spec.title.trim() || spec.title.length > MAX_TITLE_CHARS) {
    errors.push(`${rel}: title must be text of at most ${MAX_TITLE_CHARS} characters, without outer spaces`);
  }
  // Optional: what the island sign shows, such as "Plant 3 rows of wheat, then harvest them." The imperative voice,
  // no blame and reading grade 8 are checked by people (STYLE.md); here only what a machine can check.
  if (spec.goal !== undefined && !(typeof spec.goal === "string" && spec.goal.length <= MAX_GOAL_CHARS && GOAL_SENTENCE.test(spec.goal))) {
    errors.push(`${rel}: goal must be one sentence on one line of at most ${MAX_GOAL_CHARS} characters, starting with a capital letter and ending with a period`);
  }
  if (spec.ib !== undefined) validateIb(spec.ib, rel, errors);
  if (spec.wrapper !== undefined && !WRAPPERS.includes(spec.wrapper)) errors.push(`${rel}: wrapper must be "strategy-body" or "none"`);
  // content:lint's tool checks that the AllowList gates each id (fix round 1); here only the shape.
  if (spec.unlocks !== undefined) stringList(spec.unlocks, FEATURE_ID, rel, "unlocks", errors);
  if (spec.farmUnlocks !== undefined) validateFarmUnlocks(spec.farmUnlocks, rel, errors);
  if (spec.caseCount !== undefined && (!Number.isInteger(spec.caseCount) || spec.caseCount < ENGINE_MIN_CASES || spec.caseCount > ENGINE_MAX_CASES)) {
    errors.push(`${rel}: caseCount must be an integer from ${ENGINE_MIN_CASES} to ${ENGINE_MAX_CASES}`);
  }
  if (spec.structureRules !== undefined) {
    if (Array.isArray(spec.structureRules)) spec.structureRules.forEach((rule, index) => validateRule(rule, index, rel, errors));
    else errors.push(`${rel}: structureRules must be a list`);
  }
  if (spec.roots !== undefined) validateRoots(spec.roots, rel, errors);
  if (spec.judgesThrows !== undefined && typeof spec.judgesThrows !== "boolean") errors.push(`${rel}: judgesThrows must be true or false`);
  if (spec.readOnly !== undefined) stringList(spec.readOnly, PLAYER_FILE, rel, "readOnly", errors);
  if (spec.hints !== undefined && (!Array.isArray(spec.hints) || !spec.hints.every(isText))) errors.push(`${rel}: hints must be a list of texts`);
  if (spec.starter !== undefined && (!isObject(spec.starter) || Object.keys(spec.starter).join() !== "fails" || !validFails(spec.starter.fails))) {
    errors.push(`${rel}: starter must be {"fails": "<check id>"} or {"fails": "gate:<code>"}`);
  }
  if (spec.fakes !== undefined) {
    if (!Array.isArray(spec.fakes)) {
      errors.push(`${rel}: fakes must be a list`);
    } else {
      const names = new Set();
      spec.fakes.forEach((fake, index) => {
        if (!isObject(fake)) {
          errors.push(`${rel}: fakes[${index}] must be an object {name, fails, why}`);
          return;
        }
        unknownKeys(fake, ["name", "fails", "why"], rel, errors, `fakes[${index}].`);
        if (typeof fake.name !== "string" || !KEBAB.test(fake.name)) errors.push(`${rel}: fakes[${index}].name must be lowercase words joined by hyphens`);
        else if (names.has(fake.name)) errors.push(`${rel}: fakes lists ${fake.name} twice`);
        names.add(fake.name);
        if (!validFails(fake.fails)) errors.push(`${rel}: fakes[${index}].fails must be a check id or gate:<code>`);
        if (!isText(fake.why)) errors.push(`${rel}: fakes[${index}].why must say what the fake gets wrong`);
      });
    }
  }
  return errors;
}

/** The .java files of a program folder, as [{name, content}] sorted by name; problems go to errors. */
function readProgram(root, rel, wrapper, errors) {
  const dir = join(root, rel);
  if (!existsSync(dir) || !statSync(dir).isDirectory()) {
    errors.push(`${rel}/ is missing`);
    return [];
  }
  const files = [];
  for (const entry of entries(dir)) {
    if (!entry.isFile() || !PLAYER_FILE.test(entry.name)) {
      errors.push(`${rel}/${entry.name}: a program folder holds only .java files named like Strategy.java`);
      continue;
    }
    files.push({ name: entry.name, content: readFileSync(join(dir, entry.name), "utf8") });
  }
  if (files.length === 0) errors.push(`${rel}/ holds no .java file`);
  if (wrapper === "strategy-body" && (files.length !== 1 || files[0].name !== STRATEGY_FILE)) {
    errors.push(`${rel}/ must hold only ${STRATEGY_FILE} (wrapper strategy-body)`);
  }
  return files;
}

/** Named programs under rel (variants/ or fakes/): [{name, files}]. */
function readNamedPrograms(root, rel, wrapper, errors) {
  const programs = [];
  for (const entry of entries(join(root, rel))) {
    if (!entry.isDirectory() || !KEBAB.test(entry.name)) {
      errors.push(`${rel}/${entry.name}: expected a folder named with lowercase words joined by hyphens`);
      continue;
    }
    programs.push({ name: entry.name, files: readProgram(root, `${rel}/${entry.name}`, wrapper, errors) });
  }
  return programs;
}

function loadObjective(root, island, id, errors) {
  const rel = `${ISLANDS_DIR}/${island.id}/objectives/${id}`;
  const specRel = `${rel}/spec.json`;
  const spec = readJson(root, specRel, errors);
  if (spec === undefined) return undefined;
  const problems = validateSpec(spec, specRel, id);
  errors.push(...problems);
  if (problems.length > 0) return undefined;

  const lessonRel = `${rel}/lesson.md`;
  let briefing = "";
  if (existsSync(join(root, lessonRel))) briefing = readFileSync(join(root, lessonRel), "utf8");
  if (briefing.trim().length === 0) errors.push(`${lessonRel}: missing or empty (a short briefing that links to the code's lesson)`);

  const starter = readProgram(root, `${rel}/starter`, spec.wrapper, errors);
  const solution = readProgram(root, `${rel}/solution`, spec.wrapper, errors);
  const variants = readNamedPrograms(root, `${rel}/variants`, spec.wrapper, errors);
  const fakes = readNamedPrograms(root, `${rel}/fakes`, spec.wrapper, errors);
  const listed = spec.fakes.map((fake) => fake.name);
  for (const name of listed) {
    if (!fakes.some((fake) => fake.name === name)) errors.push(`${specRel}: fakes lists ${name}, but fakes/${name}/ is missing`);
  }
  for (const fake of fakes) {
    if (!listed.includes(fake.name)) errors.push(`${rel}/fakes/${fake.name}/: not listed in spec.json's fakes`);
  }
  for (const name of spec.readOnly ?? []) {
    if (!starter.some((file) => file.name === name)) errors.push(`${specRel}: readOnly names ${name}, which starter/ lacks`);
  }
  const checks = `${CHECKS_DIR}/${islandPackage(island.id)}/${checksClass(id)}.java`;
  if (!existsSync(join(root, checks))) errors.push(`${specRel}: its checks class ${checks} is missing`);
  return { id, island: island.id, islandName: island.data.name, dir: rel, spec, briefing, starter, solution, variants, fakes };
}

function validateIsland(data, rel, folder, errors) {
  if (!isObject(data)) {
    errors.push(`${rel}: must be a JSON object`);
    return false;
  }
  const before = errors.length;
  unknownKeys(data, ISLAND_KEYS, rel, errors);
  if (data.id !== folder) errors.push(`${rel}: id must equal its folder name "${folder}"`);
  if (!isText(data.name)) errors.push(`${rel}: name must be text`);
  if (!Number.isInteger(data.order) || data.order < 1) errors.push(`${rel}: order must be a whole number from 1`);
  if (!isText(data.goal)) errors.push(`${rel}: goal must be text`);
  if (typeof data.hlOnly !== "boolean") errors.push(`${rel}: hlOnly must be true or false`);
  if (typeof data.live !== "boolean") errors.push(`${rel}: live must be true or false (false until the island's go-live, which needs the user's go-ahead)`);
  stringList(data.objectives, OBJECTIVE_ID_PATTERN, rel, "objectives", errors);
  return errors.length === before;
}

/**
 * Reads content/islands/ under root. Returns {islands, objectives, errors}: islands sorted by order, each
 * {id, dir, data (island.json), world (world.json or undefined)}; objectives in curriculum order (island
 * order, then each island.json's list), each {id, island, islandName, dir, spec, briefing, starter,
 * solution, variants, fakes, featuresUnlocked}. featuresUnlocked is derived, never hand-kept (golden rule
 * 5): the features every objective before it in curriculum order unlocks, plus its own, sorted. concepts and steps
 * come from content/islands/<island>/concepts/ (scripts/content/steps.mjs, backend item U2): the concept walks and the
 * server-run (tweak, fix, write) steps. The browser-checked steps (watch, predict, fill; scripts/content/browser-steps.mjs,
 * items U3 and U4) come back as browserSteps, with the ids of listed ones that have no folder yet as pendingBrowserSteps
 * and each island's answer-key lock (or null) as keyLocks. options.requireBrowserSteps overrides BROWSER_STEPS_REQUIRED.
 */
export function loadContent(root, options = {}) {
  const errors = [];
  const islands = [];
  for (const entry of entries(join(root, ISLANDS_DIR))) {
    if (!entry.isDirectory()) continue;
    const dir = `${ISLANDS_DIR}/${entry.name}`;
    const islandRel = `${dir}/island.json`;
    const data = readJson(root, islandRel, errors);
    if (data === undefined || !validateIsland(data, islandRel, entry.name, errors)) continue;
    let world;
    if (existsSync(join(root, dir, "world.json"))) {
      world = readJson(root, `${dir}/world.json`, errors);
      if (world !== undefined && !isObject(world)) {
        errors.push(`${dir}/world.json: must be a JSON object`);
        world = undefined;
      }
    }
    const folders = entries(join(root, dir, "objectives")).filter((item) => item.isDirectory()).map((item) => item.name);
    for (const id of data.objectives) {
      if (!folders.includes(id)) errors.push(`${islandRel}: objectives lists ${id}, which has no folder`);
    }
    for (const folder of folders) {
      if (!data.objectives.includes(folder)) errors.push(`${dir}/objectives/${folder}/: not listed in island.json's objectives`);
    }
    islands.push({ id: entry.name, dir, data, world, startFields: readStartFields(root, entry.name) });
  }
  if (islands.length === 0 && errors.length === 0) {
    // An empty registry would build an engine that drills nothing: refuse it (no silent fallbacks).
    errors.push(`${ISLANDS_DIR}/: no island folders`);
  }
  islands.sort((a, b) => a.data.order - b.data.order);
  for (let i = 1; i < islands.length; i++) {
    if (islands[i].data.order === islands[i - 1].data.order) {
      errors.push(`${islands[i].dir}/island.json: order ${islands[i].data.order} is also ${islands[i - 1].id}'s`);
    }
  }

  const objectives = [];
  const seen = new Map();
  for (const island of islands) {
    for (const id of island.data.objectives) {
      if (seen.has(id)) {
        errors.push(`${island.dir}/island.json: objective ${id} is also on ${seen.get(id)}`);
        continue;
      }
      seen.set(id, island.id);
      if (!existsSync(join(root, island.dir, "objectives", id))) continue;
      const objective = loadObjective(root, island, id, errors);
      if (objective) objectives.push(objective);
    }
  }
  const unlockedBy = new Map();
  const derived = [];
  for (const objective of objectives) {
    for (const feature of objective.spec.unlocks) {
      if (unlockedBy.has(feature)) errors.push(`${objective.dir}/spec.json: unlocks ${feature}, which ${unlockedBy.get(feature)} already unlocks`);
      else unlockedBy.set(feature, objective.id);
    }
    derived.push({ ...objective, featuresUnlocked: [...unlockedBy.keys()].sort() });
  }
  const crops = readCropNames(root);
  errors.push(...farmUnlockProblems(objectives, crops));
  const concepts = [];
  const steps = [];
  const browserSteps = [];
  const pendingBrowserSteps = [];
  const keyLocks = {};
  for (const island of islands) {
    const loaded = loadIslandSteps(root, island, derived, crops, errors);
    for (const concept of loaded.concepts) {
      if (concepts.some((have) => have.code === concept.code)) errors.push(`${island.dir}/concepts/${concept.code}/: the concept is also on another island`);
      else concepts.push(concept);
    }
    steps.push(...loaded.steps);
    const browser = loadIslandBrowserSteps(root, island, derived, loaded.concepts, crops, errors, options);
    browserSteps.push(...browser.steps);
    pendingBrowserSteps.push(...browser.pending);
    keyLocks[island.id] = readKeyLock(root, island, errors);
  }
  errors.push(...crossStepProblems(steps));
  return { islands, objectives: derived, concepts, steps, browserSteps, pendingBrowserSteps, keyLocks, errors };
}

/** Across objectives: a farm unlock is opened by one objective only, and a crop must be one of farmbots.api.Crop or a later crop of the plan. */
function farmUnlockProblems(objectives, crops) {
  const problems = [];
  const owner = new Map();
  for (const objective of objectives) {
    for (const id of objective.spec.farmUnlocks ?? []) {
      if (typeof id !== "string") continue;
      const where = `${objective.dir}/spec.json`;
      if (owner.has(id)) problems.push(`${where}: farmUnlocks ${id}, which ${owner.get(id)} already opens`);
      else owner.set(id, objective.id);
      if (id.startsWith("crop:") && !crops.has(id.slice(5).toUpperCase()) && !LATER_CROPS.includes(id.slice(5).toUpperCase())) {
        problems.push(`${where}: farmUnlocks ${id} is not a crop of farmbots.api.Crop or of the plan`);
      }
    }
  }
  return problems;
}

/** The crop names (not NONE) of farmbots.api.Crop, read from its source: the crops a step's cases may plant. */
function readCropNames(root) {
  const file = join(root, "engine", "src", "farmbots", "api", "Crop.java");
  if (!existsSync(file)) return new Set();
  const source = readFileSync(file, "utf8");
  const at = source.search(/\benum\s+Crop\b/);
  const names = new Set();
  for (const match of source.slice(at < 0 ? 0 : at).matchAll(/\b([A-Z][A-Z0-9_]*)\s*\(\s*\d+\s*\)/g)) {
    if (match[1] !== "NONE") names.add(match[1]);
  }
  return names;
}
