// @vitest-environment node
import { describe, expect, it } from "vitest";
import { printoutDetail } from "@/lib/ui/kit/printoutDetail";
import type { NotYetNote, RunNote } from "@/lib/ui/kit/runNote";
import type { Diagnostic, RunResponseV2 } from "@/lib/ui/runTypes";
import { realResponse } from "../lib/kitReplies";

const CHECKS: NotYetNote = { kind: "not-yet", reason: "checks-failed", line: "0 of 24 checks passed", file: null, codeLine: null };
const PASSED: RunNote = { kind: "passed" };

function compileError(diagnostics: readonly Diagnostic[]): RunResponseV2 {
  return { ...realResponse("harvestStarter"), status: "compile_error", run: null, verdict: null, diagnostics };
}

describe("printoutDetail: the strip's detail block, as data (its words are copy)", () => {
  it("gives the first failed check's message for a run that did not pass", () => {
    expect(printoutDetail(realResponse("harvestStarter"), CHECKS)).toEqual({
      kind: "check",
      message:
        "Missed a crop. For the 9 by 1 field with 8 ripe crops in a row your code left the carrot on (1, 0); harvest every ripe crop from (0, 0) east to the first empty tile, (8, 0).",
    });
  });

  it("leaves the detail out when the note already is that message (a structure check)", () => {
    const response = realResponse("harvestStarter");
    const failing = response.verdict?.checks.find((check) => !check.passed);
    const structure: NotYetNote = { ...CHECKS, reason: "structure-check", line: failing?.message ?? "" };
    expect(printoutDetail(response, structure)).toBeNull();
  });

  it("lists Java's messages for a compile error, with their places", () => {
    const at: Diagnostic = { code: "compiler.err.expected", file: "Strategy.java", line: 4, col: 31, endLine: 4, endCol: 32, message: "';' expected" };
    const nowhere: Diagnostic = { ...at, file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "class, interface or enum expected" };
    expect(printoutDetail(compileError([at, nowhere]), CHECKS)).toEqual({
      kind: "java",
      messages: [
        { line: 4, col: 31, message: "';' expected" },
        { line: 0, col: 0, message: "class, interface or enum expected" },
      ],
    });
    expect(printoutDetail(compileError([]), CHECKS)).toBeNull();
  });

  it("names the exception that ended a crashed run", () => {
    const base = realResponse("harvestStarter");
    if (base.run === null) throw new Error("the starter reply has a run");
    const crashed: RunResponseV2 = {
      ...base,
      status: "runtime_error",
      run: { ...base.run, runtimeError: { type: "ArithmeticException", message: "/ by zero", file: "Strategy.java", line: 3 } },
    };
    expect(printoutDetail(crashed, CHECKS)).toEqual({ kind: "crash", type: "ArithmeticException", message: "/ by zero" });
    expect(printoutDetail({ ...crashed, run: null }, CHECKS)).toBeNull();
  });

  it("has no detail for a pass, a refused rule (the note carries its message) or a limit", () => {
    expect(printoutDetail(realResponse("harvestReference"), PASSED)).toBeNull();
    expect(printoutDetail(realResponse("sweepStarter"), CHECKS)).toBeNull();
    expect(printoutDetail({ ...realResponse("harvestStarter"), status: "time_limit", verdict: null }, CHECKS)).toBeNull();
  });
});
