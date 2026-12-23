/*
 * The progress reducer (AGENTS.md §5.6, M1 step 9): pure functions from a save and one run (or one player
 * action) to a new save. No I/O, no clock (callers pass `now`), no mutation of the input.
 *
 * Credit rules
 * - A pass earns credit only if it is unassisted, has a codeHash no earlier pass of that objective had, and
 *   a seed no earlier pass had. Identical code run 3 times earns 1 credit.
 * - A concept is mastered at 3 credits across 2 or more objectives. A concept only one objective covers is
 *   mastered at 3 credits from 3 different randomized variants of it (the seed rule above makes every
 *   credit a different variant). Concepts come from the registry: a concept never drops out of the save, so
 *   the v1 "2d-arrays stall" (bug F3) cannot happen.
 *
 * What counts as a "failed run" (AGENTS.md §5.6: it compiles, fails a case, and changed the code since the
 * previous run of that objective; user ruling 2026-12-12 extends it to crashes and endless loops). In mode
 * "run", for the objective the request named, these count: status `ok` with a failing verdict, and
 * `runtime_error`, `time_limit` and `memory_limit` (the code compiled and ran). Runs that do not compile or
 * are not the player's code never count as failed runs: compile_error, gate_error, infra_error, objective_locked,
 * runner_busy, quota_exhausted, and any malformed reply.
 * "Changed the code" is {@link runHash} (a hash of the request's own files) differing from the objective's
 * last run hash, so a reply without a verdict (memory_limit) still counts; the first run of an objective
 * counts as changed. The credit rule keeps the engine's verdict.codeHash.
 * A counted `ok` failure also stores the submitted code, as before. An uncounted one (the same code as the
 * previous run) returns the same save object when that code is already the stored code: no write, no updatedAt. A counted runtime_error, time_limit or
 * memory_limit changes only the objective's failedRuns, solutionUnlocked and lastRunHash, and each of its
 * concepts' failStreak and recapDue (plus updatedAt): no passes, credits, mastery, status, code, world,
 * practice or settings, so a crash can never wipe progress. Re-running the same crashing code counts once.
 *
 * Help flow: 3 counted failures in a row on a concept set its recapDue (any pass resets failStreak, and the
 * player dismisses a recap with dismissRecap). The worked solution (Show me) opens on the 2nd NOT-RIGHT run of an
 * objective (SOLUTION_UNLOCK_FAILS; founder "Typos count too", 23 Dec 2026): a counted failure above, and also a
 * compile_error or a gate_error of the player's own code. Those two change only the objective's notRightRuns and
 * solutionUnlocked (plus updatedAt): failedRuns, recaps and the stored code stay as the rules above have them. Never counted:
 * infra_error, objective_locked, runner_busy, quota_exhausted, a time_limit before the player's program began, a malformed
 * reply. Lesson steps keep their own rule (stepSession). Viewing the solution (Show me) makes that objective's next pass `assisted`, which earns no credit and pays
 * SHOWN_ANSWER_XP (1) instead of 60 or 20, though it still counts for the island gate.
 *
 * Universe brief v2 additions (item U1). A run on an objective whose island is not open is ignored
 * ("island-locked"; this is also why test-out works on open islands only). A pass pays XP once per source:
 * `challenge:<id>` 60 for the concept's gate challenge and 20 for any other (1 when the pass is assisted), and `mastery:<code>` 100 when a
 * concept becomes mastered. A gate challenge's first pass also grants the objective's catalog `unlocks`, marks
 * the concept's steps not yet done as skipped by test-out (0 XP), and every island whose gate is now met opens.
 * A passing run records personal bests from the response's `run.ticks` and `run.ops` (lower is better, each
 * metric on its own; a missing `run.ops` records no operation bests). Callers pass the device's UTC offset so
 * the day (04:00 local) is the player's.
 *
 * Bug C15: a response that is not a well-formed result for the request's objective (an `ok` verdict, or one of
 * the 3 crash statuses above) returns the save unchanged (the same object, so byte for byte).
 */

