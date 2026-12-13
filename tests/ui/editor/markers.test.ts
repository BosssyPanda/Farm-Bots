// @vitest-environment node
import { describe, expect, it } from "vitest";
import { MARKER_OWNER, WHOLE_LINE_END_COLUMN, diagnosticsToMarkers } from "@/lib/editor/markers";
import type { Diagnostic } from "@/lib/ui/runTypes";
import { realResponse } from "../lib/kitReplies";

/** Monaco's MarkerSeverity.Error; the editor passes the loaded Monaco's own value. */
const ERROR = 8;

function diagnostic(patch: Partial<Diagnostic>): Diagnostic {
  return { code: "compiler.err.expected", file: "Strategy.java", line: 3, col: 9, endLine: 3, endCol: 10, message: "';' expected", ...patch };
}

describe("diagnosticsToMarkers: a refused run's diagnostics as editor markers", () => {
  it("keeps the diagnostic's range: 1-based lines and columns, the end column exclusive in both", () => {
    expect(diagnosticsToMarkers([diagnostic({})], "Strategy.java", ERROR)).toEqual([
      { severity: ERROR, message: "';' expected", startLineNumber: 3, startColumn: 9, endLineNumber: 3, endColumn: 10 },
    ]);
  });

  it("marks the Gate's real refusal of sweep-the-field where it says", () => {
    const markers = diagnosticsToMarkers(realResponse("sweepStarter").diagnostics, "Strategy.java", ERROR);
    expect(markers).toEqual([
      {
        severity: ERROR,
        message: "This objective needs a loop inside another loop in the same method, in code that runs.",
        startLineNumber: 1,
        startColumn: 1,
        endLineNumber: 1,
        endColumn: 1,
      },
    ]);
  });

  it("marks the whole line when the diagnostic has a line but no column", () => {
    expect(diagnosticsToMarkers([diagnostic({ col: 0, endLine: 0, endCol: 0 })], "Strategy.java", ERROR)).toEqual([
      { severity: ERROR, message: "';' expected", startLineNumber: 3, startColumn: 1, endLineNumber: 3, endColumn: WHOLE_LINE_END_COLUMN },
    ]);
  });

  it("marks the word at the start when the diagnostic has no end", () => {
    expect(diagnosticsToMarkers([diagnostic({ endLine: 0, endCol: 0 })], "Strategy.java", ERROR)).toEqual([
      { severity: ERROR, message: "';' expected", startLineNumber: 3, startColumn: 9, endLineNumber: 3, endColumn: 9 },
    ]);
  });

  it("leaves out diagnostics for other files and those with no place in the code", () => {
    const markers = diagnosticsToMarkers(
      [diagnostic({ file: "Helper.java" }), diagnostic({ file: null, line: 0, col: 0, endLine: 0, endCol: 0 }), diagnostic({ line: 5 })],
      "Strategy.java",
      ERROR,
    );
    expect(markers.map((marker) => marker.startLineNumber)).toEqual([5]);
  });

  it("never shows the internal code to the player: markers carry no code or source", () => {
    const [marker] = diagnosticsToMarkers([diagnostic({})], "Strategy.java", ERROR);
    expect(marker).not.toHaveProperty("code");
    expect(marker).not.toHaveProperty("source");
  });

  it("owns its markers under one name, so a new run replaces them", () => {
    expect(MARKER_OWNER).toBe("farmbots-run");
  });
});
