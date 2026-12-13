/**
 * SAMPLE DATA for the four not-passed states of /dev/kit. Every word is DRAFT, taken from the words table of
 * proof/M2/play/work/lane/brief-kit-notpassed.md (the reason line is the beginner sentence; the strip has none); the numbers and messages are invented stand-ins.
 */
import type { CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import type { PrintoutStripProps } from "@/components/screens/kit/PrintoutStrip";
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

export function isFailState(state: string): state is FailState {
  return FAIL_STATES.some((candidate) => candidate === state);
}

export const FAIL_SAMPLES: Record<FailState, FailSample> = {
  "fail-checks": {
    code: SAMPLE_CODE,
    reason: "3 of 10 checks passed",
    markedLines: [],
    printout: {
      lines: [],
      truncated: false,
      detail: { heading: null, lines: ["Expected 36 wheat harvested, but 24 were harvested."] },
    },
  },
  "fail-compile": {
    code: BROKEN_CODE,
    reason: "Line 4 does not compile",
    markedLines: [4],
    printout: {
      lines: [],
      truncated: false,
      detail: { heading: "Java's message", lines: ["Line 4, column 31: ';' expected"] },
    },
  },
  "fail-timeout": {
    code: ENDLESS_CODE,
    reason: "Your code took too long",
    markedLines: [],
    printout: {
      lines: ["row 0", "row 0", "row 0", "row 0", "row 0"],
      truncated: true,
      detail: null,
    },
  },
  "fail-too-many-runs": {
    code: SAMPLE_CODE,
    reason: "Too many runs in a short time. Wait a moment and run again.",
    markedLines: [],
    printout: null,
  },
};

export function failStatus(state: FailState): CodeClipboardProps["status"] {
  return { text: FAIL_SAMPLES[state].reason, kind: "fail", reason: FAIL_SAMPLES[state].reason };
}
