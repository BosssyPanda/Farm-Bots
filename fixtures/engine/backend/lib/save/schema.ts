/*
 * SaveV2's strict parser (AGENTS.md §5.6): every field checked at the boundary, unknown keys refused, and a
 * fresh object built in canonical key order, so `parseSaveV2(JSON.parse(JSON.stringify(save)))` returns a
 * value equal to `save` and serialises to the same text. It returns a typed error and never throws on bad
 * input.
 */

import { OBJECTIVE_ID_PATTERN, RUN_ID_PATTERN, parseRunSubmission } from "@/fixtures/engine/backend/lib/runner/contract";
import {
  type ConceptProgress,
  type DrillProgress,
  type JsonValue,
  type ObjectiveProgress,
  type PassRecord,
  type Result,
  type SavedCode,
  type SaveV2,
  type SettingValue,
  MAX_CONCEPTS,
  MAX_DRILLS,
  MAX_OBJECTIVES,
  MAX_PASSES_PER_OBJECTIVE,
  MAX_RESEARCH,
  MAX_RESOURCES,
  MAX_SETTING_STRING_CHARS,
  MAX_SETTINGS,
  SAVE_SCHEMA,
  fail,
  ok,
} from "./types";

const HEX16 = /^[0-9a-f]{16}$/;
const CONCEPT_CODE = /^[A-Za-z0-9.]{1,16}$/;
const DRILL_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const SETTING_KEY = /^[A-Za-z0-9._:-]{1,64}$/;
const ISLAND_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const RESOURCE_ID = /^[A-Za-z0-9_-]{1,32}$/;
const MAX_JSON_DEPTH = 12;
const MAX_ISLAND_JSON_NODES = 100_000;

/** Raised inside the parser only; parseSaveV2 turns it into a typed error. */
class Invalid extends Error {
  constructor(
    readonly path: string,
    problem: string,
  ) {
    super(`${path} ${problem}`);
  }
}

function bad(path: string, problem: string): never {
  throw new Invalid(path, problem);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function exact(value: unknown, path: string, keys: ReadonlyArray<string>): Record<string, unknown> {
  if (!isRecord(value)) {
    bad(path, "is not an object");
  }
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) {
      bad(path, `has an unknown key "${key.slice(0, 40)}"`);
    }
  }
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(value, key)) {
      bad(path, `lacks the key "${key}"`);
    }
  }
  return value;
}

function int(value: unknown, path: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    bad(path, `is not an integer from ${min} to ${max}`);
  }
  return value;
}

function bool(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    bad(path, "is not a boolean");
  }
  return value;
}

function str(value: unknown, path: string, pattern: RegExp): string {
  if (typeof value !== "string" || !pattern.test(value) || value === "__proto__") {
    bad(path, "is not a valid identifier");
  }
  return value;
}

/** A map from validated keys to validated values, in input order; `__proto__` never passes a key pattern. */
function map<T>(
  value: unknown,
  path: string,
  max: number,
  keyPattern: RegExp,
  read: (entry: unknown, entryPath: string, key: string) => T,
): { [key: string]: T } {
  if (!isRecord(value)) {
    bad(path, "is not an object");
  }
  const keys = Object.keys(value);
  if (keys.length > max) {
    bad(path, `holds more than ${max} entries`);
  }
  const out: { [key: string]: T } = {};
  for (const key of keys) {
    str(key, `${path}["${key.slice(0, 40)}"] (key)`, keyPattern);
    out[key] = read(value[key], `${path}.${key}`, key);
  }
  return out;
}

function readJson(value: unknown, path: string, depth: number, budget: { nodes: number }): JsonValue {
  budget.nodes += 1;
  if (budget.nodes > MAX_ISLAND_JSON_NODES) {
    bad(path, "holds too many values");
  }
  if (depth > MAX_JSON_DEPTH) {
    bad(path, "is nested too deeply");
  }
  if (value === null || typeof value === "boolean" || typeof value === "string") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      bad(path, "is not a finite number");
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((entry, index) => readJson(entry, `${path}[${index}]`, depth + 1, budget));
  }
  if (isRecord(value)) {
    const out: { [key: string]: JsonValue } = {};
    for (const key of Object.keys(value)) {
      if (key === "__proto__") {
        bad(path, "has a forbidden key");
      }
      out[key] = readJson(value[key], `${path}.${key}`, depth + 1, budget);
    }
    return out;
  }
  return bad(path, "is not a JSON value");
}

function readPass(value: unknown, path: string): PassRecord {
  const p = exact(value, path, ["at", "codeHash", "seed", "assisted", "credited"]);
  const assisted = bool(p.assisted, `${path}.assisted`);
  const credited = bool(p.credited, `${path}.credited`);
  if (assisted && credited) {
    bad(path, "is assisted and credited");
  }
  return {
    at: int(p.at, `${path}.at`),
    codeHash: str(p.codeHash, `${path}.codeHash`, HEX16),
    seed: int(p.seed, `${path}.seed`),
    assisted,
    credited,
  };
}

function readObjective(value: unknown, path: string): ObjectiveProgress {
  const o = exact(value, path, ["status", "passes", "failedRuns", "lastRunHash", "solutionUnlocked", "assistNext"]);
  if (o.status !== "open" && o.status !== "passed") {
    bad(`${path}.status`, 'is not "open" or "passed"');
  }
  if (!Array.isArray(o.passes) || o.passes.length > MAX_PASSES_PER_OBJECTIVE) {
    bad(`${path}.passes`, `is not an array of at most ${MAX_PASSES_PER_OBJECTIVE}`);
  }
  const passes = o.passes.map((entry: unknown, index: number) => readPass(entry, `${path}.passes[${index}]`));
  const status = o.status;
  if (status === "passed" && passes.length === 0) {
    bad(`${path}.status`, "is passed without a pass");
  }
  return {
    status,
    passes,
    failedRuns: int(o.failedRuns, `${path}.failedRuns`),
    lastRunHash: o.lastRunHash === null ? null : str(o.lastRunHash, `${path}.lastRunHash`, HEX16),
    solutionUnlocked: bool(o.solutionUnlocked, `${path}.solutionUnlocked`),
    assistNext: bool(o.assistNext, `${path}.assistNext`),
  };
}

