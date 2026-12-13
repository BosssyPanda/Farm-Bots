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
  | "server-error";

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

const OUT_OF_TICKS_PREFIX = "Out of ticks.";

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

function okNote(response: RunResponseV2): RunNote {
  const verdict = response.verdict;
  if (verdict === null) {
    return { kind: "ran" };
  }
  if (verdict.passed) {
    return { kind: "passed" };
  }
  // The engine encodes an exhausted tick budget in a hidden case as a failed `completes` check whose message
  // starts "Out of ticks." (Harness.java); the visible run also reaching run.tickLimit backs it up.
  const completes = verdict.checks.find((check) => check.id === "completes");
  const completesFailed = completes !== undefined && !completes.passed;
  const budgetSpent = response.run !== null && response.run.ticks >= response.run.tickLimit;
  if (completesFailed && (completes.message.startsWith(OUT_OF_TICKS_PREFIX) || budgetSpent)) {
    return notYet("out-of-moves", "Bossy ran out of moves before finishing");
  }
  if (verdict.cases.passed >= verdict.cases.total) {
    const failing = verdict.checks.find((check) => !check.passed);
    if (failing !== undefined && !failing.passed) {
      return notYet("structure-check", failing.message);
    }
  }
  return notYet("checks-failed", `${verdict.cases.passed} of ${verdict.cases.total} checks passed`);
}

export function runNote(response: RunResponseV2): RunNote {
  const status = response.status;
  const first = response.diagnostics[0];
  switch (status) {
    case "ok":
      return okNote(response);
    case "compile_error": {
      const error = response.diagnostics.find((diagnostic) => diagnostic.line > 0 && diagnostic.file !== null) ?? first;
      const where = positioned(error);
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
      return notYet("time-limit", "The code took too long. Does a loop never end?");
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
