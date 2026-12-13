/**
 * SAMPLE DATA for the four not-passed states of /dev/kit and /dev/island/home-farm (?state=). The reason
 * lines and the compile mark are the FIXTURE sample notes (fixtures/ui/run-note-lines.json: backend's words,
 * DRAFT), so both pages say the same; the printout's numbers and messages are invented stand-ins, DRAFT.
 */
import type { CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import type { PrintoutStripProps } from "@/components/screens/kit/PrintoutStrip";
import { FIXTURE_NOTE_SAMPLES } from "@/lib/ui/kit/fixtureRunNote";
import type { NotYetNote } from "@/lib/ui/kit/runNote";
import { SAMPLE_CODE } from "./states";

export type FailState = "fail-checks" | "fail-compile" | "fail-timeout" | "fail-too-many-runs";

export interface FailSample {
  readonly code: string;
  readonly reason: string;
  readonly markedLines: readonly number[];
  /** null: no strip for this result. */
  readonly printout: Omit<PrintoutStripProps, "expanded" | "onToggle"> | null;
}

/** The sample code with the semicolon missing on line 4. */
const BROKEN_CODE = SAMPLE_CODE.replace("drone.plant(Crop.WHEAT);", "drone.plant(Crop.WHEAT)");
/** The sample code with a loop that never ends: the row never advances, so it prints "row 0" until the time limit, as the printout shows. */
const ENDLESS_CODE = SAMPLE_CODE.replace("row < 3; row++", "row < 3;").replace("drone.moveSouth();", 'System.out.println("row " + row);');

export const FAIL_STATES: readonly FailState[] = ["fail-checks", "fail-compile", "fail-timeout", "fail-too-many-runs"];

/** The note's line as the clipboard marks it: none when the note has no place in the code. */
function marksOf(note: NotYetNote): readonly number[] {
  return note.codeLine === null ? [] : [note.codeLine];
}

export function isFailState(state: string): state is FailState {
  return FAIL_STATES.some((candidate) => candidate === state);
}

export const FAIL_SAMPLES: Record<FailState, FailSample> = {
  "fail-checks": {
    code: SAMPLE_CODE,
    reason: FIXTURE_NOTE_SAMPLES["checks-failed"].line,
    markedLines: marksOf(FIXTURE_NOTE_SAMPLES["checks-failed"]),
    printout: {
      lines: [],
      truncated: false,
      detail: { heading: null, lines: ["Expected 36 wheat harvested, but 24 were harvested."] },
    },
  },
  "fail-compile": {
    code: BROKEN_CODE,
    reason: FIXTURE_NOTE_SAMPLES["compile-error"].line,
    markedLines: marksOf(FIXTURE_NOTE_SAMPLES["compile-error"]),
    printout: {
      lines: [],
      truncated: false,
      detail: { heading: "Java's message", lines: ["Line 4, column 31: ';' expected"] },
    },
  },
  "fail-timeout": {
    code: ENDLESS_CODE,
    reason: FIXTURE_NOTE_SAMPLES["time-limit"].line,
    markedLines: marksOf(FIXTURE_NOTE_SAMPLES["time-limit"]),
    printout: {
      lines: ["row 0", "row 0", "row 0", "row 0", "row 0"],
      truncated: true,
      detail: null,
    },
  },
  "fail-too-many-runs": {
    code: SAMPLE_CODE,
    reason: FIXTURE_NOTE_SAMPLES["too-many-runs"].line,
    markedLines: marksOf(FIXTURE_NOTE_SAMPLES["too-many-runs"]),
    printout: null,
  },
};

export function failStatus(state: FailState): CodeClipboardProps["status"] {
  return { text: FAIL_SAMPLES[state].reason, kind: "fail", reason: FAIL_SAMPLES[state].reason };
}
