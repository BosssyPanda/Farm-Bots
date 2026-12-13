/**
 * A refused run's diagnostics as Monaco markers on the file in the clipboard. The contract gives editor
 * coordinates: 1-based lines and columns, 0 for no position, the end column exclusive, as Monaco's is.
 * Markers carry the message only: the diagnostic's code is internal and never shown to the player.
 */
import type { editor, MarkerSeverity } from "monaco-editor";
import type { Diagnostic } from "@/lib/ui/runTypes";

/** One owner for the run's markers, so each run's set replaces the last. */
export const MARKER_OWNER = "farmbots-run";

/** An end column past any line: Monaco trims the range to the line's end. */
export const WHOLE_LINE_END_COLUMN = Number.MAX_SAFE_INTEGER;

export function diagnosticsToMarkers(diagnostics: readonly Diagnostic[], fileName: string, severity: MarkerSeverity): editor.IMarkerData[] {
  return diagnostics
    .filter((diagnostic) => diagnostic.file === fileName && diagnostic.line >= 1)
    .map((diagnostic) => toMarker(diagnostic, severity));
}

function toMarker(diagnostic: Diagnostic, severity: MarkerSeverity): editor.IMarkerData {
  const { line, col, endLine, endCol, message } = diagnostic;
  if (col < 1) {
    return { severity, message, startLineNumber: line, startColumn: 1, endLineNumber: line, endColumn: WHOLE_LINE_END_COLUMN };
  }
  const hasEnd = endLine >= 1 && endCol >= 1;
  return {
    severity,
    message,
    startLineNumber: line,
    startColumn: col,
    endLineNumber: hasEnd ? endLine : line,
    endColumn: hasEnd ? endCol : col,
  };
}
