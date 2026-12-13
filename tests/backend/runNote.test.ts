import { describe, expect, it } from "vitest";
import { runNote } from "@/lib/client/runNote";
import { INFRA_NETWORK, INFRA_RUNNER, RUNNER_BUSY_MESSAGE, type Diagnostic, type RunResponseV2 } from "@/lib/runner/contract";
import { envelope, routeInfraError, submission } from "./fixtures/runReplies";

const sub = submission();
const asResponse = (value: Record<string, unknown>): RunResponseV2 => value as unknown as RunResponseV2;

function diagnostic(over: Partial<Diagnostic> = {}): Diagnostic {
  return { code: "x", file: "Strategy.java", line: 4, col: 1, endLine: 4, endCol: 5, message: "msg", ...over };
}

/** A reply that never reached an engine: no run, no verdict. */
function bare(status: string, diagnostics: Diagnostic[] = []): RunResponseV2 {
  return asResponse({
    v: 2, runId: null, objectiveId: "first-sprout", status, diagnostics, run: null, verdict: null,
    meta: { engineHash: "", elapsedMs: 1, frameBytes: 0 },
  });
}

const notYet = (reason: string, line: string, file: string | null = null, codeLine: number | null = null) => ({
  kind: "not-yet", reason, line, file, codeLine,
});

function withVerdict(verdict: Record<string, unknown>, runPart: Record<string, unknown> = {}): RunResponseV2 {
  const base = envelope(sub, { passed: false, runPart });
  return asResponse({ ...base, verdict: { ...(base.verdict as Record<string, unknown>), ...verdict } });
}

describe("runNote", () => {
  it("passed", () => {
    expect(runNote(asResponse(envelope(sub, { passed: true })))).toEqual({ kind: "passed" });
  });

  it("ran: ok with no verdict (free plot)", () => {
    expect(runNote(asResponse(envelope(sub, { overrides: { verdict: null } })))).toEqual({ kind: "ran" });
  });

  it("checks-failed: counts the hidden cases", () => {
    expect(runNote(asResponse(envelope(sub, { passed: false })))).toEqual(notYet("checks-failed", "16 of 20 checks passed"));
  });

  it("structure-check: all cases passed, the first failing check's own message", () => {
    const response = withVerdict({
      cases: { passed: 20, total: 20 },
      checks: [
        { id: "completes", passed: true, message: null },
        { id: "a", passed: true, message: null },
        { id: "uses-loop", passed: false, message: "Use a loop to do this." },
        { id: "b", passed: false, message: "Second failure." },
      ],
    });
    expect(runNote(response)).toEqual(notYet("structure-check", "Use a loop to do this."));
  });

  it("out-of-moves: the completes check says Out of ticks", () => {
    const response = withVerdict({
      checks: [{ id: "completes", passed: false, message: "Out of ticks. For case 2 your code used all 500 ticks." }],
    });
    expect(runNote(response)).toEqual(notYet("out-of-moves", "Bossy ran out of moves before finishing"));
  });

  it("a visible run that used all its ticks is not out-of-moves when completes failed for another cause", () => {
    const response = withVerdict({}, { ticks: 5000, tickLimit: 5000 });
    expect(runNote(response)).toEqual(notYet("checks-failed", "16 of 20 checks passed"));
  });

  it("compile-error with a line", () => {
    expect(runNote(bare("compile_error", [diagnostic({ line: 7 })]))).toEqual(
      notYet("compile-error", "Line 7 does not compile", "Strategy.java", 7),
    );
  });

  it("compile-error without a line", () => {
    expect(runNote(bare("compile_error", [diagnostic({ file: null, line: 0 })]))).toEqual(
      notYet("compile-error", "The code does not compile"),
    );
    expect(runNote(bare("compile_error"))).toEqual(notYet("compile-error", "The code does not compile"));
  });

  it("not-allowed: the Gate's first message with its position", () => {
    const response = bare("gate_error", [diagnostic({ code: "feature-locked", line: 3, message: "ArrayList is not unlocked yet." })]);
    expect(runNote(response)).toEqual(notYet("not-allowed", "ArrayList is not unlocked yet.", "Strategy.java", 3));
  });

  it("not-allowed without a place: a whole-program refusal has a null file and a null codeLine, together", () => {
    // The engine gives a refusal about the whole program (a missing loop inside a loop, a missing method) no file and line 0.
    const message = "This objective needs a loop inside another loop in the same method, in code that runs.";
    const whole = diagnostic({ code: "requires-nested-loop", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message });
    expect(runNote(bare("gate_error", [whole]))).toEqual(notYet("not-allowed", message, null, null));
    // A file without a line is not a place either: both fields stay null.
    expect(runNote(bare("gate_error", [{ ...whole, file: "Strategy.java" }]))).toEqual(notYet("not-allowed", message, null, null));
  });

  describe("crash", () => {
    const crash = (type: string, file: string | null = "Strategy.java", line: number | null = 5) =>
      runNote(asResponse(envelope(sub, { status: "runtime_error", runPart: { runtimeError: { type, message: "", file, line } } })));

    it.each([
      ["ArrayIndexOutOfBoundsException", "an index is outside the list"],
      ["IndexOutOfBoundsException", "an index is outside the list"],
      ["StringIndexOutOfBoundsException", "an index is outside the list"],
      ["NullPointerException", "something is null"],
      ["ArithmeticException", "division by zero"],
      ["StackOverflowError", "too many calls inside calls"],
      ["NumberFormatException", "the text is not a number"],
      ["ClassCastException", "a value has the wrong type"],
      ["ConcurrentModificationException", "a list changed while it was being looped over"],
      ["IllegalStateException", "IllegalStateException"],
    ])("%s", (type, plain) => {
      expect(crash(type)).toEqual(notYet("crash", `Line 5 crashed: ${plain}`, "Strategy.java", 5));
    });

    it("without a line", () => {
      expect(crash("NullPointerException", null, null)).toEqual(notYet("crash", "The code crashed: something is null"));
    });

    it("a name from Object's own keys is not a mapping", () => {
      expect(crash("toString")).toEqual(notYet("crash", "Line 5 crashed: toString", "Strategy.java", 5));
    });
  });

  it("time-limit", () => {
    expect(runNote(bare("time_limit"))).toEqual(notYet("time-limit", "The code took too long. Does a loop never end?"));
  });

  it("memory-limit", () => {
    expect(runNote(bare("memory_limit"))).toEqual(notYet("memory-limit", "The code used too much memory"));
  });

  it("locked", () => {
    expect(runNote(bare("objective_locked"))).toEqual(notYet("locked", "This challenge is not open yet"));
  });

  it("too-many-runs", () => {
    expect(runNote(bare("runner_busy"))).toEqual(notYet("too-many-runs", RUNNER_BUSY_MESSAGE));
  });

  it("runs-used-up", () => {
    expect(runNote(bare("quota_exhausted"))).toEqual(notYet("runs-used-up", "The game's runs are used up for now. Try again later"));
  });

  it("offline: infra-network", () => {
    const response = bare("infra_error", [diagnostic({ code: INFRA_NETWORK, file: null, line: 0 })]);
    expect(runNote(response)).toEqual(notYet("offline", "The game could not reach the server. Check your connection"));
  });

  it("server-error: any other infra_error", () => {
    expect(runNote(asResponse(routeInfraError(INFRA_RUNNER)))).toEqual(notYet("server-error", "Something went wrong on our side. Run again"));
  });
});
