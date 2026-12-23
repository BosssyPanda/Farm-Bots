#!/usr/bin/env node
// content:gen (M1 step 5a; AGENTS.md §5.1, §5.8; golden rule 5: generated registries, no hand-kept
// shared lists). Pure Node, no JDK: Vercel builds have none.
//
// From content/islands/ it writes four gitignored files, byte-identical for the same content:
// - engine/src/farmbots/content/ContentIndex.java: every objective's spec data with its checks class,
//   the feature registry for FeatureSet.of (feature id -> unlocking objective's id and title, island name), the crop
//   grow ticks it read, and CATALOG_HASH, the SHA-256 of the catalog below;
// - lib/content/catalog.generated.json: the islands (island.json plus world.json, merged as data when
//   present), the objectives (title, goal line or null, IB tag, wrapper, features, case count, briefing, hints, starter
//   files with read-only flags; never solutions or fakes), the server-run steps (ids and content hashes), the
//   concept walks, the feature registry, the crop grow ticks, the editor API catalog and a reserved, empty
//   research list;
// - lib/content/registry.generated.json: the slim registry the client's game logic imports (buildRegistry);
// - lib/content/challenges.generated.json: the challenge list play's screens read on the server, each challenge
//   with its kind, "run" or "method" (buildChallenges).
// Lesson steps (backend item U2, docs/design/u2-step-runs.md) add three more outputs: StepIndex.java (one compact
// JSON constant per server-run step: what the engine needs to run it), the slim registry's `steps` (each concept's
// step ids in walk order, which feeds `stepsOf`) and lib/content/steps/<island>.generated.json (what the browser
// shows for each written step of an island that has any: the server-run steps and, from items U3 and U4, the
// browser-checked ones (watch, predict, fill), which have no StepIndex entry and no catalog entry).
//
// One source of truth for grow ticks: farmbots.api.Crop (Java) -> the catalog and ContentIndex. The
// engine's tests compare ContentIndex.cropGrowTicks() with Crop.values(), so a parser slip fails there.
// The API catalog comes from the farmbots.api sources: each type's and method's signature and Javadoc.
//
// Usage: npm run content:gen [-- --check] [-- --root <dir>]. --check writes nothing and exits 1 when
// any output is missing or differs from what the content generates. engine:build runs the generator
// itself, so the jar always holds the ContentIndex of the content it was built from.

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { checksClass, islandPackage, loadContent } from "./lib.mjs";
import { browserStepClientBody } from "./browser-steps.mjs";
import { renderSqlPractice, sqlIslands, sqlOutputs } from "./sql.mjs";
import { lessonTexts } from "./lesson-text.mjs";
import { SERVER_KINDS, stepCatalogEntry, stepClientBody, stepEnginePayload } from "./steps.mjs";

export { loadContent };

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const INDEX_PATH = "engine/src/farmbots/content/ContentIndex.java";
export const CATALOG_PATH = "lib/content/catalog.generated.json";
export const REGISTRY_PATH = "lib/content/registry.generated.json";
export const CHALLENGES_PATH = "lib/content/challenges.generated.json";
/** The hints a challenge screen shows, one at a time. */
const CHALLENGE_HINTS = 3;
export const STEP_INDEX_PATH = "engine/src/farmbots/content/StepIndex.java";
export const STEP_BODIES_DIR = "lib/content/steps";
/** The practice questions (not part of the lesson), loaded only when a practice starts. */
export const PRACTICE_DIR = "lib/content/practice";
export const LESSON_TEXT_DIR = "lib/content/lessons";
export const API_DIR = "engine/src/farmbots/api";
export const CROP_FILE = `${API_DIR}/Crop.java`;
export const CATALOG_VERSION = 1;
const HASH_PREFIX_CHARS = 16;

/** The content's problems, one per line, as one error. */
export class ContentError extends Error {
  constructor(problems) {
    super(`content:gen: the content has ${problems.length} problem${problems.length === 1 ? "" : "s"}:\n  ${problems.join("\n  ")}`);
    this.name = "ContentError";
    this.problems = problems;
  }
}

