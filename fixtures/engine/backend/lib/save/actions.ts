/*
 * Pure save updates that are not runs: the editor's saved code, drill progress and settings. Each returns a
 * new save (or a typed error), never mutates, never does I/O. Run results go through game/progress.ts.
 */

import { OBJECTIVE_ID_PATTERN, type SourceFileV2, type Wrapper, parseRunSubmission } from "@/fixtures/engine/backend/lib/runner/contract";
import { type Result, type SaveV2, type SettingValue, MAX_DRILLS, MAX_OBJECTIVES, MAX_SETTING_STRING_CHARS, MAX_SETTINGS, fail, ok } from "./types";

function hasOwn(target: object, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(target, key);
}

const DRILL_ID = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const SETTING_KEY = /^[A-Za-z0-9._:-]{1,64}$/;

/** Saves the editor's current files for an objective (autosave). Checked with the contract's submission rules. */
export function saveCode(save: SaveV2, objectiveId: string, wrapper: Wrapper, files: ReadonlyArray<SourceFileV2>, now: number): Result<SaveV2> {
  if (!OBJECTIVE_ID_PATTERN.test(objectiveId) || objectiveId === "__proto__") {
    return fail("rejected", "That is not an objective id.");
  }
  const checked = parseRunSubmission({ v: 2, mode: "run", objectiveId, wrapper, files, save: null });
  if (!checked.ok) {
    return fail("rejected", checked.message);
  }
  if (!hasOwn(save.code, objectiveId) && Object.keys(save.code).length >= MAX_OBJECTIVES) {
    return fail("rejected", "The save holds code for too many objectives.");
  }
  return ok({ ...save, updatedAt: now, code: { ...save.code, [objectiveId]: { wrapper: checked.value.wrapper, files: checked.value.files } } });
}

/** Records one drill answer. Drills never feed mastery. */
export function recordDrill(save: SaveV2, drillId: string, correct: boolean, now: number): Result<SaveV2> {
  if (!DRILL_ID.test(drillId)) {
    return fail("rejected", "That is not a drill id.");
  }
  const before = save.practice[drillId];
  if (before === undefined && Object.keys(save.practice).length >= MAX_DRILLS) {
    return fail("rejected", "The save holds too many drills.");
  }
  const attempts = (before?.attempts ?? 0) + 1;
  const next = { attempts, correct: (before?.correct ?? 0) + (correct ? 1 : 0), solved: correct, lastAt: now };
  return ok({ ...save, updatedAt: now, practice: { ...save.practice, [drillId]: next } });
}

/** Sets one setting: at most 64 keys, a JSON primitive value. The play lane owns the keys. */
export function setSetting(save: SaveV2, key: string, value: SettingValue, now: number): Result<SaveV2> {
  if (!SETTING_KEY.test(key) || key === "__proto__") {
    return fail("rejected", "That is not a setting key.");
  }
  const primitive = value === null || typeof value === "boolean" || (typeof value === "number" && Number.isFinite(value)) || typeof value === "string";
  if (!primitive || (typeof value === "string" && value.length > MAX_SETTING_STRING_CHARS)) {
    return fail("rejected", "A setting is a string, a finite number, a boolean or null.");
  }
  if (!hasOwn(save.settings, key) && Object.keys(save.settings).length >= MAX_SETTINGS) {
    return fail("rejected", `The save holds at most ${MAX_SETTINGS} settings.`);
  }
  return ok({ ...save, updatedAt: now, settings: { ...save.settings, [key]: value } });
}

/** Removes one setting. */
export function removeSetting(save: SaveV2, key: string, now: number): SaveV2 {
  if (!hasOwn(save.settings, key)) {
    return save;
  }
  const settings = Object.fromEntries(Object.entries(save.settings).filter(([name]) => name !== key));
  return { ...save, updatedAt: now, settings };
}
