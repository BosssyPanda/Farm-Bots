/*
 * The one plain line the game shows when a run does not pass (user ruling 2026-12-13, "A quiet note on the
 * clipboard"): a red "Not yet" tag with this line under it. Pure: no React, no I/O. The screens key on `kind`
 * and `reason`, never on the text.
 *
 * The wording below is a DRAFT: the user checks it at the Home Farm milestone.
 */
import {
  INFRA_NETWORK,
  RUNNER_BUSY_MESSAGE,
  type Diagnostic,
  type RunResponseV2,
  type RuntimeError,
} from "@/lib/runner/contract";

export type NotYetReason =
  | "checks-failed"
  | "structure-check"
  | "compile-error"
  | "not-allowed"
  | "crash"
  | "out-of-moves"
  | "time-limit"
  | "memory-limit"
  | "locked"
  | "too-many-runs"
  | "runs-used-up"
  | "offline"
  | "server-error"
  | "same-code";

export type RunNote =
  | { readonly kind: "passed" }
  | { readonly kind: "ran" }
  | {
      readonly kind: "not-yet";
      readonly reason: NotYetReason;
      readonly line: string;
      readonly file: string | null;
      readonly codeLine: number | null;
    };

/**
 * APPROVED words (founder sprint 2026-12-22, words-for-approval.json "firstFail"; {total} is the challenge's real number of
 * hidden tests, the same count the "16 of 20 hidden tests passed" line shows). Added after that line on a challenge run
 * that failed its hidden tests, until the player has passed a challenge once (the screen decides: RunNoteOptions).
 */
export const FIRST_FAIL_LINE =
  "The game tries your code {total} times, each time with other fields or numbers. Each try is a hidden test, and your code has to pass all of them.";

/** APPROVED words ("sameCode"): Run was pressed with exactly the code of the last run that did not pass; no run is sent. */
export const SAME_CODE_LINE = "This is the same code as your last run, and it did not pass. Change a line first, then press Run.";

/** What the screen knows that the reply does not. */
export interface RunNoteOptions {
  /** Say what the hidden tests are after the count (firstFail): true until the player has passed a challenge once. */
  readonly explainHiddenTests?: boolean;
}

// "Out of ticks." on the visible field, "Out of ticks on another hidden test." on a hidden one (Harness.java).
const OUT_OF_TICKS_PREFIX = "Out of ticks";
/** The one check of a step run (engine StepSpec.CHECK_ID). */
const STEP_GOAL_CHECK = "matches-goal";
const ENTRY_POINT = "entry-point";
const COMPILER_CRASH = "compiler.crash";
const ENTRY_POINT_METHOD = /the method (.+)\.$/;
// javac names types in full ("java.lang.String"); the note uses the short name a player writes.
const PACKAGE_PREFIX = /\b(?:[a-z_$][\w$]*\.)+(?=[A-Z_$])/g;

const CRASH_REASONS: Readonly<Record<string, string>> = {
  ArrayIndexOutOfBoundsException: "an index is outside the list",
  IndexOutOfBoundsException: "an index is outside the list",
  StringIndexOutOfBoundsException: "an index is outside the list",
  NullPointerException: "something is null",
  ArithmeticException: "division by zero",
  StackOverflowError: "too many calls inside calls",
  NumberFormatException: "the text is not a number",
  ClassCastException: "a value has the wrong type",
  ConcurrentModificationException: "a list changed while it was being looped over",
};

function notYet(reason: NotYetReason, line: string, file: string | null = null, codeLine: number | null = null): RunNote {
  return { kind: "not-yet", reason, line, file, codeLine };
}

function positioned(diagnostic: Diagnostic | undefined): { file: string | null; codeLine: number | null } {
  if (diagnostic === undefined || diagnostic.file === null || diagnostic.line <= 0) {
    return { file: null, codeLine: null };
  }
  return { file: diagnostic.file, codeLine: diagnostic.line };
}

function crashReason(type: string): string {
  return Object.prototype.hasOwnProperty.call(CRASH_REASONS, type) ? CRASH_REASONS[type] : type;
}