import { EXTRA_CHALLENGE_XP, GATE_CHALLENGE_XP, MASTERY_XP, SHOWN_ANSWER_XP } from "@/content/economy/params";
import { OBJECTIVE_ID_PATTERN, type RunSubmissionV2 } from "@/lib/runner/contract";
import {
  type BestMetric,
  type ConceptProgress,
  type ObjectiveBests,
  type ObjectiveProgress,
  type PassRecord,
  type Result,
  type Save,
  BEST_METRICS,
  MASTERY_CREDITS,
  MAX_OBJECTIVES,
  MAX_PASSES_PER_OBJECTIVE,
  RECAP_STREAK,
  SOLUTION_UNLOCK_FAILS,
  fail,
  ok,
} from "@/lib/save/types";
import { levelOf } from "./level";
import { noteCleanPass } from "./gold";
import { isObjectiveIslandOpen, openIslands } from "./islands";
import { type ConceptRegistry, isGateChallenge } from "./registry";
import { markTestOut } from "./steps";
import { grantFarmUnlocks, grantUnlocks, unlockIdsOf } from "./unlocks";
import { payXp } from "./xp";

const HEX16 = /^[0-9a-f]{16}$/;
/** Statuses where the code compiled and ran but did not finish well: they move the help counters only. */
const CRASH_STATUSES: ReadonlyArray<string> = ["runtime_error", "time_limit", "memory_limit"];

const FNV_OFFSET = 0xcbf29ce484222325n;
const FNV_PRIME = 0x100000001b3n;
const FNV_MASK = 0xffffffffffffffffn;

/**
 * A pure, synchronous fingerprint of what the player submitted, for "the code changed since the previous
 * run": FNV-1a 64 (16 lowercase hex characters) over the UTF-8 bytes of the canonical JSON of the files,
 * sorted by name, as `[{"name":...,"content":...}, ...]`. Not a security hash. It exists beside the engine's
 * verdict.codeHash because a reply without a verdict (memory_limit) has none.
 */
export function runHash(files: ReadonlyArray<{ readonly name: string; readonly content: string }>): string {
  const canonical = JSON.stringify([...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).map((f) => ({ name: f.name, content: f.content })));
  let hash = FNV_OFFSET;
  for (const byte of new TextEncoder().encode(canonical)) {
    hash = ((hash ^ BigInt(byte)) * FNV_PRIME) & FNV_MASK;
  }
  return hash.toString(16).padStart(16, "0");
}

/** What a run did to the save. */
export type RunChange =
  | { readonly kind: "ignored"; readonly reason: IgnoredReason }
  | {
      readonly kind: "pass";
      readonly assisted: boolean;
      readonly credited: boolean;
      readonly newlyMastered: ReadonlyArray<string>;
      /** XP this pass paid (challenge plus mastery). */
      readonly xp: number;
      /** Levels gained, as [from, to], or null. */
      readonly levelUp: readonly [number, number] | null;
      /** Unlock ids granted (a gate challenge's first pass). */
      readonly unlocked: ReadonlyArray<string>;
      /** Islands this pass opened. */
      readonly islandsOpened: ReadonlyArray<string>;
      /** Step ids marked skipped by test-out. */
      readonly stepsSkipped: ReadonlyArray<string>;
      /** The personal bests this run set. */
      readonly newBests: ReadonlyArray<BestMetric>;
      /** The steps (ticks) of this run's visible case, or null when the reply had none; and the best before this run (null when there was none). */
      readonly ticks: number | null;
      readonly oldBestTicks: number | null;
      /** True when this pass made the objective's first pass. */
      readonly firstPass: boolean;
      /** True when no run of this objective was ever not right before this pass (the row of right answers counts only these). */
      readonly firstTry: boolean;
    }
  | {
      readonly kind: "fail";
      /** False when the code did not change since the previous run: nothing was counted. */
      readonly counted: boolean;
      /** Concepts whose recap became due on this run. */
      readonly newRecaps: ReadonlyArray<string>;
      /** True when this run unlocked the objective's worked solution. */
      readonly solutionJustUnlocked: boolean;
    };

export type IgnoredReason = "island-locked" | "not-run-mode" | "malformed-response" | "status-not-ok" | "no-verdict" | "objective-mismatch" | "unknown-objective" | "asked";

export interface ApplyRunResult {
  /** The same object as the input when the run was ignored. */
  readonly save: Save;
  readonly change: RunChange;
}

