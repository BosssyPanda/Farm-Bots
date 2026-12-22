// @vitest-environment node
import { describe, expect, it } from "vitest";
import samples from "@/fixtures/ui/run-note-lines.json";
import { runNote } from "@/lib/client/runNote";
import { FIXTURE_NOTE_SAMPLES } from "@/lib/ui/kit/fixtureRunNote";
import type { Diagnostic, RunResponseV2, Verdict } from "@/lib/ui/runTypes";
import { realResponse } from "../lib/kitReplies";

/**
 * The four not-passed sample notes /dev/kit shows without a run (FIXTURE, fixtures/ui/run-note-lines.json) are
 * backend's runNote words: each one is what runNote says for the same reply, so the dev pictures and the game,
 * whose every note comes from runNote, cannot drift apart.
 */

/** A real reply with its status and parts changed: runNote reads only the status, diagnostics, verdict and runtime error. */
function reply(patch: Partial<RunResponseV2>): RunResponseV2 {
  return { ...realResponse("harvestStarter"), ...patch };
}

function verdictWith(patch: Partial<Verdict>): Verdict {
  const verdict = realResponse("harvestStarter").verdict;
  if (verdict === null) throw new Error("the starter reply has a verdict");
  return { ...verdict, ...patch };
}

/** javac's missing semicolon at the end of line 4 of the player's file, as the engine reports it. */
const MISSING_SEMICOLON: Diagnostic = {
  code: "compiler.err.expected",
  file: "Strategy.java",
  line: 4,
  col: 24,
  endLine: 4,
  endCol: 25,
  message: "';' expected",
};

const NO_PARTS = { run: null, verdict: null, diagnostics: [] };

describe("FIXTURE_NOTE_SAMPLES: the four not-passed sample states, keyed by reason", () => {
  it("are labelled FIXTURE, runNote-shaped, and keyed by their reason", () => {
    expect(samples.label).toBe("FIXTURE");
    expect(Object.keys(FIXTURE_NOTE_SAMPLES)).toEqual(["checks-failed", "compile-error", "time-limit", "too-many-runs"]);
    for (const [reason, note] of Object.entries(FIXTURE_NOTE_SAMPLES)) {
      expect(note.kind).toBe("not-yet");
      expect(note.reason).toBe(reason);
    }
  });

  it("say word for word what backend's runNote says for the same reply", () => {
    const base = realResponse("harvestStarter").verdict;
    if (base === null) throw new Error("the starter reply has a verdict");
    const threeOfTen = verdictWith({ passed: false, cases: { ...base.cases, passed: 3, total: 10 } });
    expect(runNote(reply({ verdict: threeOfTen }))).toEqual(FIXTURE_NOTE_SAMPLES["checks-failed"]);
    expect(runNote(reply({ ...NO_PARTS, status: "compile_error", diagnostics: [MISSING_SEMICOLON] }))).toEqual(FIXTURE_NOTE_SAMPLES["compile-error"]);
    // run present: the player's program ran and looped; with run null it is the server's trouble (1753cadb).
    expect(runNote(reply({ ...NO_PARTS, run: { frames: [] } as never, status: "time_limit" }))).toEqual(FIXTURE_NOTE_SAMPLES["time-limit"]);
    expect(runNote(reply({ ...NO_PARTS, status: "runner_busy" }))).toEqual(FIXTURE_NOTE_SAMPLES["too-many-runs"]);
  });

  it("place the compile sample's mark on the line runNote names", () => {
    expect(FIXTURE_NOTE_SAMPLES["compile-error"]).toMatchObject({ line: "Line 4 is missing a ; at the end", file: "Strategy.java", codeLine: 4 });
  });
});
