/**
 * The island kit screen's own words, in one module. DRAFT: the founder approves a copy deck later. Words
 * marked SAMPLE are the approved sample's (look-samples 6362a5d: KitDemo's status words, main.js line 221's
 * phase words); the rest are new DRAFT words. The run note's lines are backend's (fixtures/ui until the
 * reconcile), not here.
 */
import type { RunPhaseWord } from "@/lib/sim/runTally";

export const KIT_ISLAND_COPY = {
  /** DRAFT: the clipboard's red stamp while runs answer from the FIXTURE transport (CSS sets it in capitals). */
  fixtureTag: "Fixture run",
  // SAMPLE: the clipboard's status line
  statusReady: "Ready",
  statusRunning: "Running…",
  statusPassed: "Passed",
  // DRAFT: the editor's accessible name, after the file name
  editorLabel: "code",
  // DRAFT: the results sheet's rows
  hiddenTests: "Hidden tests passed",
  cropsHarvested: "Crops harvested",
  /** The run's length in engine ticks (coordinator note, Update 5; was "Moves used {ticks} of {limit}"). */
  time: "Time",
  linesOfCode: "Lines of code",
  // DRAFT: the printout's detail block
  javaHeading: "Java's message",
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

/** DRAFT: the Time row's value, "{ticks} ticks". */
export function tickCount(ticks: number): string {
  return `${ticks} ${ticks === 1 ? "tick" : "ticks"}`;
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
