/**
 * The Foreman's kit view model: one pure mapping from the run controller, the session phase, the save
 * snapshot, the island and objective content, [world]'s playback (useRunPhase, useCropsThisRun) and the run
 * note (backend's runNote, a FIXTURE source until the reconcile) to everything the kit shows. It writes no
 * words and invents no number: a settled run is the note as given, the level, its XP and the coins are the
 * save's (backend's topBar, lib/client/saveReadouts.ts; null until the save is read), lifetime crops stay null,
 * and a results row exists only with a real source. The island comes in as data, so the same model serves
 * every island.
 */
import type { CatalogIsland } from "@/fixtures/engine/first-pass/types";
import { topBar } from "@/lib/client/saveReadouts";
import type { SessionPhase } from "@/lib/stores/session";
import type { Diagnostic, RunControllerState, RunDone, SaveSnapshot } from "@/lib/ui/runTypes";
import { saveGate } from "@/lib/ui/saveStatus";
import type { KitChallenge } from "./challenge";
import { printoutDetail, type KitPrintoutDetail } from "./printoutDetail";
import { runResults, type RunResults } from "./results";
import type { NotYetNote, RunNote, RunNoteSource } from "./runNote";

export type KitIsland = Pick<CatalogIsland, "id" | "name" | "order">;

/** The open challenge, as the page hands it over (lib/ui/kit/challenge.ts). */
export type KitObjectiveSource = KitChallenge;

export interface KitObjective {
  readonly id: string;
  readonly title: string;
  /** The work ticket's text: content's goal, else the briefing's first sentence within 48 characters (KitChallenge.goal). */
  readonly sign: string;
  /** The challenge's hints in order, for the hint note's ladder (hintLadder.ts); empty when it has none. */
  readonly hints: readonly string[];
}

export interface KitPlayback {
  /** The replay's frame, -1 before the first (lib/stores/playback.ts START_INDEX). */
  readonly frameIndex: number;
  readonly frameCount: number;
}

/** Before and during a run, the kit's own states; once the run has settled, the run note itself. */
export type KitRunState =
  | { readonly kind: "ready" }
  | { readonly kind: "running"; readonly stage: "waiting"; readonly phase: null; readonly progress: null }
  | { readonly kind: "running"; readonly stage: "replay"; readonly phase: string | null; readonly progress: number | null }
  | RunNote;

/** Why Run cannot start now; null when it can. */
export type KitRunBlock = "no-objective" | "save-reading" | "save-blocked" | "busy";

export interface KitMarkedLine {
  readonly file: string;
  readonly line: number;
}

export interface KitPrintout {
  /** What the program printed; "" when it printed nothing. */
  readonly text: string;
  readonly truncated: boolean;
  readonly detail: KitPrintoutDetail | null;
}

/** The save's help counters, for the help ladder (3 fails: recap and hints; 5: the solution). Nothing draws them yet. */
export interface KitHelp {
  readonly failStreak: number;
  readonly failedRuns: number;
}

export interface KitViewModelInput {
  readonly island: KitIsland;
  readonly objective: KitObjectiveSource | null;
  readonly controller: RunControllerState;
  readonly sessionPhase: SessionPhase;
  readonly save: SaveSnapshot | null;
  /** useRunPhase(): the stage's phase word during the replay. */
  readonly runPhase: string | null;
  /** useCropsThisRun(): crops the replay has harvested so far. */
  readonly cropsThisRun: number | null;
  readonly playback: KitPlayback | null;
  /** Reads a settled run's note: FIXTURE strings until the reconcile, then backend's runNote. */
  readonly note: RunNoteSource;
}

/** The level sign's numbers (components/screens/kit/Signs.tsx LevelSign). */
export interface KitLevel {
  readonly level: number;
  readonly xp: number;
  readonly xpForNext: number;
}

