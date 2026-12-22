import { describe, expect, it } from "vitest";
import { judgedTheCode, runNote } from "@/lib/client/runNote";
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

  it("checks-failed: counts the hidden tests, in the pass sheet's word (founder ruling 2026-12-13)", () => {
    expect(runNote(asResponse(envelope(sub, { passed: false })))).toEqual(notYet("checks-failed", "16 of 20 hidden tests passed"));
  });

  it("a step run: the matches-goal message is the line, whole (the counterexample, or a Fix step's symptom)", () => {
    const counterexample = "Wrong result. For the 5 by 2 field your code left corn at (1, 0); the goal has wheat there.";
    const response = withVerdict({
      cases: { passed: 0, total: 3 },
      checks: [
        { id: "completes", passed: true, message: null },
        { id: "matches-goal", passed: false, message: counterexample },
      ],
    });
    expect(runNote(response)).toEqual(notYet("checks-failed", counterexample));
    const symptom = withVerdict({
      cases: { passed: 1, total: 3 },
      checks: [
        { id: "completes", passed: true, message: null },
        { id: "matches-goal", passed: false, message: "Bossy leaves the last tile bare." },
      ],
    });
    expect(runNote(symptom)).toEqual(notYet("checks-failed", "Bossy leaves the last tile bare."));
  });

  it("a step run whose case did not finish shows why it did not finish, not the unjudged goal check", () => {
    const response = withVerdict({
      cases: { passed: 0, total: 3 },
      checks: [
        { id: "completes", passed: false, message: "Too slow. For the 5 by 2 field your code ran longer than 0.25 seconds." },
        { id: "matches-goal", passed: false, message: "Not checked. For the 5 by 2 field your code did not finish, so this check could not judge it." },
      ],
    });
    expect(runNote(response)).toEqual(notYet("checks-failed", "Too slow. For the 5 by 2 field your code ran longer than 0.25 seconds."));
  });

  it("a step run that ran out of ticks is still out-of-moves", () => {
    const response = withVerdict({
      checks: [
        { id: "completes", passed: false, message: "Out of ticks. For the 5 by 2 field your code used all 600 ticks before doubleIt returned." },
        { id: "matches-goal", passed: false, message: "Not checked. x" },
      ],
    });
    expect(runNote(response)).toEqual(notYet("out-of-moves", "Bossy ran out of moves before finishing"));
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

  it("out-of-moves: also when only a hidden test ran out, which the engine words as another hidden test", () => {
    const response = withVerdict({
      checks: [
        {
          id: "completes",
          passed: false,
          message: "Out of ticks on another hidden test. For the 9 by 1 field your code used all 500 ticks before count returned.",
        },
      ],
    });
    expect(runNote(response)).toEqual(notYet("out-of-moves", "Bossy ran out of moves before finishing"));
  });

  it("a visible run that used all its ticks is not out-of-moves when completes failed for another cause", () => {
    const response = withVerdict({}, { ticks: 5000, tickLimit: 5000 });
    expect(runNote(response)).toEqual(notYet("checks-failed", "16 of 20 hidden tests passed"));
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

  describe("compile-error in plain words", () => {
    // Each message is javac's own, captured on 2026-12-13 from JDK 17 javac with the engine's options (-g -proc:none):
    // PlayerCompiler passes getMessage(Locale.ENGLISH) through unchanged. tests/engine/local-runner.test.mjs runs
    // the same mistakes through the real engine.
    const at4 = (code: string, message: string) => bare("compile_error", [diagnostic({ code, message })]);

    it.each([
      ["compiler.err.expected", "';' expected", "Line 4 is missing a ; at the end"],
      ["compiler.err.expected", "')' expected", "Line 4 is missing a )"],
      ["compiler.err.cant.resolve.location.args", "cannot find symbol\n  symbol:   method moveEst()\n  location: variable drone of type Drone",
        "Line 4 calls moveEst, which Java does not know. Check the spelling"],
      ["compiler.err.cant.resolve.location.args", "cannot find symbol\n  symbol:   method plantt(int)\n  location: variable drone of type Drone",
        "Line 4 calls plantt, which Java does not know. Check the spelling"],
      ["compiler.err.cant.resolve.location", "cannot find symbol\n  symbol:   variable z\n  location: class Strategy",
        "Line 4 uses z, which Java does not know. Check the spelling"],
      ["compiler.err.cant.resolve.location", "cannot find symbol\n  symbol:   class Crops\n  location: class Strategy",
        "Line 4 uses Crops, which Java does not know. Check the spelling"],
      ["compiler.err.prob.found.req", "incompatible types: java.lang.String cannot be converted to int", "Line 4 uses a String where an int is needed"],
      ["compiler.err.prob.found.req", "incompatible types: int cannot be converted to boolean", "Line 4 uses an int where a boolean is needed"],
      ["compiler.err.prob.found.req", "incompatible types: java.util.ArrayList<java.lang.Integer> cannot be converted to int",
        "Line 4 uses an ArrayList<Integer> where an int is needed"],
      ["compiler.err.prob.found.req", "incompatible types: possible lossy conversion from double to int",
        "Line 4 turns a double into an int and could lose part of it"],
      ["compiler.err.missing.ret.stmt", "missing return statement", "The method that ends on line 4 must return a value"],
      ["compiler.err.unclosed.str.lit", "unclosed string literal", "Line 4 opens a \" but never closes it"],
      ["compiler.err.premature.eof", "reached end of file while parsing", "The code ends too soon: a } is missing"],
      ["compiler.err.var.might.not.have.been.initialized", "variable x might not have been initialized", "Line 4 uses x before it has a value"],
    ])("%s: %s", (code, message, line) => {
      expect(runNote(at4(code, message))).toEqual(notYet("compile-error", line, "Strategy.java", 4));
    });

    it.each([
      ["compiler.err.expected", "<identifier> expected"],
      ["compiler.err.expected4", "class, interface, enum, or record expected"],
      ["compiler.err.not.stmt", "not a statement"],
      ["compiler.err.prob.found.req", "incompatible types: unexpected return value"],
      ["compiler.err.cant.resolve.location", "cannot find symbol"],
    ])("a message the table does not know keeps the plain fallback: %s: %s", (code, message) => {
      expect(runNote(at4(code, message))).toEqual(notYet("compile-error", "Line 4 does not compile", "Strategy.java", 4));
    });

    it("a line-bound message without a place falls back to the code as a whole", () => {
      const unplaced = diagnostic({ code: "compiler.err.expected", message: "';' expected", file: null, line: 0, col: 0, endLine: 0, endCol: 0 });
      expect(runNote(bare("compile_error", [unplaced]))).toEqual(notYet("compile-error", "The code does not compile"));
    });

    it("the first placed error decides, as javac's later errors often follow from it", () => {
      const first = diagnostic({ code: "compiler.err.expected", message: "<identifier> expected", line: 3 });
      const second = diagnostic({ code: "compiler.err.prob.found.req", message: "incompatible types: int cannot be converted to boolean", line: 5 });
      expect(runNote(bare("compile_error", [first, second]))).toEqual(notYet("compile-error", "Line 3 does not compile", "Strategy.java", 3));
    });

    it("entry-point: names the method the engine looked for, with no place (it is found by reflection, not at a line)", () => {
      const nowhere = { file: null, line: 0, col: 0, endLine: 0, endCol: 0 };
      const run = diagnostic({ code: "entry-point", ...nowhere, message: "Strategy.java needs public class Strategy with a public no-argument "
        + "constructor and the method public void run(Drone drone, Farm farm)." });
      expect(runNote(bare("compile_error", [run]))).toEqual(
        notYet("compile-error", "The code needs public class Strategy with the method public void run(Drone drone, Farm farm)"),
      );
      const harness = { ...run, message: "Strategy.java needs public class Strategy with a public no-argument constructor and the method int packs(int)." };
      expect(runNote(bare("compile_error", [harness]))).toEqual(
        notYet("compile-error", "The code needs public class Strategy with the method int packs(int)"),
      );
      const other = { ...run, message: "Strategy.java needs public class Strategy." };
      expect(runNote(bare("compile_error", [other]))).toEqual(notYet("compile-error", "Strategy.java needs public class Strategy."));
    });

    it("compiler.crash: the engine's own plain sentence, with no place", () => {
      const message = "The compiler could not handle this code; simplify deeply nested code.";
      const crash = diagnostic({ code: "compiler.crash", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message });
      expect(runNote(bare("compile_error", [crash]))).toEqual(notYet("compile-error", message));
    });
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

  it("time-limit: the player's program ran (run present): the loop words", () => {
    const ran = { ...bare("time_limit"), run: { frames: [] } } as unknown as RunResponseV2;
    expect(runNote(ran)).toEqual(notYet("time-limit", "The code took too long. A loop may never end"));
    expect(judgedTheCode(ran)).toBe(true);
  });

  it("time-limit with run null: the limit struck before the player's program began: infra_error's words, nothing judged", () => {
    expect(runNote(bare("time_limit"))).toEqual(notYet("server-error", "Something went wrong on our side. Run again"));
    expect(judgedTheCode(bare("time_limit"))).toBe(false);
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