/** The fields the reducer reads from a well-formed `ok` response. */
interface OkResult {
  readonly objectiveId: string;
  readonly passed: boolean;
  readonly seed: number;
  readonly codeHash: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Reads a response of unknown shape; null reason strings say why it is not an `ok` result. */
function readOkResult(response: unknown): OkResult | IgnoredReason {
  if (!isRecord(response) || response.v !== 2 || typeof response.status !== "string") {
    return "malformed-response";
  }
  if (response.status !== "ok") {
    return "status-not-ok";
  }
  const verdict = response.verdict;
  if (verdict === null || verdict === undefined) {
    return "no-verdict";
  }
  if (!isRecord(verdict) || typeof verdict.passed !== "boolean") {
    return "malformed-response";
  }
  const { seed, codeHash, cases } = verdict;
  if (typeof seed !== "number" || !Number.isSafeInteger(seed) || seed < 0 || typeof codeHash !== "string" || !HEX16.test(codeHash)) {
    return "malformed-response";
  }
  if (!isRecord(cases) || !Number.isSafeInteger(cases.passed) || !Number.isSafeInteger(cases.total)) {
    return "malformed-response";
  }
  const passedCases = cases.passed as number;
  const totalCases = cases.total as number;
  if (totalCases < 1 || passedCases < 0 || passedCases > totalCases || verdict.passed !== (passedCases === totalCases && Array.isArray(verdict.checks) && verdict.checks.every((c) => isRecord(c) && c.passed === true))) {
    return "malformed-response";
  }
  if (typeof response.objectiveId !== "string" || !OBJECTIVE_ID_PATTERN.test(response.objectiveId)) {
    return "objective-mismatch";
  }
  return { objectiveId: response.objectiveId, passed: verdict.passed, seed, codeHash };
}

const EMPTY_OBJECTIVE: ObjectiveProgress = {
  status: "open",
  passes: [],
  failedRuns: 0,
  notRightRuns: 0,
  lastRunHash: null,
  solutionUnlocked: false,
  assistNext: false,
};

const EMPTY_CONCEPT: ConceptProgress = { credits: 0, failStreak: 0, recapDue: false, mastered: false };

/** The credited passes of the objectives covering a concept: how the mastery rule reads the save. */
function masteryOf(
  objectives: Save["progress"]["objectives"],
  covering: ReadonlyArray<string>,
): { readonly credits: number; readonly mastered: boolean } {
  let credits = 0;
  let objectivesWithCredit = 0;
  for (const id of covering) {
    const earned = (objectives[id]?.passes ?? []).filter((pass) => pass.credited).length;
    credits += earned;
    if (earned > 0) {
      objectivesWithCredit += 1;
    }
  }
  // One covering objective: 3 credits, each a different seed (the credit rule). Several: 3 credits over 2+.
  const mastered = credits >= MASTERY_CREDITS && (covering.length < 2 || objectivesWithCredit >= 2);
  return { credits, mastered };
}

function withUpdate(save: Save, now: number, parts: { readonly code: Save["code"]; readonly progress: Save["progress"] }): Save {
  return { ...save, updatedAt: now, code: parts.code, progress: parts.progress };
}

/**
 * Applies one run to the save. `request` is what was submitted (mode, objectiveId, wrapper, files),
 * `response` is whatever came back, of unknown shape on purpose: anything that is not a well-formed `ok`
 * result for the request's objective leaves the save unchanged (bug C15).
 */
export function applyRun(
  save: Save,
  registry: ConceptRegistry,
  request: Pick<RunSubmissionV2, "mode" | "objectiveId" | "wrapper" | "files">,
  response: unknown,
  now: number,
  offsetMinutes: number,
): ApplyRunResult {
  const ignored = (reason: IgnoredReason): ApplyRunResult => ({ save, change: { kind: "ignored", reason } });
  if (request.mode !== "run") {
    return ignored("not-run-mode");
  }
  if (isRecord(response) && response.v === 2 && typeof response.status === "string" && CRASH_STATUSES.includes(response.status) &&
    !(response.status === "time_limit" && response.run === null)) {
    const crashConcepts = registry.conceptsOf.get(request.objectiveId);
    if (response.objectiveId !== request.objectiveId) {
      return ignored("objective-mismatch");
    }
    if (crashConcepts === undefined) {
      return ignored("unknown-objective");
    }
    if (!isObjectiveIslandOpen(save, registry, request.objectiveId)) {
      return ignored("island-locked");
    }
    return applyFailure(save, request.objectiveId, crashConcepts, save.progress.objectives[request.objectiveId] ?? EMPTY_OBJECTIVE, runHash(request.files), null, now);
  }
  if (isRecord(response) && response.v === 2 && (response.status === "compile_error" || response.status === "gate_error")) {
    return applyNotStarted(save, registry, request.objectiveId, response, now);
  }
  const result = readOkResult(response);
  if (typeof result === "string") {
    return ignored(result);
  }
  if (result.objectiveId !== request.objectiveId) {
    return ignored("objective-mismatch");
  }
  const concepts = registry.conceptsOf.get(request.objectiveId);
  if (concepts === undefined) {
    return ignored("unknown-objective");
  }
  if (!isObjectiveIslandOpen(save, registry, request.objectiveId)) {
    return ignored("island-locked");
  }

  const previous = save.progress.objectives[request.objectiveId] ?? EMPTY_OBJECTIVE;
  const code = { ...save.code, [request.objectiveId]: { wrapper: request.wrapper, files: request.files.map((f) => ({ name: f.name, content: f.content })) } };

  if (!result.passed) {
    return applyFailure(save, request.objectiveId, concepts, previous, runHash(request.files), code, now);
  }

  const assisted = previous.assistNext;
  const credited = !assisted && !previous.passes.some((pass) => pass.codeHash === result.codeHash || pass.seed === result.seed);
  const record: PassRecord = { at: now, codeHash: result.codeHash, seed: result.seed, assisted, credited };
  const room = previous.passes.length < MAX_PASSES_PER_OBJECTIVE;
  const objective: ObjectiveProgress = {
    ...previous,
    status: "passed",
    passes: room ? [...previous.passes, record] : previous.passes,
    lastRunHash: runHash(request.files),
    assistNext: false,
  };
  const objectives = { ...save.progress.objectives, [request.objectiveId]: objective };
  const conceptMap = { ...save.progress.concepts };
  const newlyMastered: string[] = [];
  for (const concept of concepts) {
    const before = conceptMap[concept] ?? EMPTY_CONCEPT;
    // The credited passes are still counted, but they no longer master a topic: the gold stamp comes with "Pass + 2 questions" (gold.ts).
    const { credits } = masteryOf(objectives, registry.objectivesOf.get(concept) ?? []);
    conceptMap[concept] = { credits, failStreak: 0, recapDue: before.recapDue, mastered: before.mastered };
  }
  let next = withUpdate(save, now, { code, progress: { ...save.progress, objectives, concepts: conceptMap } });
  // A pass without Show me opens the topic's 2 questions for the gold stamp.
  for (const concept of concepts) next = noteCleanPass(next, concept, assisted);
  const firstPass = previous.status !== "passed";
  const gate = isGateChallenge(registry, request.objectiveId);

  const bests = recordBests(next, request.objectiveId, response, now);
  next = bests.save;

  let xp = 0;
  const levelBefore = levelOf(next.xp.total);
  const challenge = payXp(next, { amount: assisted ? SHOWN_ANSWER_XP : gate ? GATE_CHALLENGE_XP : EXTRA_CHALLENGE_XP, key: `challenge:${request.objectiveId}` }, now, offsetMinutes);
  next = challenge.save;
  xp += challenge.paid;
  for (const concept of newlyMastered) {
    const mastery = payXp(next, { amount: MASTERY_XP, key: `mastery:${concept}` }, now, offsetMinutes);
    next = mastery.save;
    xp += mastery.paid;
  }
  const levelAfter = levelOf(next.xp.total);

  let unlocked: ReadonlyArray<string> = [];
  let stepsSkipped: ReadonlyArray<string> = [];
  if (gate && firstPass) {
    const granted = grantUnlocks(next, unlockIdsOf(registry, request.objectiveId));
    next = granted.save;
    unlocked = granted.granted;
    const testOut = markTestOut(next, registry, concepts[0]);
    next = testOut.save;
    stepsSkipped = testOut.skipped;
  }
  if (firstPass) {
    // What the challenge opens on the farm (crops, machines, field sizes): any first pass pays, gate or extra, helped or not.
    const farm = grantFarmUnlocks(next, registry, request.objectiveId);
    next = farm.save;
    unlocked = [...unlocked, ...farm.granted];
  }
  const islands = openIslands(next, registry, now);
  next = islands.save;

  return {
    save: next,
    change: {
      kind: "pass",
      assisted,
      credited: credited && room,
      newlyMastered,
      xp,
      levelUp: levelAfter > levelBefore ? [levelBefore, levelAfter] : null,
      unlocked,
      islandsOpened: islands.opened,
      stepsSkipped,
      newBests: bests.metrics,
      firstTry: previous.notRightRuns === 0,
      ticks: bests.ticks,
      oldBestTicks: bests.oldBestTicks,
      firstPass,
    },
  };
}

function nonNegativeInt(value: unknown): number | null {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : null;
}

/** The measurements of a run, read defensively from a response of unknown shape: null where absent or malformed. */
function readMeasures(response: unknown): Readonly<Record<BestMetric, number | null>> {
  const none = { ticks: null, compares: null, swaps: null, probes: null };
  if (!isRecord(response) || !isRecord(response.run)) {
    return none;
  }
  const run = response.run;
  const ops = isRecord(run.ops) ? run.ops : {};
  return { ticks: nonNegativeInt(run.ticks), compares: nonNegativeInt(ops.compares), swaps: nonNegativeInt(ops.swaps), probes: nonNegativeInt(ops.probes) };
}

const NO_BESTS: ObjectiveBests = { ticks: null, compares: null, swaps: null, probes: null };

/** Records personal bests of a passing run: each metric is its own best, lower is better. */
function recordBests(save: Save, objectiveId: string, response: unknown, now: number): { readonly save: Save; readonly metrics: ReadonlyArray<BestMetric>; readonly ticks: number | null; readonly oldBestTicks: number | null } {
  const measures = readMeasures(response);
  const before = Object.prototype.hasOwnProperty.call(save.bests, objectiveId) ? save.bests[objectiveId] : NO_BESTS;
  let after = before;
  const metrics: BestMetric[] = [];
  const ticks = measures.ticks;
  const oldBestTicks = before.ticks === null ? null : before.ticks.value;
  for (const metric of BEST_METRICS) {
    const value = measures[metric];
    const held = before[metric];
    if (value !== null && (held === null || value < held.value)) {
      after = { ...after, [metric]: { value, at: now } };
      metrics.push(metric);
    }
  }
  if (metrics.length === 0) {
    return { save, metrics, ticks, oldBestTicks };
  }
  if (before === NO_BESTS && Object.keys(save.bests).length >= MAX_OBJECTIVES) {
    return { save, metrics: [], ticks, oldBestTicks };
  }
  return { save: { ...save, bests: { ...save.bests, [objectiveId]: after } }, metrics, ticks, oldBestTicks };
}

/**
 * A program that does not start (compile_error) or that the rules refuse (gate_error) is a not-right run of the player's own:
 * it counts toward opening Show me (SOLUTION_UNLOCK_FAILS) and toward nothing else: failedRuns, recaps and the stored code stay.
 */
function applyNotStarted(save: Save, registry: ConceptRegistry, objectiveId: string, response: Record<string, unknown>, now: number): ApplyRunResult {
  const ignored = (reason: IgnoredReason): ApplyRunResult => ({ save, change: { kind: "ignored", reason } });
  if (response.objectiveId !== objectiveId) {
    return ignored("objective-mismatch");
  }
  // Autocorrect asked which of 2 words was meant and ran nothing: not a wrong run and not a typo run.
  if (response.ask !== undefined) {
    return ignored("asked");
  }
  if (registry.conceptsOf.get(objectiveId) === undefined) {
    return ignored("unknown-objective");
  }
  if (!isObjectiveIslandOpen(save, registry, objectiveId)) {
    return ignored("island-locked");
  }
  const previous = save.progress.objectives[objectiveId] ?? EMPTY_OBJECTIVE;
  const notRightRuns = previous.notRightRuns + 1;
  const solutionUnlocked = previous.solutionUnlocked || notRightRuns >= SOLUTION_UNLOCK_FAILS;
  const objectives = { ...save.progress.objectives, [objectiveId]: { ...previous, notRightRuns, solutionUnlocked } };
  return {
    save: withUpdate(save, now, { code: save.code, progress: { ...save.progress, objectives } }),
    change: { kind: "fail", counted: false, newRecaps: [], solutionJustUnlocked: solutionUnlocked && !previous.solutionUnlocked },
  };
}

function applyFailure(
  save: Save,
  objectiveId: string,
  concepts: ReadonlyArray<string>,
  previous: ObjectiveProgress,
  hash: string,
  code: Save["code"] | null,
  now: number,
): ApplyRunResult {
  const counted = previous.lastRunHash !== hash;
  const failedRuns = previous.failedRuns + (counted ? 1 : 0);
  const notRightRuns = previous.notRightRuns + (counted ? 1 : 0);
  const solutionUnlocked = previous.solutionUnlocked || notRightRuns >= SOLUTION_UNLOCK_FAILS;
  const objective: ObjectiveProgress = { ...previous, failedRuns, notRightRuns, solutionUnlocked, lastRunHash: hash };
  const conceptMap = { ...save.progress.concepts };
  const newRecaps: string[] = [];
  if (counted) {
    for (const concept of concepts) {
      const before = conceptMap[concept] ?? EMPTY_CONCEPT;
      const failStreak = before.failStreak + 1;
      const recapDue = before.recapDue || failStreak >= RECAP_STREAK;
      if (recapDue && !before.recapDue) {
        newRecaps.push(concept);
      }
      conceptMap[concept] = { ...before, failStreak, recapDue };
    }
  }
  const objectives = { ...save.progress.objectives, [objectiveId]: objective };
  const stored = save.code[objectiveId];
  const submitted = code?.[objectiveId];
  const sameCode =
    code === null ||
    (stored !== undefined &&
      submitted !== undefined &&
      stored.wrapper === submitted.wrapper &&
      stored.files.length === submitted.files.length &&
      stored.files.every((file, index) => file.name === submitted.files[index].name && file.content === submitted.files[index].content));
  if (!counted && sameCode) {
    return { save, change: { kind: "fail", counted: false, newRecaps, solutionJustUnlocked: false } };
  }
  return {
    save: withUpdate(save, now, { code: code ?? save.code, progress: { ...save.progress, objectives, concepts: conceptMap } }),
    change: { kind: "fail", counted, newRecaps, solutionJustUnlocked: solutionUnlocked && !previous.solutionUnlocked },
  };
}

/**
 * The player views the objective's worked solution: allowed once it is unlocked. The objective's next pass
 * is then `assisted` (no credit, 1 XP), and credit needs a pass on a fresh variant with new code afterwards.
 */
export function viewSolution(save: Save, registry: ConceptRegistry, objectiveId: string, now: number): Result<Save> {
  if (!registry.conceptsOf.has(objectiveId)) {
    return fail("rejected", "That objective is not in the catalog.");
  }
  const objective = save.progress.objectives[objectiveId];
  if (objective === undefined || !objective.solutionUnlocked) {
    return fail("rejected", `The worked solution unlocks after ${SOLUTION_UNLOCK_FAILS} failed runs.`);
  }
  if (objective.assistNext) {
    return ok(save);
  }
  const objectives = { ...save.progress.objectives, [objectiveId]: { ...objective, assistNext: true } };
  return ok({ ...save, updatedAt: now, progress: { ...save.progress, objectives } });
}

/**
 * The player was quiet and stuck after the last hint (owner pick "2 wrong runs or 2 quiet minutes", 2026-12-23): Show me opens
 * without 2 wrong runs, written to the save as the wrong runs write it, so a reload keeps it. Nothing else changes: the
 * failed-run count, the recaps and the stored code stay, and the pass after Show me is as assisted as ever (viewSolution).
 */
export function unlockSolution(save: Save, registry: ConceptRegistry, objectiveId: string, now: number): Result<Save> {
  if (!registry.conceptsOf.has(objectiveId)) {
    return fail("rejected", "That objective is not in the catalog.");
  }
  if (!isObjectiveIslandOpen(save, registry, objectiveId)) {
    return fail("rejected", "That island is not open yet.");
  }
  const previous = save.progress.objectives[objectiveId] ?? EMPTY_OBJECTIVE;
  if (previous.solutionUnlocked) {
    return ok(save);
  }
  const objectives = { ...save.progress.objectives, [objectiveId]: { ...previous, solutionUnlocked: true } };
  return ok(withUpdate(save, now, { code: save.code, progress: { ...save.progress, objectives } }));
}

/** The player closes or skips a concept's recap offer. */
export function dismissRecap(save: Save, concept: string, now: number): Save {
  const entry = save.progress.concepts[concept];
  if (entry === undefined || !entry.recapDue) {
    return save;
  }
  const concepts = { ...save.progress.concepts, [concept]: { ...entry, recapDue: false } };
  return { ...save, updatedAt: now, progress: { ...save.progress, concepts } };
}

/** Sets the objective the player is on (null for none). Unknown ids are refused. */
export function setCurrentObjective(save: Save, registry: ConceptRegistry, objectiveId: string | null, now: number): Result<Save> {
  if (objectiveId !== null && !registry.conceptsOf.has(objectiveId)) {
    return fail("rejected", "That objective is not in the catalog.");
  }
  if (save.progress.current === objectiveId) {
    return ok(save);
  }
  return ok({ ...save, updatedAt: now, progress: { ...save.progress, current: objectiveId } });
}

/** The mastered concept codes, sorted. */
export function masteredConcepts(save: Save): ReadonlyArray<string> {
  return Object.keys(save.progress.concepts)
    .filter((code) => save.progress.concepts[code].mastered)
    .sort();
}