function crashNote(error: RuntimeError | null): RunNote {
  const reason = error === null ? "something went wrong" : crashReason(error.type);
  if (error !== null && error.file !== null && error.line !== null && error.line > 0) {
    return notYet("crash", `Line ${error.line} crashed: ${reason}`, error.file, error.line);
  }
  return notYet("crash", `The code crashed: ${reason}`);
}

function withArticle(javacType: string): string {
  const type = javacType.replace(PACKAGE_PREFIX, "");
  return `${/^[aeiou]/i.test(type) ? "an" : "a"} ${type}`;
}

/**
 * A compile error as one plain line: compiler messages are translated, never shown raw (the raw message stays in
 * the screen's printout). PlayerCompiler renders javac's messages with Locale.ENGLISH, so these English forms are
 * stable; each was captured from JDK 17 javac with the engine's options on 2026-12-13 (tests/backend/runNote.test.ts).
 * Null when the table does not know the message, or when the line it needs is missing: the caller then says only
 * that the code does not compile.
 */
function plainCompileError(diagnostic: Diagnostic, codeLine: number | null): string | null {
  const message = diagnostic.message;
  const head = message.split("\n", 1)[0];
  if (diagnostic.code === ENTRY_POINT) {
    // The engine finds the entry point by reflection, so this error has no place; its message names the method.
    const method = ENTRY_POINT_METHOD.exec(message);
    return method === null ? message : `The code needs public class Strategy with the method ${method[1]}`;
  }
  if (diagnostic.code === COMPILER_CRASH) {
    return message;
  }
  if (diagnostic.code === "compiler.err.premature.eof") {
    return "The code ends too soon: a } is missing";
  }
  if (codeLine === null) {
    return null;
  }
  const at = `Line ${codeLine}`;
  switch (diagnostic.code) {
    case "compiler.err.expected": {
      const token = /^'(.)' expected$/.exec(head);
      if (token === null) {
        return null;
      }
      return token[1] === ";" ? `${at} is missing a ; at the end` : `${at} is missing a ${token[1]}`;
    }
    case "compiler.err.cant.resolve":
    case "compiler.err.cant.resolve.args":
    case "compiler.err.cant.resolve.location":
    case "compiler.err.cant.resolve.location.args": {
      const symbol = /^\s*symbol:\s+(variable|method|class)\s+([A-Za-z_$][\w$]*)/m.exec(message);
      if (symbol === null) {
        return null;
      }
      return `${at} ${symbol[1] === "method" ? "calls" : "uses"} ${symbol[2]}, which Java does not know. Check the spelling`;
    }
    case "compiler.err.prob.found.req": {
      const lossy = /^incompatible types: possible lossy conversion from (\S+) to (\S+)$/.exec(head);
      if (lossy !== null) {
        return `${at} turns ${withArticle(lossy[1])} into ${withArticle(lossy[2])} and could lose part of it`;
      }
      const mismatch = /^incompatible types: (\S+) cannot be converted to (\S+)$/.exec(head);
      if (mismatch === null) {
        return null;
      }
      return `${at} uses ${withArticle(mismatch[1])} where ${withArticle(mismatch[2])} is needed`;
    }
    case "compiler.err.missing.ret.stmt":
      return `The method that ends on line ${codeLine} must return a value`;
    case "compiler.err.unclosed.str.lit":
      return `${at} opens a " but never closes it`;
    case "compiler.err.var.might.not.have.been.initialized": {
      const variable = /^variable (\S+) might not have been initialized$/.exec(head);
      return variable === null ? null : `${at} uses ${variable[1]} before it has a value`;
    }
    default:
      return null;
  }
}