export interface KitViewModel {
  readonly island: KitIsland;
  readonly objective: KitObjective | null;
  /** The save's level and the XP into it out of what it needs (0 at the top level); null until the save is read. */
  readonly level: KitLevel | null;
  /** The save's coins; null until the save is read. */
  readonly coins: number | null;
  /** Every crop harvested in a run the player saw (the crop sign at rest); null until the save is read. */
  readonly lifetimeCrops: number | null;
  readonly cropsThisRun: number | null;
  readonly run: KitRunState;
  readonly runBlock: KitRunBlock | null;
  /** The stamped results sheet: a pass only. */
  readonly results: RunResults | null;
  /** The last reply's diagnostics, for the editor's markers. */
  readonly diagnostics: readonly Diagnostic[];
  /** The line the note marks (a compile error's), as the note places it. */
  readonly markedLine: KitMarkedLine | null;
  /** What the program printed and the detail block, once the run has settled; null when there is neither. */
  readonly printout: KitPrintout | null;
  readonly help: KitHelp | null;
}

const READY: KitRunState = { kind: "ready" };
const WAITING: KitRunState = { kind: "running", stage: "waiting", phase: null, progress: null };
const NO_DIAGNOSTICS: readonly Diagnostic[] = Object.freeze([]);

export function buildKitViewModel(input: KitViewModelInput): KitViewModel {
  const run = runState(input);
  const done = input.controller.phase === "done" ? input.controller : null;
  const gate = saveGate(input.save);
  const bar = topBar(gate.kind === "ready" ? gate.save : null);
  return {
    island: input.island,
    objective: input.objective === null ? null : kitObjective(input.objective),
    level: bar === null ? null : { level: bar.level, xp: bar.into, xpForNext: bar.needed },
    coins: bar === null ? null : bar.coins,
    lifetimeCrops: bar === null ? null : bar.crops,
    cropsThisRun: input.cropsThisRun,
    run,
    runBlock: runBlock(input, run),
    results: run.kind === "passed" && done !== null && input.objective !== null ? runResults(done, input.objective) : null,
    diagnostics: done === null ? NO_DIAGNOSTICS : done.response.diagnostics,
    markedLine: run.kind === "not-yet" ? markedLine(run) : null,
    printout: done !== null && isNote(run) ? printout(done, run) : null,
    help: help(input),
  };
}

function kitObjective(objective: KitObjectiveSource): KitObjective {
  return { id: objective.id, title: objective.title, sign: objective.goal, hints: objective.hints };
}

/** A settled run: the note itself. */
function isNote(run: KitRunState): run is RunNote {
  return run.kind === "passed" || run.kind === "ran" || run.kind === "not-yet";
}

function runState({ controller, sessionPhase, runPhase, playback, note }: KitViewModelInput): KitRunState {
  if (controller.phase === "idle") return READY;
  if (controller.phase === "running") return WAITING;
  switch (sessionPhase) {
    case "playing":
      return { kind: "running", stage: "replay", phase: runPhase, progress: replayProgress(playback) };
    case "result":
    case "error":
      return note(controller.response);
    case "submitting":
      return WAITING;
    case "editing":
      return READY;
  }
}

/** 0 before the first frame, 1 on the last; null without a replay to measure. */
function replayProgress(playback: KitPlayback | null): number | null {
  if (playback === null || playback.frameCount <= 0) return null;
  return Math.min(1, Math.max(0, (playback.frameIndex + 1) / playback.frameCount));
}

function runBlock(input: KitViewModelInput, run: KitRunState): KitRunBlock | null {
  if (input.objective === null) return "no-objective";
  const gate = saveGate(input.save);
  if (gate.kind === "reading") return "save-reading";
  if (gate.kind === "blocked") return "save-blocked";
  return run.kind === "running" ? "busy" : null;
}

function markedLine(note: NotYetNote): KitMarkedLine | null {
  return note.file === null || note.codeLine === null ? null : { file: note.file, line: note.codeLine };
}

function printout(done: RunDone, note: RunNote): KitPrintout | null {
  const run = done.response.run;
  const detail = printoutDetail(done.response, note);
  const text = run === null ? "" : run.stdout;
  if (text.length === 0 && detail === null) return null;
  return { text, truncated: run !== null && run.stdoutTruncated, detail };
}

function help({ objective, save }: KitViewModelInput): KitHelp | null {
  const gate = saveGate(save);
  if (objective === null || gate.kind !== "ready") return null;
  const { objectives, concepts } = gate.save.progress;
  return {
    failStreak: concepts[objective.ib.primary]?.failStreak ?? 0,
    failedRuns: objectives[objective.id]?.failedRuns ?? 0,
  };
}
