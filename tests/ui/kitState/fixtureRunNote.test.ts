// @vitest-environment node
import { describe, expect, it } from "vitest";
import lines from "@/fixtures/ui/run-note-lines.json";
import { FIXTURE_NOTE_SAMPLES, fixtureRunNote } from "@/lib/ui/kit/fixtureRunNote";
import type { NotYetNote, RunNoteReason } from "@/lib/ui/kit/runNote";
import { INFRA_NETWORK, INFRA_RUNNER, type Diagnostic, type RunResponseV2, type Verdict } from "@/lib/ui/runTypes";
import { realResponse } from "../lib/kitReplies";

function notYet(reason: RunNoteReason, line: string, file: string | null = null, codeLine: number | null = null): NotYetNote {
  return { kind: "not-yet", reason, line, file, codeLine };
}

function diagnostic(patch: Partial<Diagnostic>): Diagnostic {
  return { code: "compiler.err.expected", file: "Strategy.java", line: 3, col: 9, endLine: 3, endCol: 10, message: "';' expected", ...patch };
}

/** A real reply with its status and parts changed: fixtureRunNote reads only the status, diagnostics, verdict and runtime error. */
function reply(patch: Partial<RunResponseV2>): RunResponseV2 {
  return { ...realResponse("harvestStarter"), ...patch };
}

function verdictWith(patch: Partial<Verdict>): Verdict {
  const verdict = realResponse("harvestStarter").verdict;
  if (verdict === null) throw new Error("the starter reply has a verdict");
  return { ...verdict, ...patch };
}

