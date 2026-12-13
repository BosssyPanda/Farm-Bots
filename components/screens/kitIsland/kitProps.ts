/**
 * The island kit screen's pieces from the kit view model (lib/ui/kit/viewModel.ts): pure, no stores. The
 * words come from copy.ts and the run note; every number from the model.
 */
import type { CodeClipboardProps } from "@/components/screens/kit/CodeClipboard";
import type { PrintoutStripProps } from "@/components/screens/kit/PrintoutStrip";
import type { ResultRow as SheetRow } from "@/components/screens/kit/ResultsSheet";
import type { RunPlankProps } from "@/components/screens/kit/RunPlank";
import type { KitPrintoutDetail } from "@/lib/ui/kit/printoutDetail";
import type { ResultRow, RunResults } from "@/lib/ui/kit/results";
import type { KitMarkedLine, KitPrintout, KitRunState, KitViewModel } from "@/lib/ui/kit/viewModel";
import { KIT_ISLAND_COPY, PHASE_LABELS, ofTotal, placedMessage, tickCount } from "./copy";

export type KitStatus = CodeClipboardProps["status"];
export type KitPlank = Required<Pick<RunPlankProps, "state" | "disabled" | "progress" | "phase">>;
export type KitPrintoutProps = Omit<PrintoutStripProps, "expanded" | "onToggle" | "bodyMax">;

/** The printout lists at most this many of Java's messages, then says how many more. */
export const MAX_JAVA_MESSAGES = 5;
const LINE_BREAK = /\r?\n/;
const PHASE_WORDS: ReadonlySet<string> = new Set(Object.keys(PHASE_LABELS));

export function statusOf(run: KitRunState): KitStatus {
  switch (run.kind) {
    case "ready":
    case "ran":
      return { text: KIT_ISLAND_COPY.statusReady, kind: "idle" };
    case "running":
      return { text: KIT_ISLAND_COPY.statusRunning, kind: "running" };
    case "passed":
      return { text: KIT_ISLAND_COPY.statusPassed, kind: "pass" };
    case "not-yet":
      return { text: run.line, kind: "fail", reason: run.line };
  }
}

function phaseLabel(word: string | null): string | null {
  if (word === null) return null;
  if (!PHASE_WORDS.has(word)) throw new RangeError(`the run phase "${word}" has no plank label`);
  return PHASE_LABELS[word as keyof typeof PHASE_LABELS];
}

/**
 * The plank while a pass celebrates before its results card opens (useResultsDelay): it keeps its running face
 * with the bar full, as the approved sample's does, so Run cannot restart during Bossy's victory loop. A running
 * plank never takes a press (RunPlank), and the card takes its place when it opens.
 */
export const CELEBRATION_PLANK: KitPlank = { state: "running", disabled: false, progress: 1, phase: null };

/** Disabled only when Run cannot start for a reason other than the run in flight, which the plank shows itself. */
export function plankOf(model: KitViewModel): KitPlank {
  const { run, runBlock } = model;
  const disabled = runBlock !== null && runBlock !== "busy";
  if (run.kind !== "running") return { state: "idle", disabled, progress: 0, phase: null };
  return { state: "running", disabled, progress: run.progress ?? 0, phase: phaseLabel(run.phase) };
}

function sheetRow(row: ResultRow): SheetRow {
  switch (row.kind) {
    case "hidden-tests":
      return { label: KIT_ISLAND_COPY.hiddenTests, value: ofTotal(row.passed, row.total) };
    case "crops":
      return { label: KIT_ISLAND_COPY.cropsHarvested, value: String(row.harvested) };
    case "ticks":
      return { label: KIT_ISLAND_COPY.time, value: tickCount(row.ticks) };
    case "lines":
      return { label: KIT_ISLAND_COPY.linesOfCode, value: String(row.lines) };
  }
}

export function resultRows(results: RunResults | null): readonly SheetRow[] {
  return results === null ? [] : results.rows.map(sheetRow);
}

function detailOf(detail: KitPrintoutDetail): NonNullable<KitPrintoutProps["detail"]> {
  switch (detail.kind) {
    case "check":
      return { heading: null, lines: [detail.message] };
    case "crash":
      return { heading: KIT_ISLAND_COPY.crashHeading, lines: [`${detail.type}: ${detail.message}`] };
    case "java": {
      const shown = detail.messages.slice(0, MAX_JAVA_MESSAGES).map(({ line, col, message }) => placedMessage(line, col, message));
      const rest = detail.messages.length - shown.length;
      const more = rest > 0 ? [KIT_ISLAND_COPY.moreMessages.replace("{count}", String(rest))] : [];
      return { heading: KIT_ISLAND_COPY.javaHeading, lines: [...shown, ...more] };
    }
  }
}

/** The printed text as lines; a final line break ends the last line, it does not start an empty one. */
function printedLines(text: string): readonly string[] {
  if (text.length === 0) return [];
  const lines = text.split(LINE_BREAK);
  return lines[lines.length - 1] === "" ? lines.slice(0, -1) : lines;
}

export function printoutOf(printout: KitPrintout | null): KitPrintoutProps | null {
  if (printout === null) return null;
  return { lines: printedLines(printout.text), truncated: printout.truncated, detail: printout.detail === null ? null : detailOf(printout.detail) };
}

export function markedLinesOf(marked: KitMarkedLine | null, fileName: string): readonly number[] {
  return marked !== null && marked.file === fileName ? [marked.line] : [];
}
