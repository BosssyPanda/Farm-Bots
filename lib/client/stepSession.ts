/*
 * The client side of the server-run lesson steps (Tweak, Fix, Write; item U2, docs/design/u2-step-runs.md section 6).
 * Plain TypeScript, no React import. A step run is a drill submission through the RunController; the controller
 * never changes objective progress for it (applyRun answers "not-run-mode"), so this session is the one place a
 * step's result reaches the save:
 *
 * - A passing reply (status ok, verdict passed) completes the step with `completeStep`: XP once per step, a replay of
 *   a done step pays 0, a skipped (test-out) step pays 0.
 * - A wrong run is one that ran the program and did not pass: an ok reply with a failed verdict, a runtime error, a
 *   time limit or a memory limit. A compile error, a refused edit (the Gate or the step's locked-part, one-token and
 *   length rules), a busy server, a network failure and an infra error never ran the program and do not count; a run
 *   with the same files as the last wrong run does not count again (AGENTS.md section 2, "Crash runs").
 * - The hint level follows the wrong runs: Tweak shows its plain result first and hint 1 after the 2nd wrong run; Fix
 *   and Write show hint 1 after the 1st, hint 2 after the 2nd and hint 3 after the 3rd (brief v2 section 3.1).
 * - "Show me" opens after the 2nd wrong run and pays the shown-answer XP (1) through completeStep; it needs no server
 *   run.
 * - A player who cannot get past the Gate or the compiler would be stuck for good, since a lesson has no Skip. So every
 *   3rd run in a row that was refused or did not compile (a different text each time) counts as one assist: it earns
 *   hints and "Show me" like a wrong run, but never marks a run wrong and never changes the try the XP records. A run
 *   that ran the program, or a pass, ends the row.
 * The wrong-run counts live in memory per step (user question Q3, recommended): a reload starts the hints again and
 * never loses XP or a done step.
 */
import { breakRow, rightFirstTry, rightLate } from "@/lib/stores/rightRow";
import { completeStep } from "@/lib/game/steps";
import type { RunController, RunResponseV2, RunSubmissionV2, SourceFileV2, Wrapper } from "@/lib/runner/contract";
import type { SaveStore } from "./saveStore";

/** The kinds that run on the server. */
export type ServerStepKind = "tweak" | "fix" | "write";

/** The step a run is for: the id and kind from the generated step body, and its wrapper. */
export interface StepRef {
  readonly id: string;
  readonly kind: ServerStepKind;
  readonly wrapper: Wrapper;
}

export interface StepView {
  /** Runs that ran the program and did not pass, counted as the header explains. */
  readonly wrongRuns: number;
  /** 0 for no hint yet; Tweak shows at most 1, Fix and Write at most 3. */
  readonly hintLevel: number;
  /** Whether "Show me" is open now. */
  readonly canShowMe: boolean;
  readonly answerShown: boolean;
  readonly done: boolean;
}

export type StepRunResult =
  | { readonly kind: "refused"; readonly reason: "already-running" | "no-save" }
  | { readonly kind: "aborted" }
  | {
      readonly kind: "done";
      readonly response: RunResponseV2;
      readonly passed: boolean;
      /** Whether this reply counted as a wrong run. */
      readonly wrong: boolean;
      /** What the pass paid: null when the step did not pass or the save refused the change. */
      readonly reward: { readonly xp: number; readonly replay: boolean; readonly levelUp: boolean } | null;
      readonly view: StepView;
    };

export type ShowMeResult =
  | { readonly kind: "shown"; readonly xp: number; readonly view: StepView }
  | { readonly kind: "not-yet" }
  | { readonly kind: "no-save" };

export interface StepSession {
  /** Runs the player's whole program for the step; resolves when the run ends. Never rejects. */
  run(step: StepRef, files: ReadonlyArray<SourceFileV2>): Promise<StepRunResult>;
  /** The player chose "Show me": completes the step with the shown answer, once the step allows it. */
  showMe(step: StepRef): ShowMeResult;
  view(step: StepRef): StepView;
  /**
   * Bossy helps by himself (lib/ui/stuck.ts): counts as the wrong runs that earn the next hint ("hint") or Show me ("showMe") would,
   * without marking a run wrong or changing the try the XP records. Never past the last hint; Show me never for a finished step.
   */
  help(step: StepRef, want: "hint" | "showMe"): void;
  /** Calls the listener after every change of any step's view. Returns the unsubscribe function. */
  subscribe(listener: () => void): () => void;
}

export interface StepSessionOptions {
  readonly controller: RunController;
  readonly saveStore: SaveStore;
  /** Epoch milliseconds (Date.now). */
  readonly now: () => number;
  /** The device's UTC offset in minutes, east positive. */
  readonly offsetMinutes: () => number;
}

const SHOW_ME_AFTER = 2;
/** This many runs in a row that never ran the program earn one assist. */
export const ASSIST_AFTER = 3;
const MAX_HINT = { tweak: 1, fix: 3, write: 3 } as const;

/** The most hints a step of this kind can show. */
export function maxHintFor(kind: ServerStepKind): number {
  return MAX_HINT[kind];
}

interface Tries {
  wrongRuns: number;
  lastWrongFiles: string | null;
  /** Runs in a row that never ran the program (compile error, refused edit), each of a different text. */
  stuckRow: number;
  lastStuckFiles: string | null;
  /** Assists earned from those rows. */
  assists: number;
}

/** Whether a reply ran the player's program and did not pass it. */
export function isWrongRun(response: RunResponseV2): boolean {
  switch (response.status) {
    case "ok":
      return response.verdict !== null && !response.verdict.passed;
    case "time_limit":
      // run null: the limit struck before the player's program began (the reference phase): not a wrong try.
      return response.run !== null;
    case "runtime_error":
    case "memory_limit":
      return response.run !== null || response.verdict !== null;
    default:
      return false;
  }
}