describe("fixtureRunNote: backend's runNote (ce289ee) mirrored, with its lines from fixtures/ui", () => {
  it("passes a passing reply and says only 'ran' when there is no verdict (the free plot)", () => {
    expect(fixtureRunNote(realResponse("harvestReference"))).toEqual({ kind: "passed" });
    expect(fixtureRunNote(reply({ verdict: null }))).toEqual({ kind: "ran" });
  });

  it("counts the checks of a run that did not pass", () => {
    expect(fixtureRunNote(realResponse("harvestStarter"))).toEqual(notYet("checks-failed", "0 of 24 checks passed"));
    expect(fixtureRunNote(realResponse("splitReference"))).toEqual({ kind: "passed" });
  });

  it("says Bossy ran out of moves only from the engine's 'Out of ticks.' on a failed completes check", () => {
    const outOfTicks = verdictWith({
      checks: [
        { id: "completes", passed: false, message: "Out of ticks. For the 9 by 1 field your code used every tick." },
        { id: "harvested-the-run", passed: true, message: null },
      ],
    });
    expect(fixtureRunNote(reply({ verdict: outOfTicks }))).toEqual(notYet("out-of-moves", "Bossy ran out of moves before finishing"));
    const otherCause = verdictWith({ checks: [{ id: "completes", passed: false, message: "A case threw an exception." }] });
    expect(fixtureRunNote(reply({ verdict: otherCause }))).toMatchObject({ reason: "checks-failed" });
  });

  it("gives a structure check's own message when every case passed", () => {
    const message = "No loop. Put the harvest inside a while loop.";
    const verdict = verdictWith({
      cases: { passed: 24, total: 24 },
      checks: [
        { id: "completes", passed: true, message: null },
        { id: "harvested-in-a-loop", passed: false, message },
      ],
    });
    expect(fixtureRunNote(reply({ verdict }))).toEqual(notYet("structure-check", message));
  });

  it("places a compile error on its line, and says the code does not compile when it has no place", () => {
    const symbol = { code: "compiler.err.cant.resolve.location", message: "cannot find symbol" };
    const placed = reply({
      status: "compile_error",
      run: null,
      verdict: null,
      diagnostics: [diagnostic({ ...symbol, line: 0, file: null }), diagnostic(symbol)],
    });
    expect(fixtureRunNote(placed)).toEqual(notYet("compile-error", "Line 3 does not compile", "Strategy.java", 3));
    const unplaced = reply({ status: "compile_error", run: null, verdict: null, diagnostics: [diagnostic({ ...symbol, line: 0, file: null })] });
    expect(fixtureRunNote(unplaced)).toEqual(notYet("compile-error", "The code does not compile"));
  });

  it("says which line is missing a semicolon, in backend's words for javac's ';' expected", () => {
    const missing = reply({ status: "compile_error", run: null, verdict: null, diagnostics: [diagnostic({ line: 4, endLine: 4 })] });
    expect(fixtureRunNote(missing)).toEqual(notYet("compile-error", "Line 4 is missing a ; at the end", "Strategy.java", 4));
    const unplaced = reply({ status: "compile_error", run: null, verdict: null, diagnostics: [diagnostic({ line: 0, file: null })] });
    expect(fixtureRunNote(unplaced)).toEqual(notYet("compile-error", "The code does not compile"));
  });

  it("gives a refused rule's own message, placed where the engine put it", () => {
    const gate = realResponse("sweepStarter");
    const [rule] = gate.diagnostics;
    expect(fixtureRunNote(gate)).toEqual(notYet("not-allowed", rule?.message ?? "", "Strategy.java", 1));
    const unnamed = { ...gate, diagnostics: [diagnostic({ code: "forbidden-symbol", message: "" })] };
    expect(fixtureRunNote(unnamed)).toEqual(notYet("not-allowed", "The code uses something that is not allowed here", "Strategy.java", 3));
  });

  it("names a crash in plain words, on its line when the engine knows it", () => {
    const base = realResponse("harvestStarter");
    const run = base.run;
    if (run === null) throw new Error("the starter reply has a run");
    const crash = (type: string, line: number | null): RunResponseV2 => ({
      ...base,
      status: "runtime_error",
      run: { ...run, runtimeError: { type, message: "", file: line === null ? null : "Strategy.java", line } },
    });
    expect(fixtureRunNote(crash("NullPointerException", 5))).toEqual(notYet("crash", "Line 5 crashed: something is null", "Strategy.java", 5));
    expect(fixtureRunNote(crash("IllegalStateException", null))).toEqual(notYet("crash", "The code crashed: IllegalStateException"));
    expect(fixtureRunNote({ ...base, status: "runtime_error", run: null })).toEqual(notYet("crash", "The code crashed: something went wrong"));
  });

  it("has one line for each limit and server answer", () => {
    const empty = { run: null, verdict: null, diagnostics: [] };
    expect(fixtureRunNote(reply({ ...empty, status: "time_limit" }))).toEqual(notYet("time-limit", "The code took too long. A loop may never end"));
    expect(fixtureRunNote(reply({ ...empty, status: "memory_limit" }))).toEqual(notYet("memory-limit", "The code used too much memory"));
    expect(fixtureRunNote(reply({ ...empty, status: "objective_locked" }))).toEqual(notYet("locked", "This challenge is not open yet"));
    expect(fixtureRunNote(reply({ ...empty, status: "runner_busy" }))).toEqual(
      notYet("too-many-runs", "Too many runs in a short time. Wait a moment and run again."),
    );
    expect(fixtureRunNote(reply({ ...empty, status: "quota_exhausted" }))).toEqual(
      notYet("runs-used-up", "The game's runs are used up for now. Try again later"),
    );
    const network = reply({ ...empty, status: "infra_error", diagnostics: [diagnostic({ code: INFRA_NETWORK, line: 0, file: null })] });
    expect(fixtureRunNote(network)).toEqual(notYet("offline", "The game could not reach the server. Check your connection"));
    const runner = reply({ ...empty, status: "infra_error", diagnostics: [diagnostic({ code: INFRA_RUNNER, line: 0, file: null })] });
    expect(fixtureRunNote(runner)).toEqual(notYet("server-error", "Something went wrong on our side. Run again"));
  });

  it("reads its lines from the labelled fixture", () => {
    expect(lines.label).toBe("FIXTURE");
    const note = fixtureRunNote(reply({ status: "time_limit", run: null, verdict: null, diagnostics: [] }));
    expect(note).toMatchObject({ line: lines.lines["time-limit"] });
  });
});

describe("FIXTURE_NOTE_SAMPLES: the four not-passed sample states, keyed by reason", () => {
  it("holds runNote-shaped notes whose reason is their key, in backend's words with the sample's numbers", () => {
    expect(Object.keys(FIXTURE_NOTE_SAMPLES)).toEqual(["checks-failed", "compile-error", "time-limit", "too-many-runs"]);
    for (const [reason, note] of Object.entries(FIXTURE_NOTE_SAMPLES)) {
      expect(note.kind).toBe("not-yet");
      expect(note.reason).toBe(reason);
    }
    expect(FIXTURE_NOTE_SAMPLES["checks-failed"].line).toBe("3 of 10 checks passed");
    expect(FIXTURE_NOTE_SAMPLES["compile-error"]).toEqual(notYet("compile-error", "Line 4 is missing a ; at the end", "Strategy.java", 4));
    expect(FIXTURE_NOTE_SAMPLES["time-limit"].line).toBe(lines.lines["time-limit"]);
    expect(FIXTURE_NOTE_SAMPLES["too-many-runs"].line).toBe(lines.lines["too-many-runs"]);
  });
});
