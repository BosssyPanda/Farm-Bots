/*
 * The schema 2 parser, kept only as the 2-to-3 migration's input check (lib/save/storage.ts, MIGRATIONS[2]):
 * every field checked, unknown keys refused. Nothing writes schema 2 any more.
 */

import { OBJECTIVE_ID_PATTERN, RUN_ID_PATTERN } from "@/lib/runner/contract";
import {
  CONCEPT_CODE,
  DRILL_ID,
  SETTING_KEY,
  Invalid,
  bad,
  exact,
  int,
  isRecord,
  map,
  readCode,
  readConcept,
  readDrill,
  readObjective,
  readSetting,
  str,
} from "./parseKit";
import {
  type JsonValue,
  type Result,
  type SaveV2,
  MAX_CONCEPTS,
  MAX_DRILLS,
  MAX_OBJECTIVES,
  MAX_RESEARCH,
  MAX_RESOURCES,
  MAX_SETTINGS,
  SAVE_SCHEMA_V2,
  fail,
  ok,
} from "./types";

const ISLAND_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
const RESOURCE_ID = /^[A-Za-z0-9_-]{1,32}$/;
const MAX_JSON_DEPTH = 12;
const MAX_ISLAND_JSON_NODES = 100_000;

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

function readSaveV2(value: unknown): SaveV2 {
  const s = exact(value, "save", ["schema", "saveId", "updatedAt", "world", "economy", "research", "progress", "code", "practice", "settings"]);
  if (s.schema !== SAVE_SCHEMA_V2) {
    bad("save.schema", `is not ${SAVE_SCHEMA_V2}`);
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
    schema: 2,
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

/** Validates an unknown value (already JSON-parsed) as a schema 2 save and returns a fresh canonical copy. */
export function parseSaveV2(value: unknown): Result<SaveV2> {
  try {
    return ok(readSaveV2(value));
  } catch (error) {
    if (error instanceof Invalid) {
      return fail("invalid", `The save is not valid: ${error.message}.`, error.path);
    }
    return fail("invalid", "The save could not be read.");
  }
}