function readConcept(value: unknown, path: string): ConceptProgress {
  const c = exact(value, path, ["credits", "failStreak", "recapDue", "mastered"]);
  return {
    credits: int(c.credits, `${path}.credits`),
    failStreak: int(c.failStreak, `${path}.failStreak`),
    recapDue: bool(c.recapDue, `${path}.recapDue`),
    mastered: bool(c.mastered, `${path}.mastered`),
  };
}

function readCode(value: unknown, path: string, objectiveId: string): SavedCode {
  const c = exact(value, path, ["wrapper", "files"]);
  // The submission rules (names, count, 40 KB, valid Unicode, strategy-body shape) are the contract's.
  const checked = parseRunSubmission({ v: 2, mode: "run", objectiveId, wrapper: c.wrapper, files: c.files, save: null });
  if (!checked.ok) {
    bad(path, checked.message);
  }
  return { wrapper: checked.value.wrapper, files: checked.value.files };
}

function readDrill(value: unknown, path: string): DrillProgress {
  const d = exact(value, path, ["attempts", "correct", "solved", "lastAt"]);
  const attempts = int(d.attempts, `${path}.attempts`);
  const correct = int(d.correct, `${path}.correct`);
  if (correct > attempts) {
    bad(path, "has more correct answers than attempts");
  }
  return { attempts, correct, solved: bool(d.solved, `${path}.solved`), lastAt: int(d.lastAt, `${path}.lastAt`) };
}

function readSetting(value: unknown, path: string): SettingValue {
  if (value === null || typeof value === "boolean") {
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      bad(path, "is not a finite number");
    }
    return value;
  }
  if (typeof value === "string") {
    if (value.length > MAX_SETTING_STRING_CHARS) {
      bad(path, `is longer than ${MAX_SETTING_STRING_CHARS} characters`);
    }
    return value;
  }
  return bad(path, "is not a JSON primitive");
}

function readSave(value: unknown): SaveV2 {
  const s = exact(value, "save", ["schema", "saveId", "updatedAt", "world", "economy", "research", "progress", "code", "practice", "settings"]);
  if (s.schema !== SAVE_SCHEMA) {
    bad("save.schema", `is not ${SAVE_SCHEMA}`);
  }
  const world = exact(s.world, "save.world", ["tick", "islands"]);
  const budget = { nodes: 0 };
  const economy = exact(s.economy, "save.economy", ["resources"]);
  const research = exact(s.research, "save.research", ["completed"]);
  if (!Array.isArray(research.completed) || research.completed.length > MAX_RESEARCH) {
    bad("save.research.completed", `is not an array of at most ${MAX_RESEARCH}`);
  }
  const progress = exact(s.progress, "save.progress", ["objectives", "concepts", "current"]);
  const objectives = map(progress.objectives, "save.progress.objectives", MAX_OBJECTIVES, OBJECTIVE_ID_PATTERN, readObjective);
  return {
    schema: SAVE_SCHEMA,
    saveId: str(s.saveId, "save.saveId", RUN_ID_PATTERN),
    updatedAt: int(s.updatedAt, "save.updatedAt"),
    world: {
      tick: int(world.tick, "save.world.tick"),
      islands: map(world.islands, "save.world.islands", MAX_OBJECTIVES, ISLAND_ID, (entry, path) => readJson(entry, path, 0, budget)),
    },
    economy: {
      resources: map(economy.resources, "save.economy.resources", MAX_RESOURCES, RESOURCE_ID, (entry, path) => int(entry, path)),
    },
    research: {
      completed: research.completed.map((entry: unknown, index: number) => str(entry, `save.research.completed[${index}]`, ISLAND_ID)),
    },
    progress: {
      objectives,
      concepts: map(progress.concepts, "save.progress.concepts", MAX_CONCEPTS, CONCEPT_CODE, readConcept),
      current: progress.current === null ? null : str(progress.current, "save.progress.current", OBJECTIVE_ID_PATTERN),
    },
    code: map(s.code, "save.code", MAX_OBJECTIVES, OBJECTIVE_ID_PATTERN, (entry, path, key) => readCode(entry, path, key)),
    practice: map(s.practice, "save.practice", MAX_DRILLS, DRILL_ID, readDrill),
    settings: map(s.settings, "save.settings", MAX_SETTINGS, SETTING_KEY, readSetting),
  };
}

/** Validates an unknown value (already JSON-parsed) as a SaveV2 and returns a fresh canonical copy. */
export function parseSaveV2(value: unknown): Result<SaveV2> {
  try {
    return ok(readSave(value));
  } catch (error) {
    if (error instanceof Invalid) {
      return fail("invalid", `The save is not valid: ${error.message}.`, error.path);
    }
    return fail("invalid", "The save could not be read.");
  }
}

/** A fresh save with the empty slots and no progress. `saveId` must match `^[A-Za-z0-9_-]{1,64}$`. */
export function createEmptySave(saveId: string, now: number): SaveV2 {
  return {
    schema: SAVE_SCHEMA,
    saveId,
    updatedAt: now,
    world: { tick: 0, islands: {} },
    economy: { resources: {} },
    research: { completed: [] },
    progress: { objectives: {}, concepts: {}, current: null },
    code: {},
    practice: {},
    settings: {},
  };
}