/** Whether a reply was the player's own text stopping before the program ran: a compile error or a refused edit. */
export function isStuckRun(response: RunResponseV2): boolean {
  return response.status === "compile_error" || response.status === "gate_error";
}

/** Hints shown after this many wrong runs (assists count as wrong runs here). */
export function hintLevelFor(kind: ServerStepKind, wrongRuns: number): number {
  const earned = kind === "tweak" ? wrongRuns - 1 : wrongRuns;
  return Math.max(0, Math.min(MAX_HINT[kind], earned));
}

export function createStepSession(deps: StepSessionOptions): StepSession {
  const tries = new Map<string, Tries>();
  const listeners = new Set<() => void>();

  function triesOf(stepId: string): Tries {
    let entry = tries.get(stepId);
    if (entry === undefined) {
      entry = { wrongRuns: 0, lastWrongFiles: null, stuckRow: 0, lastStuckFiles: null, assists: 0 };
      tries.set(stepId, entry);
    }
    return entry;
  }

  function notify(): void {
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch {
        // a subscriber's failure must not stop the others or the session
      }
    }
  }

  function view(step: StepRef): StepView {
    const tried = triesOf(step.id);
    const wrongRuns = tried.wrongRuns;
    const earned = wrongRuns + tried.assists;
    const record = deps.saveStore.getSnapshot().save?.steps.records[step.id];
    return {
      wrongRuns,
      hintLevel: hintLevelFor(step.kind, earned),
      canShowMe: earned >= SHOW_ME_AFTER && record?.done !== true,
      answerShown: record?.answerShown === true,
      done: record?.done === true,
    };
  }

  async function run(step: StepRef, files: ReadonlyArray<SourceFileV2>): Promise<StepRunResult> {
    if (deps.saveStore.getSnapshot().save === null) {
      return { kind: "refused", reason: "no-save" };
    }
    const submission: RunSubmissionV2 = { v: 2, mode: "drill", objectiveId: step.id, wrapper: step.wrapper, files, save: null };
    const submitted = deps.controller.submit(submission);
    if (!submitted.accepted) {
      return { kind: "refused", reason: "already-running" };
    }
    const end = await submitted.ended;
    if (end.kind === "aborted") {
      return { kind: "aborted" };
    }
    const response = end.state.response;
    const entry = triesOf(step.id);
    const passed = response.status === "ok" && response.verdict !== null && response.verdict.passed;
    let wrong = false;
    let reward: { xp: number; replay: boolean; levelUp: boolean } | null = null;
    if (passed) {
      const solvedOnTry = entry.wrongRuns + 1;
      if (solvedOnTry === 1) rightFirstTry();
      else rightLate();
      const result = deps.saveStore.update((save) => {
        const outcome = completeStep(save, { stepId: step.id, kind: step.kind, solvedOnTry, answerShown: false }, deps.now(), deps.offsetMinutes());
        if (!outcome.ok) {
          return save;
        }
        reward = {
          xp: outcome.value.xp,
          replay: outcome.value.replay,
          levelUp: outcome.value.payment !== null && outcome.value.payment.levelAfter > outcome.value.payment.levelBefore,
        };
        return outcome.value.save;
      });
      if (!result.ok) {
        reward = null;
      }
      entry.wrongRuns = 0;
      entry.lastWrongFiles = null;
      entry.stuckRow = 0;
      entry.lastStuckFiles = null;
      entry.assists = 0;
    } else if (isWrongRun(response)) {
      const sent = JSON.stringify(files);
      entry.stuckRow = 0;
      entry.lastStuckFiles = null;
      if (sent !== entry.lastWrongFiles) {
        entry.wrongRuns += 1;
        breakRow();
        entry.lastWrongFiles = sent;
        wrong = true;
      }
    } else if (isStuckRun(response)) {
      const sent = JSON.stringify(files);
      if (sent !== entry.lastStuckFiles) {
        entry.lastStuckFiles = sent;
        entry.stuckRow += 1;
        if (entry.stuckRow >= ASSIST_AFTER) {
          entry.assists += 1;
          entry.stuckRow = 0;
        }
      }
    }
    notify();
    return { kind: "done", response, passed, wrong, reward, view: view(step) };
  }

  function showMe(step: StepRef): ShowMeResult {
    if (deps.saveStore.getSnapshot().save === null) {
      return { kind: "no-save" };
    }
    const current = view(step);
    if (!current.canShowMe) {
      return { kind: "not-yet" };
    }
    let xp = 0;
    const result = deps.saveStore.update((save) => {
      const outcome = completeStep(
        save,
        { stepId: step.id, kind: step.kind, solvedOnTry: triesOf(step.id).wrongRuns + 1, answerShown: true },
        deps.now(),
        deps.offsetMinutes(),
      );
      if (!outcome.ok) {
        return save;
      }
      xp = outcome.value.xp;
      return outcome.value.save;
    });
    if (!result.ok) {
      return { kind: "no-save" };
    }
    notify();
    return { kind: "shown", xp, view: view(step) };
  }

  function help(step: StepRef, want: "hint" | "showMe"): void {
    const before = view(step);
    if (before.done) return;
    const entry = triesOf(step.id);
    for (let guard = 0; guard < 4; guard += 1) {
      const now = view(step);
      if (want === "hint" ? now.hintLevel > before.hintLevel || now.hintLevel >= MAX_HINT[step.kind] : now.canShowMe) break;
      entry.assists += 1;
    }
    notify();
  }

  return {
    run,
    showMe,
    help,
    view,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
