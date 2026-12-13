/*
 * Lesson steps (universe brief v2 sections 3.1 and 5.4). Step content does not exist yet (items U2 and U3), so
 * step ids are opaque here and the caller names the step's kind.
 * - XP: Watch 2, Predict 5 (2 on the second try, 1 after two wrong), Tweak 6, Fill 8, Fix 10, Write 12; a step
 *   whose answer was shown pays 1. XP is paid once per step: a replay pays 0 and changes nothing.
 * - Passing a concept's gate challenge before finishing its steps is the test-out: every step not done is
 *   marked `skipped: "test-out"` and pays 0 XP, now and if the player finishes it later.
 */

import { PREDICT_XP_BY_TRY, SHOWN_ANSWER_XP, STEP_KINDS, STEP_XP, type StepKind } from "@/content/economy/params";
import { MAX_STEP_RECORDS, STEP_ID_PATTERN, type Result, type Save, type StepRecord, fail, ok } from "@/lib/save/types";
import { type PayOutcome, payXp } from "./xp";
import type { ConceptRegistry } from "./registry";

export interface StepCompletion {
  readonly stepId: string;
  readonly kind: StepKind;
  /** Which try solved it, 1 or more. */
  readonly solvedOnTry: number;
  /** True when the player used "Show me". */
  readonly answerShown: boolean;
}

export interface StepOutcome {
  readonly save: Save;
  /** True when the step was done already: nothing changed. */
  readonly replay: boolean;
  /** The XP this completion paid. */
  readonly xp: number;
  /** The payment's details (level, goal, streak events); null on a replay or a skipped step. */
  readonly payment: PayOutcome | null;
}

/** XP a step pays at the moment it is done. */
export function stepXp(kind: StepKind, solvedOnTry: number, answerShown: boolean): number {
  if (answerShown) {
    return SHOWN_ANSWER_XP;
  }
  if (kind === "predict") {
    return PREDICT_XP_BY_TRY[Math.min(solvedOnTry, PREDICT_XP_BY_TRY.length) - 1];
  }
  return STEP_XP[kind];
}

export function completeStep(save: Save, completion: StepCompletion, now: number, offsetMinutes: number): Result<StepOutcome> {
  if (!STEP_ID_PATTERN.test(completion.stepId) || completion.stepId === "__proto__") {
    return fail("rejected", "That is not a step id.");
  }
  if (!STEP_KINDS.includes(completion.kind) || !Number.isSafeInteger(completion.solvedOnTry) || completion.solvedOnTry < 1) {
    return fail("rejected", "A step needs a known kind and a try number of 1 or more.");
  }
  const before: StepRecord | undefined = Object.prototype.hasOwnProperty.call(save.steps.records, completion.stepId) ? save.steps.records[completion.stepId] : undefined;
  if (before?.done === true) {
    return ok({ save, replay: true, xp: 0, payment: null });
  }
  if (before === undefined && Object.keys(save.steps.records).length >= MAX_STEP_RECORDS) {
    return fail("rejected", "The save holds too many steps.");
  }
  const skipped = before?.skipped ?? null;
  const key = `step:${completion.stepId}`;
  const amount = skipped === null ? stepXp(completion.kind, completion.solvedOnTry, completion.answerShown) : 0;
  const payment = payXp(save, { amount, key: skipped === null ? key : null }, now, offsetMinutes);
  const record: StepRecord = {
    done: true,
    solvedOnTry: completion.solvedOnTry,
    xpPaid: payment.paid,
    answerShown: completion.answerShown,
    skipped,
  };
  const next: Save = {
    ...payment.save,
    updatedAt: now,
    steps: { ...payment.save.steps, records: { ...payment.save.steps.records, [completion.stepId]: record } },
  };
  return ok({ save: next, replay: false, xp: payment.paid, payment });
}

/** Sets the step the player stopped on (null for none). */
export function setCurrentStep(save: Save, stepId: string | null, now: number): Result<Save> {
  if (stepId !== null && (!STEP_ID_PATTERN.test(stepId) || stepId === "__proto__")) {
    return fail("rejected", "That is not a step id.");
  }
  if (save.steps.current === stepId) {
    return ok(save);
  }
  return ok({ ...save, updatedAt: now, steps: { ...save.steps, current: stepId } });
}

export interface TestOutResult {
  readonly save: Save;
  /** The step ids newly marked skipped. */
  readonly skipped: ReadonlyArray<string>;
}

/** Marks every step of the concept that is not done and not already skipped as skipped by test-out, at 0 XP. */
export function markTestOut(save: Save, registry: ConceptRegistry, concept: string): TestOutResult {
  const records = { ...save.steps.records };
  const skipped: string[] = [];
  for (const stepId of registry.stepsOf(concept)) {
    const have = Object.prototype.hasOwnProperty.call(records, stepId) ? records[stepId] : undefined;
    if (have !== undefined && (have.done || have.skipped !== null)) {
      continue;
    }
    if (have === undefined && Object.keys(records).length >= MAX_STEP_RECORDS) {
      continue;
    }
    records[stepId] = have === undefined ? { done: false, solvedOnTry: null, xpPaid: 0, answerShown: false, skipped: "test-out" } : { ...have, skipped: "test-out" };
    skipped.push(stepId);
  }
  if (skipped.length === 0) {
    return { save, skipped };
  }
  return { save: { ...save, steps: { ...save.steps, records } }, skipped };
}