function sha256(text) {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** A Javadoc comment's text on one line: no leading stars, no block tags, {@code x} and {@link #x()} as plain text. */
export function docText(comment) {
  const lines = comment.split("\n").map((line) => line.replace(/^\s*\*?\s?/, ""));
  const tag = lines.findIndex((line) => line.trimStart().startsWith("@"));
  return (tag < 0 ? lines : lines.slice(0, tag))
    .join(" ")
    .replace(/\{@(?:code|literal)\s+([^}]*)\}/g, "$1")
    .replace(/\{@link(?:plain)?\s+#?([^}\s]*)[^}]*\}/g, (_match, target) => target.replace("#", "."))
    .replace(/<\/?p>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function squash(text) {
  return text.replace(/\s+/g, " ").trim();
}

/** The enum constants at the start of an enum body, with their argument text: [{name, args}]. */
function enumConstants(body, rel) {
  const start = body.indexOf("{");
  let depth = 0;
  let end = start + 1;
  for (; end < body.length; end++) {
    const char = body[end];
    if (char === "(") depth++;
    else if (char === ")") depth--;
    else if (depth === 0 && (char === ";" || char === "}")) break;
  }
  const constants = [];
  let current = "";
  depth = 0;
  for (const char of body.slice(start + 1, end)) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (char === "," && depth === 0) {
      constants.push(current);
      current = "";
    } else {
      current += char;
    }
  }
  constants.push(current);
  return constants
    .map((text) => text.replace(/\/\*[\s\S]*?\*\//g, "").trim())
    .filter((text) => text.length > 0)
    .map((text) => {
      const match = /^([A-Z][A-Z0-9_]*)\s*(?:\(([^)]*)\))?$/.exec(text);
      if (!match) throw new Error(`content:gen: ${rel}: cannot read the enum constant "${text}"`);
      return { name: match[1], args: match[2] === undefined ? [] : match[2].split(",").map((arg) => arg.trim()) };
    });
}

/** A Javadoc comment that cannot run past its own end into the next comment. */
const JAVADOC = String.raw`\/\*\*((?:(?!\*\/)[\s\S])*)\*\/`;

/** One farmbots.api source as an API catalog entry: {type, kind, doc, constants?, methods[{name, signature, doc}]}. */
export function parseApiType(source, rel) {
  const declaration = new RegExp(`${JAVADOC}\\s*public\\s+(?:final\\s+)?(interface|enum|class)\\s+(\\w+)[^{]*`).exec(source);
  if (!declaration) throw new Error(`content:gen: ${rel}: no documented public type`);
  const [, typeDoc, kind, type] = declaration;
  const body = source.slice(declaration.index + declaration[0].length);
  const methods = [];
  const method = new RegExp(`${JAVADOC}\\s*(?:public\\s+)?(?:default\\s+|static\\s+)?([\\w<>[\\],.? ]+?)\\s+(\\w+)\\s*\\(([^)]*)\\)\\s*[;{]`, "g");
  for (const match of body.matchAll(method)) {
    methods.push({ name: match[3], signature: `${squash(match[2])} ${match[3]}(${squash(match[4])})`, doc: docText(match[1]) });
  }
  const entry = { type, kind, doc: docText(typeDoc) };
  if (kind === "enum") entry.constants = enumConstants(body, rel).map((constant) => constant.name);
  entry.methods = methods;
  return entry;
}

/** The editor API catalog: every farmbots.api type, sorted by file name. */
export function parseApi(root) {
  const dir = join(root, API_DIR);
  return readdirSync(dir)
    .filter((name) => name.endsWith(".java"))
    .sort()
    .map((name) => parseApiType(readFileSync(join(dir, name), "utf8"), `${API_DIR}/${name}`));
}

/** Crop.java's constants and grow ticks, in declaration order: [{id, growTicks}]. */
export function parseCropGrowTicks(root) {
  const source = readFileSync(join(root, CROP_FILE), "utf8");
  const declaration = /public\s+enum\s+Crop\b/.exec(source);
  if (!declaration) throw new Error(`content:gen: ${CROP_FILE}: no public enum Crop`);
  return enumConstants(source.slice(declaration.index), CROP_FILE).map(({ name, args }) => {
    if (args.length !== 1 || !/^\d+$/.test(args[0])) {
      throw new Error(`content:gen: ${CROP_FILE}: ${name} must give its grow ticks as one whole number`);
    }
    return { id: name, growTicks: Number(args[0]) };
  });
}

function islandEntry(island) {
  const { id, name, order, goal, hlOnly, live, objectives } = island.data;
  const entry = { id, name, order, goal, hlOnly, live, objectives: [...objectives] };
  if (island.world !== undefined) entry.world = island.world;
  return entry;
}

function objectiveEntry(objective) {
  const { spec } = objective;
  const readOnly = spec.readOnly ?? [];
  return {
    id: spec.id,
    island: objective.island,
    title: spec.title,
    // The island sign's line; null when the spec has none (the screen then shows the briefing's first sentence).
    goal: spec.goal ?? null,
    ib: { primary: spec.ib.primary, secondary: [...(spec.ib.secondary ?? [])], subskills: [...spec.ib.subskills] },
    wrapper: spec.wrapper,
    featuresUnlocked: [...objective.featuresUnlocked],
    unlocks: [...spec.unlocks].sort(),
    farmUnlocks: [...(spec.farmUnlocks ?? [])].sort(),
    caseCount: spec.caseCount,
    briefing: objective.briefing,
    hints: [...spec.hints],
    starter: objective.starter.map((file) => ({ name: file.name, content: file.content, readOnly: readOnly.includes(file.name) })),
  };
}

/** The feature registry: each feature an objective unlocks, in curriculum order, with that objective's title for the Gate's message. */
function featureEntries(content) {
  const features = [];
  for (const objective of content.objectives) {
    for (const feature of [...objective.spec.unlocks].sort()) {
      features.push({ id: feature, objective: objective.id, title: objective.spec.title, island: objective.island, islandName: objective.islandName });
    }
  }
  return features;
}

/**
 * What each objective's first pass opens on the player's own farm: the id, the objective, and the phrase a locked line names
 * ("Valve Check", or "Fast Market on Market Town" when the challenge is not on Home Farm).
 */
export function farmUnlockEntries(content) {
  const entries = [];
  for (const objective of content.objectives) {
    for (const id of [...(objective.spec.farmUnlocks ?? [])].sort()) {
      const where = objective.island === "home-farm" ? "" : ` on ${objective.islandName}`;
      entries.push({ id, objective: objective.id, challenge: `${objective.spec.title}${where}` });
    }
  }
  return entries;
}

/** The catalog object, keys in a fixed order. */
export function buildCatalog(root, content) {
  return {
    catalogVersion: CATALOG_VERSION,
    islands: content.islands.map(islandEntry),
    objectives: content.objectives.map(objectiveEntry),
    steps: content.steps.map(stepCatalogEntry),
    concepts: content.concepts.map((concept) => ({ code: concept.code, island: concept.island, steps: [...concept.steps] })),
    features: featureEntries(content),
    farmUnlocks: farmUnlockEntries(content),
    crops: parseCropGrowTicks(root),
    api: parseApi(root),
    research: [],
  };
}

/**
 * The slim registry the client's game logic imports (universe brief v2, item U1): only what the island gate,
 * the concept registry and the unlock grants read, so lesson text and briefings stay out of the client bundle.
 * Derived from the catalog, so it cannot drift from it.
 */
export function buildRegistry(catalog) {
  return {
    registryVersion: 1,
    islands: catalog.islands.map(({ id, order, live, objectives }) => ({ id, order, live, objectives: [...objectives] })),
    objectives: catalog.objectives.map(({ id, island, ib, unlocks, farmUnlocks }) => ({
      id,
      island,
      ib: { primary: ib.primary, secondary: [...ib.secondary] },
      unlocks: [...unlocks],
      farmUnlocks: [...farmUnlocks],
    })),
    steps: Object.fromEntries(catalog.concepts.map((concept) => [concept.code, [...concept.steps]])),
  };
}

/**
 * The challenge list play's screens read on the server (founder ruling 2026-12-13, "More challenges in a row"): every
 * island in order with only its id, name and order, and its challenges in island.json order with what a challenge
 * screen shows. kind is "method" when the spec declares a method the harness calls (a HARNESS requiresMethod rule: no
 * drone frames, no ticks), else "run"; the engine's content tests check that this rule and the cases' call agree. A
 * method challenge's visibleCall names the method its visible test calls and that method's parameter names; null for run. A run
 * challenge's startField is the field its visible test starts on, with the crops that stand there (start-fields.lock.json); null for method.
 * Derived from the catalog, so it cannot drift from it. Throws ContentError for a challenge without its 3 hints.
 */
export function buildChallenges(catalog, content) {
  const startFields = new Map(content.islands.map((island) => [island.id, island.startFields ?? {}]));
  const specs = new Map(content.objectives.map((objective) => [objective.id, objective.spec]));
  const objectives = new Map(catalog.objectives.map((objective) => [objective.id, objective]));
  const problems = catalog.objectives
    .filter((objective) => objective.hints.length !== CHALLENGE_HINTS)
    .map((objective) => `${objective.id}: ${objective.hints.length} hints; a challenge screen shows ${CHALLENGE_HINTS}`);
  if (problems.length > 0) throw new ContentError(problems);
  return {
    catalogVersion: catalog.catalogVersion,
    islands: catalog.islands.map((island) => ({
      id: island.id,
      name: island.name,
      order: island.order,
      challenges: island.objectives.map((id) => challengeEntry(objectives.get(id), specs.get(id), startFields.get(island.id)?.[id] ?? null)),
    })),
  };
}

function challengeEntry(objective, spec, startField) {
  const harnessRules = spec.structureRules.filter((rule) => rule.kind === "requiresMethod" && rule.caller === "harness");
  return {
    id: objective.id,
    title: objective.title,
    goal: objective.goal,
    briefing: objective.briefing,
    hints: [...objective.hints],
    ib: { primary: objective.ib.primary, secondary: [...objective.ib.secondary], subskills: [...objective.ib.subskills] },
    wrapper: objective.wrapper,
    kind: harnessRules.length > 0 ? "method" : "run",
    visibleCall: harnessRules.length > 0 ? visibleCall(objective, harnessRules[0]) : null,
    startField: harnessRules.length > 0 ? null : startField,
    starter: objective.starter.map(({ name, content, readOnly }) => ({ name, content, readOnly })),
  };
}

/**
 * The method the visible test calls and its parameter names, for the results board before any run (play lane's
 * request, 2026-12-13): {method, params}. The visible case calls the first method the spec's HARNESS requiresMethod
 * rules declare (the engine's content tests hold every objective to it); the names come from that method's declaration
 * in the starter files, comments removed, whose parameter types must be the rule's. Throws ContentError otherwise.
 */
function visibleCall(objective, rule) {
  const source = objective.starter
    .map((file) => file.content)
    .join("\n")
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/\/\/[^\n]*/g, " ");
  const returns = rule.returns.replace(/\[\]/g, "\\s*\\[\\s*\\]");
  const found = [];
  for (const match of source.matchAll(new RegExp(`\\b${returns}\\s+${rule.method}\\s*\\(([^)]*)\\)`, "g"))) {
    const params = match[1].trim() === "" ? [] : match[1].split(",").map((param) => param.trim());
    const names = params.map((param) => /([A-Za-z_]\w*)$/.exec(param)?.[1] ?? "");
    const types = params.map((param, i) => param.slice(0, param.length - names[i].length).replace(/\s+/g, ""));
    if (names.every((name) => name !== "") && types.join(",") === rule.params.join(",")) {
      return { method: rule.method, params: names };
    }
    found.push(`${rule.method}(${match[1].trim()})`);
  }
  const seen = found.length > 0 ? `; it declares ${found.join(" and ")}` : "";
  throw new ContentError([
    `${objective.id}: the starter must declare ${rule.returns} ${rule.method}(${rule.params.join(", ")}), the method the visible test calls${seen}`,
  ]);
}

export function renderCatalog(catalog) {
  return `${JSON.stringify(catalog, null, 2)}\n`;
}

/**
 * The hash ContentIndex.java carries (CATALOG_HASH), which the engineHash covers: SHA-256 of the catalog rendered
 * without each island's `live` flag (M1 step 8). The flag is a release lock that only the run API reads, never the
 * engine, so flipping an island live changes neither ContentIndex.java nor the engineHash.
 */
export function engineCatalogHash(catalog) {
  const islands = catalog.islands.map((island) => Object.fromEntries(Object.entries(island).filter(([key]) => key !== "live")));
  return sha256(renderCatalog({ ...catalog, islands }));
}

/** A Java string literal (ids, names and symbols are validated, so JSON's escapes are Java's). */
function javaString(value) {
  return JSON.stringify(value);
}

function javaList(items) {
  return `List.of(${items.join(", ")})`;
}

function javaRule(rule) {
  switch (rule.kind) {
    case "requiresNestedLoop":
      return "StructureRules.requiresNestedLoop()";
    case "requiresRecursion":
      return `StructureRules.requiresRecursion(${javaString(rule.method)})`;
    case "forbidsSymbol":
      return `StructureRules.forbidsSymbol(${javaString(rule.symbol)})`;
    case "requiresMethod": {
      if (rule.params === undefined) return `StructureRules.requiresMethod(${javaString(rule.method)})`;
      const caller = rule.caller === "harness" ? ", StructureRules.Caller.HARNESS" : "";
      return `StructureRules.requiresMethod(${javaString(rule.method)}, ${javaList(rule.params.map(javaString))}, ${javaString(rule.returns)}${caller})`;
    }
    default:
      throw new Error(`content:gen: no Java form for the structure rule kind ${rule.kind}`);
  }
}

function javaObjective(objective) {
  const { spec } = objective;
  const features = `Set.of(${objective.featuresUnlocked.map(javaString).join(", ")})`;
  const rules = javaList(spec.structureRules.map(javaRule));
  const roots = javaList(
    spec.roots.map((root) => `new StructureRules.Root(${javaString(root.type)}, ${javaString(root.method)}, ${javaList(root.params.map(javaString))})`),
  );
  const checks = `new farmbots.islands.${islandPackage(objective.island)}.${checksClass(spec.id)}()`;
  return `                new ContentObjective(${javaString(spec.id)}, ${javaString(objective.island)}, ${spec.caseCount}, ${features}, ${rules}, ${roots}, `
    + `${spec.judgesThrows === true},\n                        ${checks})`;
}

/** ContentIndex.java for the content, the crops it read and the catalog's hash. */
export function renderContentIndex(content, crops, catalogHash) {
  const objectives = content.objectives.map(javaObjective);
  const features = featureEntries(content).map(
    (feature) => `                Map.entry(${javaString(feature.id)}, new FeatureSet.Unlock(${javaString(feature.objective)}, ${javaString(feature.title)}, `
      + `${javaString(feature.islandName)}))`,
  );
  const farmChallenges = farmUnlockEntries(content).map((entry) => `                Map.entry(${javaString(entry.id)}, ${javaString(entry.challenge)})`);
  const starters = content.objectives.map(
    (objective) => `            case ${javaString(objective.spec.id)}:\n                return new String[] {${objective.starter.map((file) => `${javaString(file.name)}, ${javaString(file.content)}`).join(", ")}};`,
  );
  return `// Generated by scripts/content/gen.mjs from content/islands/: do not edit. Run npm run content:gen.
package farmbots.content;

import farmbots.verify.FeatureSet;
import farmbots.verify.StructureRules;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * The content registry content:gen generates (M1 step 5; AGENTS.md §5.1): every objective's spec data with
 * its checks class, in curriculum order; the feature registry for FeatureSet.of (each feature id to the
 * objective and island that unlock it); and the crop grow ticks content:gen read from farmbots.api.Crop.
 * CATALOG_HASH is the SHA-256 of the lib/content/catalog.generated.json written in the same run, so the jar
 * names the catalog it matches (Main --version prints it as contentHash).
 */
public final class ContentIndex {
    /** SHA-256 (hex) of lib/content/catalog.generated.json from the same content:gen run. */
    public static final String CATALOG_HASH = ${javaString(catalogHash)};

    private ContentIndex() {
    }

    /** Every objective in curriculum order: islands by their order, then each island.json's list. */
    public static List<ContentObjective> objectives() {
        return List.of(${objectives.length === 0 ? "" : `\n${objectives.join(",\n")}`});
    }

    /** Each feature id an objective unlocks, with that objective's id and title and its island's name. */
    public static Map<String, FeatureSet.Unlock> features() {
        return Map.ofEntries(${features.length === 0 ? "" : `\n${features.join(",\n")}`});
    }

    /** Each farm unlock id (crop:corn, machine:row-cart, field:8x6) to the challenge that opens it, for the locked line. */
    public static Map<String, String> farmChallenges() {
        return Map.ofEntries(${farmChallenges.length === 0 ? "" : `\n${farmChallenges.join(",\n")}`});
    }

    /**
     * The code an objective gives the player: file name, text, file name, text, ... (the starter). Autocorrect never
     * touches a line that is the same as one of these (user pick 2026-12-23); null for an id this registry does not hold.
     */
    public static String[] starter(String id) {
        switch (id) {
${starters.join("\n")}${starters.length === 0 ? "" : "\n"}            default:
                return null;
        }
    }

    /** The crops of farmbots.api.Crop in declaration order, as content:gen read them. */
    public static List<String> cropNames() {
        return ${javaList(crops.map((crop) => javaString(crop.id)))};
    }

    /** Each crop's grow ticks, in cropNames() order, as content:gen read them from Crop.java. */
    public static List<Integer> cropGrowTicks() {
        return ${javaList(crops.map((crop) => String(crop.growTicks)))};
    }
}
`;
}

/** StepIndex.java: one JSON constant per server-run step, looked up by id (no resource file: the engineHash covers it). */
export function renderStepIndex(content) {
  const payloads = content.steps.map((step) => JSON.stringify(stepEnginePayload(step)));
  const constants = payloads.map((json, index) => `    private static final String STEP_${index} = ${javaString(json)};`);
  const cases = content.steps.map((step, index) => `            case ${javaString(step.id)}:\n                return STEP_${index};`);
  return `// Generated by scripts/content/gen.mjs from content/islands/: do not edit. Run npm run content:gen.
package farmbots.content;

import java.util.List;

/**
 * The server-run lesson steps content:gen generates (backend item U2; docs/design/u2-step-runs.md): each step's
 * compact JSON (its id, kind, wrapper, features, comparison rules, case recipe, scaffold with its edit region and
 * reference program), looked up by step id, such as B2.3.1/tweak. The engine's step command parses the one it
 * needs; the generated source is part of the engineHash.
 */
public final class StepIndex {
${constants.join("\n")}${constants.length === 0 ? "" : "\n"}
    private StepIndex() {
    }

    /** Every server-run step id, in curriculum order. */
    public static List<String> ids() {
        return ${javaList(content.steps.map((step) => javaString(step.id)))};
    }

    /** The step's JSON, or null for an id this registry does not hold. */
    public static String json(String id) {
        switch (id) {
${cases.join("\n")}${cases.length === 0 ? "" : "\n"}            default:
                return null;
        }
    }
}
`;
}

/**
 * The browser's step bodies, one file per island that has any written step: {path: text}. Every step is here, each
 * concept's in walk order: the server-run ones (tweak, fix, write) as stepClientBody gives them, the browser-checked
 * ones (watch, predict, fill; scripts/content/browser-steps.mjs) with their answer key from the island's
 * step-keys.lock.json, or null until the engine half of U3 and U4 has made one. A listed step with no folder yet is absent.
 */
export function renderStepBodies(content) {
  const files = {};
  for (const island of content.islands) {
    const written = new Map([...content.steps, ...(content.browserSteps ?? [])].filter((step) => step.island === island.id).map((step) => [step.id, step]));
    if (written.size === 0) continue;
    const lock = content.keyLocks?.[island.id] ?? null;
    const bodies = [];
    for (const concept of content.concepts.filter((item) => item.island === island.id)) {
      for (const id of concept.steps) {
        const step = written.get(id);
        if (step !== undefined) bodies.push(SERVER_KINDS.includes(step.kind) ? stepClientBody(step) : browserStepClientBody(step, lock));
      }
    }
    files[`${STEP_BODIES_DIR}/${island.id}.generated.json`] = renderCatalog({ island: island.id, steps: bodies });
  }
  return files;
}

/**
 * The practice questions, one file per island that has any (lib/content/practice/<island>.generated.json, loaded only when a practice
 * starts, never with the lesson) and index.generated.json ({<IB code>: {island, practice: [step ids]}}, the small list the rules read).
 * Same bodies as the lesson's browser steps, keys included. The lesson's own files never hold them.
 */
export function renderPracticeBodies(content, root = ROOT) {
  const files = {};
  const index = {};
  for (const island of content.islands) {
    const written = new Map((content.browserSteps ?? []).filter((step) => step.island === island.id && step.practice === true).map((step) => [step.id, step]));
    if (written.size === 0) continue;
    const lock = content.keyLocks?.[island.id] ?? null;
    const bodies = [];
    for (const concept of content.concepts.filter((item) => item.island === island.id)) {
      const ids = (concept.practice ?? []).filter((id) => written.has(id));
      if (ids.length === 0) continue;
      index[concept.code] = { island: island.id, practice: ids };
      for (const id of ids) bodies.push(browserStepClientBody(written.get(id), lock));
    }
    files[`${PRACTICE_DIR}/${island.id}.generated.json`] = renderCatalog({ island: island.id, steps: bodies });
  }
  // The database topics' practice questions: their bodies live in sql-<island>.generated.json, their index entries join the same index.
  for (const island of sqlIslands(root)) {
    const sql = renderSqlPractice(root, island);
    Object.assign(index, sql.index);
    if (sql.text !== null) files[`${PRACTICE_DIR}/sql-${island}.generated.json`] = sql.text;
  }
  // The lesson names practice shows (the title of a topic's own "Bossy explains" card, lib/ui/cards/<island>.json): one small file, code to title.
  const titles = {};
  const cardsDir = join(root, "lib", "ui", "cards");
  if (existsSync(cardsDir)) {
    for (const name of readdirSync(cardsDir).filter((file) => file.endsWith(".json")).sort()) {
      for (const card of JSON.parse(readFileSync(join(cardsDir, name), "utf8"))) {
        if (typeof card.topic === "string" && typeof card.title === "string" && titles[card.topic] === undefined) titles[card.topic] = card.title;
      }
    }
  }
  if (Object.keys(titles).length > 0 && Object.keys(index).length > 0) files[`${PRACTICE_DIR}/titles.generated.json`] = renderCatalog(Object.fromEntries(Object.entries(titles).sort(([x], [y]) => (x < y ? -1 : 1))));
  if (Object.keys(index).length > 0) files[`${PRACTICE_DIR}/index.generated.json`] = renderCatalog(Object.fromEntries(Object.entries(index).sort(([a], [b]) => (a < b ? -1 : 1))));
  return files;
}

/**
 * The long lesson texts for the lesson card's "Full lesson" tab: one file per island that has any (lib/content/lessons/<island>.generated.json:
 * {island, lessons: {<IB code>: {title, blocks}}, tasks: {<objective id>: {title, blocks}}}, which the game loads only when a card opens) and index.generated.json ({lessons: {<IB code>: <island>}, tasks: {<objective id>: <island>}}),
 * the small list that tells the card at once whether a topic has a text. scripts/content/lesson-text.mjs holds the block shapes.
 */
export function renderLessonTexts(root, content) {
  const texts = lessonTexts(root, content.islands.map((island) => island.id));
  const files = {};
  const index = { lessons: {}, tasks: {} };
  for (const [island, { lessons, tasks }] of Object.entries(texts)) {
    files[`${LESSON_TEXT_DIR}/${island}.generated.json`] = renderCatalog({ island, lessons, tasks });
    for (const code of Object.keys(lessons)) index.lessons[code] = island;
    for (const id of Object.keys(tasks)) index.tasks[id] = island;
  }
  files[`${LESSON_TEXT_DIR}/index.generated.json`] = renderCatalog(index);
  return files;
}

function sameText(file, text) {
  return existsSync(file) && readFileSync(file, "utf8") === text;
}

/** Writes beside the target under a dotfile name, then renames: a reader never sees half a file. */
function writeAtomic(file, text) {
  mkdirSync(dirname(file), { recursive: true });
  const temp = join(dirname(file), `.${basename(file)}.${process.pid}.tmp`);
  try {
    writeFileSync(temp, text);
    renameSync(temp, file);
  } finally {
    rmSync(temp, { force: true });
  }
}

/**
 * Generates every output for the content under root. Writes only what changed (never with check: true,
 * which throws when any output is stale). Returns {changed, catalogHash}; changed lists the paths written.
 * Throws ContentError, naming every problem, when the content breaks the schema.
 */
export function generateContent({ root = ROOT, check = false } = {}) {
  const content = loadContent(root);
  if (content.errors.length > 0) throw new ContentError(content.errors);
  const catalog = buildCatalog(root, content);
  const catalogText = renderCatalog(catalog);
  const catalogHash = engineCatalogHash(catalog);
  const indexText = renderContentIndex(content, parseCropGrowTicks(root), catalogHash);
  const bodies = renderStepBodies(content);
  const lessons = renderLessonTexts(root, content);
  const practice = renderPracticeBodies(content, root);
  const outputs = [
    [INDEX_PATH, indexText],
    [CATALOG_PATH, catalogText],
    [REGISTRY_PATH, renderCatalog(buildRegistry(catalog))],
    [CHALLENGES_PATH, renderCatalog(buildChallenges(catalog, content))],
    [STEP_INDEX_PATH, renderStepIndex(content)],
    ...Object.entries(bodies),
    ...Object.entries(lessons),
    ...Object.entries(practice),
    // SQL concepts live apart from the Java content (scripts/content/sql.mjs) and add only their own files.
    ...sqlOutputs(root),
  ];
  const stale = outputs.filter(([rel, text]) => !sameText(join(root, rel), text));
  // A body file for an island that no longer has steps is stale too: it would serve steps the registry lacks.
  const orphans = existsSync(join(root, STEP_BODIES_DIR))
    ? readdirSync(join(root, STEP_BODIES_DIR))
        .filter((name) => name.endsWith(".generated.json") && !(`${STEP_BODIES_DIR}/${name}` in bodies))
        .map((name) => `${STEP_BODIES_DIR}/${name}`)
    : [];
  const lessonOrphans = existsSync(join(root, LESSON_TEXT_DIR))
    ? readdirSync(join(root, LESSON_TEXT_DIR))
        .filter((name) => name.endsWith(".generated.json") && !(`${LESSON_TEXT_DIR}/${name}` in lessons))
        .map((name) => `${LESSON_TEXT_DIR}/${name}`)
    : [];
  const practiceOrphans = existsSync(join(root, PRACTICE_DIR))
    ? readdirSync(join(root, PRACTICE_DIR))
        .filter((name) => name.endsWith(".generated.json") && !(`${PRACTICE_DIR}/${name}` in practice))
        .map((name) => `${PRACTICE_DIR}/${name}`)
    : [];
  orphans.push(...lessonOrphans, ...practiceOrphans);
  if (check) {
    const problems = [...stale.map(([rel]) => rel), ...orphans];
    if (problems.length > 0) throw new Error(problems.map((rel) => `content:gen: ${rel} is stale: run npm run content:gen`).join("\n"));
    return { changed: [], catalogHash };
  }
  for (const [rel, text] of stale) writeAtomic(join(root, rel), text);
  for (const rel of orphans) rmSync(join(root, rel), { force: true });
  return { changed: stale.map(([rel]) => rel), catalogHash };
}

function main(argv) {
  let root = ROOT;
  let check = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--check") check = true;
    else if (argv[i] === "--root" && argv[i + 1]) root = resolve(argv[++i]);
    else {
      console.error(`content:gen: unknown argument ${argv[i]}; usage: gen.mjs [--check] [--root <dir>]`);
      process.exit(1);
    }
  }
  try {
    const result = generateContent({ root, check });
    const hash = result.catalogHash.slice(0, HASH_PREFIX_CHARS);
    if (check) console.log(`content:gen: up to date (catalog ${hash})`);
    else if (result.changed.length === 0) console.log(`content:gen: up to date (catalog ${hash})`);
    else console.log(`content:gen: ${result.changed.length} file${result.changed.length === 1 ? "" : "s"} written (catalog ${hash})`);
  } catch (error) {
    console.error(error.message);
    process.exit(1);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2));
}
