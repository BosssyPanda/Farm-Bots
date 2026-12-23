/*
 * The strict parser's building blocks (AGENTS.md §5.6): every field checked at the boundary, unknown keys
 * refused. Shared by the schema 3 parser (schema.ts) and the schema 2 parser kept for the migration
 * (schemaV2.ts). A fresh object is built in canonical key order by the callers.
 */

import { parseRunSubmission } from "@/lib/runner/contract";
import type { ConceptProgress, DrillProgress, ObjectiveProgress, PassRecord, SavedCode, SettingValue } from "./types";
import { MAX_PASSES_PER_OBJECTIVE, MAX_SETTING_STRING_CHARS, SQL_CODE_FILE } from "./types";

export const HEX16 = /^[0-9a-f]{16}$/;
export const CONCEPT_CODE = /^[A-Za-z0-9.]{1,16}$/;
export const DRILL_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
export const SETTING_KEY = /^[A-Za-z0-9._:-]{1,64}$/;

/** Raised inside the parser only; the parsers turn it into a typed error. */
export class Invalid extends Error {
  constructor(
    readonly path: string,
    problem: string,
  ) {
    super(`${path} ${problem}`);
  }
}

export function bad(path: string, problem: string): never {
  throw new Invalid(path, problem);
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function exact(value: unknown, path: string, keys: ReadonlyArray<string>): Record<string, unknown> {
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

export function int(value: unknown, path: string, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) {
    bad(path, `is not an integer from ${min} to ${max}`);
  }
  return value;
}

export function bool(value: unknown, path: string): boolean {
  if (typeof value !== "boolean") {
    bad(path, "is not a boolean");
  }
  return value;
}

export function str(value: unknown, path: string, pattern: RegExp): string {
  if (typeof value !== "string" || !pattern.test(value) || value === "__proto__") {
    bad(path, "is not a valid identifier");
  }
  return value;
}

/** A map from validated keys to validated values, in input order; `__proto__` never passes a key pattern. */
export function map<T>(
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

export function readPass(value: unknown, path: string): PassRecord {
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

export function readObjective(value: unknown, path: string): ObjectiveProgress {
  // A save written before notRightRuns existed has none: its player's not-right runs were at least their failed runs.
  const old = isRecord(value) && !Object.prototype.hasOwnProperty.call(value, "notRightRuns");
  const o = exact(old ? { ...value, notRightRuns: value.failedRuns } : value, path, ["status", "passes", "failedRuns", "notRightRuns", "lastRunHash", "solutionUnlocked", "assistNext"]);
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
    notRightRuns: int(o.notRightRuns, `${path}.notRightRuns`),
    lastRunHash: o.lastRunHash === null ? null : str(o.lastRunHash, `${path}.lastRunHash`, HEX16),
    solutionUnlocked: bool(o.solutionUnlocked, `${path}.solutionUnlocked`),
    assistNext: bool(o.assistNext, `${path}.assistNext`),
  };
}

export function readConcept(value: unknown, path: string): ConceptProgress {
  const c = exact(value, path, ["credits", "failStreak", "recapDue", "mastered"]);
  return {
    credits: int(c.credits, `${path}.credits`),
    failStreak: int(c.failStreak, `${path}.failStreak`),
    recapDue: bool(c.recapDue, `${path}.recapDue`),
    mastered: bool(c.mastered, `${path}.mastered`),
  };
}

export function readCode(value: unknown, path: string, objectiveId: string): SavedCode {
  const c = exact(value, path, ["wrapper", "files"]);
  // A database challenge's query never goes to the server, so the contract's Java file name cannot hold for it; every other rule does.
  const only: unknown = Array.isArray(c.files) && c.files.length === 1 ? c.files[0] : null;
  const isQuery = isRecord(only) && only.name === SQL_CODE_FILE;
  const files = isQuery ? [{ ...only, name: "Query.java" }] : c.files;
  // The submission rules (names, count, 40 KB, valid Unicode, strategy-body shape) are the contract's.
  const checked = parseRunSubmission({ v: 2, mode: "run", objectiveId, wrapper: c.wrapper, files, save: null });
  if (!checked.ok) {
    bad(path, checked.message);
  }
  return { wrapper: checked.value.wrapper, files: isQuery ? [{ name: SQL_CODE_FILE, content: checked.value.files[0].content }] : checked.value.files };
}

export function readDrill(value: unknown, path: string): DrillProgress {
  const d = exact(value, path, ["attempts", "correct", "solved", "lastAt"]);
  const attempts = int(d.attempts, `${path}.attempts`);
  const correct = int(d.correct, `${path}.correct`);
  if (correct > attempts) {
    bad(path, "has more correct answers than attempts");
  }
  return { attempts, correct, solved: bool(d.solved, `${path}.solved`), lastAt: int(d.lastAt, `${path}.lastAt`) };
}

export function readSetting(value: unknown, path: string): SettingValue {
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
