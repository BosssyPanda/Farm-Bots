/**
 * FIXTURE: the run note until the reconcile. A mirror of backend's runNote (lib/client/runNote.ts at ce289ee,
 * plus backend's two later lines from the coordinator's correction: time-limit, and the compile line for javac's
 * ';' expected): the same reasons, rules and places, with every line read from fixtures/ui/run-note-lines.json,
 * where they stand word for word as backend wrote them (DRAFT). chore/m2-reconcile replaces this file with the import of
 * backend's runNote; the kit reads only the RunNote shape (runNote.ts), so the screen does not change.
 *
 * FIXTURE_NOTE_SAMPLES are the four not-passed sample states that /dev/kit and /dev/island/home-farm show,
 * from the same file: backend's words with the sample's numbers.
 */
import notes from "@/fixtures/ui/run-note-lines.json";
import { INFRA_NETWORK, type Diagnostic, type RunResponseV2, type RuntimeError, type Verdict } from "@/lib/ui/runTypes";
import type { NotYetNote, RunNote, RunNoteReason } from "./runNote";

export type FixtureSampleReason = keyof typeof notes.samples;

/** The engine's own words for an exhausted tick budget in a hidden case (backend runNote, Harness.java). */
const OUT_OF_TICKS_PREFIX = "Out of ticks.";
/** javac's message for a missing semicolon, which backend says in plain words. */
const MISSING_SEMICOLON = "';' expected";
const PLACEHOLDER = /\{(\w+)\}/g;
const LINES = notes.lines;
const CRASH_REASONS: Readonly<Record<string, string>> = notes.crashReasons;

export const FIXTURE_NOTE_SAMPLES: Readonly<Record<FixtureSampleReason, NotYetNote>> = {
  "checks-failed": { ...notes.samples["checks-failed"], kind: "not-yet", reason: "checks-failed" },
  "compile-error": { ...notes.samples["compile-error"], kind: "not-yet", reason: "compile-error" },
  "time-limit": { ...notes.samples["time-limit"], kind: "not-yet", reason: "time-limit" },
  "too-many-runs": { ...notes.samples["too-many-runs"], kind: "not-yet", reason: "too-many-runs" },
};

/** Fills a line's {name} places from the reply; a place with no value is a fixture bug and throws. */
function fill(template: string, values: Readonly<Record<string, string | number>> = {}): string {
  return template.replace(PLACEHOLDER, (_match: string, name: string): string => {
    const value = values[name];
    if (value === undefined) throw new Error(`the FIXTURE run-note line "${template}" needs a value for {${name}}`);
    return String(value);
  });
}

function notYet(reason: RunNoteReason, line: string, file: string | null = null, codeLine: number | null = null): NotYetNote {
  return { kind: "not-yet", reason, line, file, codeLine };
}

/** A diagnostic's place in the code: file and line, or none when it has no file or no line. */
function placeOf(diagnostic: Diagnostic | undefined): { readonly file: string | null; readonly codeLine: number | null } {
  if (diagnostic === undefined || diagnostic.file === null || diagnostic.line <= 0) return { file: null, codeLine: null };
  return { file: diagnostic.file, codeLine: diagnostic.line };
}

function verdictNote(verdict: Verdict): RunNote {
  if (verdict.passed) return { kind: "passed" };
  const completes = verdict.checks.find((check) => check.id === "completes");
  if (completes !== undefined && !completes.passed && completes.message.startsWith(OUT_OF_TICKS_PREFIX)) {
    return notYet("out-of-moves", LINES["out-of-moves"]);
  }
  if (verdict.cases.passed >= verdict.cases.total) {
    const failing = verdict.checks.find((check) => !check.passed);
    if (failing !== undefined && !failing.passed) return notYet("structure-check", fill(LINES["structure-check"], { message: failing.message }));
  }
  return notYet("checks-failed", fill(LINES["checks-failed"], { passed: verdict.cases.passed, total: verdict.cases.total }));
}

function compileNote(diagnostics: readonly Diagnostic[]): NotYetNote {
  const placed = diagnostics.find((diagnostic) => diagnostic.line > 0 && diagnostic.file !== null) ?? diagnostics[0];
  const { file, codeLine } = placeOf(placed);
  if (codeLine === null) return notYet("compile-error", LINES["compile-error"].unplaced);
  const words = placed?.message === MISSING_SEMICOLON ? LINES["compile-error"]["missing-semicolon"] : LINES["compile-error"].placed;
  return notYet("compile-error", fill(words, { line: codeLine }), file, codeLine);
}

function gateNote(rule: Diagnostic | undefined): NotYetNote {
  const { file, codeLine } = placeOf(rule);
  const line = rule !== undefined && rule.message.length > 0 ? fill(LINES["not-allowed"].named, { message: rule.message }) : LINES["not-allowed"].unnamed;
  return notYet("not-allowed", line, file, codeLine);
}

function crashNote(error: RuntimeError | null): NotYetNote {
  const reason = error === null ? notes.crashUnknown : (CRASH_REASONS[error.type] ?? error.type);
  if (error !== null && error.file !== null && error.line !== null && error.line > 0) {
    return notYet("crash", fill(LINES.crash.placed, { line: error.line, reason }), error.file, error.line);
  }
  return notYet("crash", fill(LINES.crash.unplaced, { reason }));
}

export function fixtureRunNote(response: RunResponseV2): RunNote {
  const status = response.status;
  switch (status) {
    case "ok":
      return response.verdict === null ? { kind: "ran" } : verdictNote(response.verdict);
    case "compile_error":
      return compileNote(response.diagnostics);
    case "gate_error":
      return gateNote(response.diagnostics[0]);
    case "runtime_error":
      return crashNote(response.run === null ? null : response.run.runtimeError);
    case "time_limit":
      return notYet("time-limit", LINES["time-limit"]);
    case "memory_limit":
      return notYet("memory-limit", LINES["memory-limit"]);
    case "objective_locked":
      return notYet("locked", LINES.locked);
    case "runner_busy":
      return notYet("too-many-runs", LINES["too-many-runs"]);
    case "quota_exhausted":
      return notYet("runs-used-up", LINES["runs-used-up"]);
    case "infra_error":
      return response.diagnostics[0]?.code === INFRA_NETWORK ? notYet("offline", LINES.offline) : notYet("server-error", LINES["server-error"]);
    default: {
      const unknown: never = status;
      throw new Error(`fixtureRunNote has no note for status ${String(unknown)}`);
    }
  }
}
