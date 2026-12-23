/**
 * The island kit screen's own words, in one module. Words marked APPROVED are the founder's (answers of
 * 2026-12-13, by line); words marked SAMPLE are the approved sample's (look-samples 6362a5d: KitDemo's status
 * words, main.js line 221's phase words); the rest are DRAFT until the founder's copy deck. The run note's
 * lines are backend's (lib/client/runNote.ts), not here.
 */
import type { RunPhaseWord } from "@/lib/sim/runTally";

export const KIT_ISLAND_COPY = {
  /** DRAFT: the clipboard's red stamp while runs answer from the FIXTURE transport (CSS sets it in capitals). */
  fixtureTag: "Fixture run",
  // SAMPLE: the clipboard's status line
  statusReady: "Ready",
  statusRunning: "Running…",
  statusPassed: "Passed",
  // DRAFT: the editor's accessible name, after the file name ("Strategy.java code")
  editorLabel: "code",
  /** APPROVED (line 122): the results sheet's hidden-tests row. */
  hiddenTests: "Hidden tests passed",
  /** DRAFT: the results sheet's crops row. */
  cropsHarvested: "Crops harvested",
  /** APPROVED (line 121): the run's length in engine ticks; the row is left out when the run took none. */
  steps: "Steps",
  /** DRAFT: the results sheet's lines row. */
  linesOfCode: "Lines of code",
  /** APPROVED (line 125): the results sheet's main plank after a pass when the island has a next challenge. Its place on the sheet is DRAFT. */
  nextChallenge: "Next challenge",
  /** The same plank when the next challenge's lesson opens first (a beginner reads what really comes). */
  nextLesson: "Next lesson",
  /** APPROVED (line 127): the heading over the compiler's messages in the printout. */
  javaHeading: "Java's message",
  // DRAFT: the printout's crash heading and the line for messages left out
  crashHeading: "Java's message",
  moreMessages: "and {count} more",
} as const;

/** SAMPLE (main.js line 221): the Run plank's tag for each phase; the win shows none. */
export const PHASE_LABELS: Readonly<Record<RunPhaseWord, string | null>> = {
  plant: "Planting",
  grow: "Growing",
  harvest: "Harvesting",
  win: null,
};

/** The Steps row's value, "{n} steps" (coordinator, 23 Dec 2026: the paper says steps everywhere, as the picked picture does). */
export function tickCount(ticks: number): string {
  return `${ticks} ${ticks === 1 ? "step" : "steps"}`;
}

/** DRAFT: "{done} of {total}". */
export function ofTotal(done: number, total: number): string {
  return `${done} of ${total}`;
}

/** DRAFT: a compiler message with its place; a message with no place shows alone. */
export function placedMessage(line: number, col: number, message: string): string {
  if (line <= 0) return message;
  return col > 0 ? `Line ${line}, column ${col}: ${message}` : `Line ${line}: ${message}`;
}