function okNote(response: RunResponseV2, options: RunNoteOptions): RunNote {
  const verdict = response.verdict;
  if (verdict === null) {
    return { kind: "ran" };
  }
  if (verdict.passed) {
    return { kind: "passed" };
  }
  // The engine encodes an exhausted tick budget in a hidden case as a failed `completes` check whose message
  // starts "Out of ticks" (Harness.java). That message is the only signal: a visible run that used all its
  // ticks proves nothing, since a passing run can end that way and `completes` also fails for other causes.
  const completes = verdict.checks.find((check) => check.id === "completes");
  if (completes !== undefined && !completes.passed && completes.message.startsWith(OUT_OF_TICKS_PREFIX)) {
    return notYet("out-of-moves", "Bossy ran out of moves before finishing");
  }
  // A step run (Tweak, Fix, Write) carries the engine's own words: the counterexample, or the Fix step's symptom.
  const goal = verdict.checks.find((check) => check.id === STEP_GOAL_CHECK);
  if (goal !== undefined) {
    const stopped = completes !== undefined && !completes.passed ? completes : goal;
    if (!stopped.passed && stopped.message.length > 0) {
      return notYet("checks-failed", stopped.message);
    }
  }
  if (verdict.cases.passed >= verdict.cases.total) {
    const failing = verdict.checks.find((check) => !check.passed);
    if (failing !== undefined && !failing.passed) {
      return notYet("structure-check", failing.message);
    }
  }
  // "Hidden tests", the pass sheet's word for the same count (founder ruling 2026-12-13); the reason id stays.
  const count = `${verdict.cases.passed} of ${verdict.cases.total} hidden tests passed`;
  return notYet("checks-failed", options.explainHiddenTests === true ? `${count}. ${FIRST_FAIL_LINE.replace("{total}", String(verdict.cases.total))}` : count);
}

/** The note for a Run pressed on the code of the last run that did not pass: nothing was sent. */
export function sameCodeNote(): RunNote {
  return notYet("same-code", SAME_CODE_LINE);
}

/**
 * Whether the reply judged the player's code, so it can be "the last run that did not pass": every status except the ones
 * where the server never looked at it (busy, runs used up, the challenge locked, a lost connection or a server error).
 */
export function judgedTheCode(response: RunResponseV2): boolean {
  switch (response.status) {
    case "ok":
    case "compile_error":
    case "gate_error":
    case "runtime_error":
    case "memory_limit":
      return true;
    case "time_limit":
      // run null: the limit struck before the player's own program began (a step's reference phase), so nothing of theirs was judged.
      return response.run !== null;
    case "objective_locked":
    case "runner_busy":
    case "quota_exhausted":
    case "infra_error":
      return false;
    default: {
      const unreachable: never = response.status;
      return unreachable;
    }
  }
}

export function runNote(response: RunResponseV2, options: RunNoteOptions = {}): RunNote {
  const status = response.status;
  const first = response.diagnostics[0];
  switch (status) {
    case "ok":
      return okNote(response, options);
    case "compile_error": {
      const error = response.diagnostics.find((diagnostic) => diagnostic.line > 0 && diagnostic.file !== null) ?? first;
      const where = positioned(error);
      const plain = error === undefined ? null : plainCompileError(error, where.codeLine);
      if (plain !== null) {
        return notYet("compile-error", plain, where.file, where.codeLine);
      }
      return where.codeLine === null
        ? notYet("compile-error", "The code does not compile")
        : notYet("compile-error", `Line ${where.codeLine} does not compile`, where.file, where.codeLine);
    }
    case "gate_error": {
      const where = positioned(first);
      const line = first !== undefined && first.message.length > 0 ? first.message : "The code uses something that is not allowed here";
      return notYet("not-allowed", line, where.file, where.codeLine);
    }
    case "runtime_error":
      return crashNote(response.run === null ? null : response.run.runtimeError);
    case "time_limit":
      // run null: the limit struck before the player's program began. That is not their loop: the same words as any server trouble.
      return response.run === null
        ? notYet("server-error", "Something went wrong on our side. Run again")
        : notYet("time-limit", "The code took too long. A loop may never end");
    case "memory_limit":
      return notYet("memory-limit", "The code used too much memory");
    case "objective_locked":
      return notYet("locked", "This challenge is not open yet");
    case "runner_busy":
      return notYet("too-many-runs", RUNNER_BUSY_MESSAGE);
    case "quota_exhausted":
      return notYet("runs-used-up", "The game's runs are used up for now. Try again later");
    case "infra_error":
      return first !== undefined && first.code === INFRA_NETWORK
        ? notYet("offline", "The game could not reach the server. Check your connection")
        : notYet("server-error", "Something went wrong on our side. Run again");
    default: {
      const unreachable: never = status;
      return unreachable;
    }
  }
}
