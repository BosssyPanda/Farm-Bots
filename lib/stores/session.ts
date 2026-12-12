/**
 * Session store (AGENTS.md 6.4): where the player is in the edit, run, replay loop,
 * plus what the loop keeps in memory for this visit (brief-ui-w3a step 2): the
 * FIXTURE progress, the run bar's FIXTURE outcome, each opened objective's editor
 * files, the personal bests and the latest reply's replay for [world]'s stage. The
 * loop service (lib/ui/loop.ts) drives it. No network calls live here; everything
 * resets on reload until saves arrive.
 *
 *   editing -> submitting -> playing -> result -> editing
 *   Stop: submitting | playing -> editing. Failures: submitting | playing -> error.
 */
import { create } from "zustand";
import type { IslandId, IslandProgress, PlayerFile, ProgressView } from "@/fixtures/engine/first-pass/types";
import { challengeConcept, getObjective } from "@/lib/ui/content";
import { getProgress } from "@/lib/ui/progress";
import {
  EMPTY_FIXTURE_LEDGER,
  applyRun,
  codeHash,
  openObjective,
  type FixtureProgressState,
} from "@/lib/ui/run/fixtureProgress";
import { FIXTURE_OUTCOMES, type FixtureOutcome } from "@/lib/ui/run/fixtureReplies";
import {
  hasReplayStart,
  isPassing,
  type ReplayRunPart,
  type RunDone,
  type RunPart,
  type SourceFileV2,
} from "@/lib/ui/runTypes";

export const SESSION_PHASES = ["editing", "submitting", "playing", "result", "error"] as const;
export type SessionPhase = (typeof SESSION_PHASES)[number];

const TRANSITIONS: Readonly<Record<SessionPhase, readonly SessionPhase[]>> = {
  editing: ["submitting"],
  // A runner can answer without frames (compile error, failed hidden case): straight to result.
  submitting: ["playing", "result", "error", "editing"],
  playing: ["result", "error", "editing"],
  result: ["editing", "submitting"],
  error: ["editing", "submitting"],
};

/** What [world]'s stage replays. */
export interface StageReplay {
  /** The latest reply's run when it carries a replay start, else null. */
  readonly run: ReplayRunPart | null;
  /** The island of the objective the reply answers, so the stage replays it on that island only; null for no reply. */
  readonly islandId: IslandId | null;
  /** Changes with every new reply, so the stage can tell a new replay from a re-render. */
  readonly key: string;
  /** True from a reply's arrival until its replay ends or stops, or the next run is submitted. */
  readonly autoplay: boolean;
}

/** The stage's three states: no run, waiting for the reply, replaying it. */
export type RunPhase = "idle" | "waiting" | "replay";

export interface SessionState {
  readonly sessionPhase: SessionPhase;
  /** Set only in the error phase. */
  readonly errorMessage: string | null;
  /** FIXTURE progress plus the ledger the fixture reducer needs (lib/ui/run/fixtureProgress.ts). */
  readonly progress: FixtureProgressState;
  /** The run bar's FIXTURE choice: which canned reply the next run gets. */
  readonly fixtureOutcome: FixtureOutcome;
  /** Each opened objective's editor files, by objective id. */
  readonly editorFiles: Readonly<Partial<Record<string, readonly PlayerFile[]>>>;
  /** The fewest run.ticks of a committed pass, by objective id. */
  readonly personalBests: Readonly<Partial<Record<string, number>>>;
  readonly stageReplay: StageReplay;
}

const DEFAULT_FIXTURE_OUTCOME: FixtureOutcome = "pass";
const NO_REPLAY: StageReplay = Object.freeze({ run: null, islandId: null, key: "none", autoplay: false });
/** Replies recorded on this page, for the stage key; never reset, so no key is reused. */
let replies = 0;

function initialSession(): SessionState {
  return {
    sessionPhase: "editing",
    errorMessage: null,
    progress: { progress: getProgress(), ledger: EMPTY_FIXTURE_LEDGER },
    fixtureOutcome: DEFAULT_FIXTURE_OUTCOME,
    editorFiles: {},
    personalBests: {},
    stageReplay: NO_REPLAY,
  };
}

export class SessionTransitionError extends Error {
  constructor(
    readonly from: SessionPhase,
    readonly to: SessionPhase,
  ) {
    super(`session cannot go ${from} -> ${to}`);
    this.name = "SessionTransitionError";
  }
}

export const useSessionStore = create<SessionState>()(() => initialSession());

export function canTransition(from: SessionPhase, to: SessionPhase): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Moves to `to`; throws SessionTransitionError on a move the loop does not allow. */
export function transitionSession(to: SessionPhase, errorMessage?: string): void {
  const from = useSessionStore.getState().sessionPhase;
  if (!canTransition(from, to)) throw new SessionTransitionError(from, to);
  if (to === "error") {
    const message = errorMessage?.trim();
    if (!message) throw new Error("the error phase needs a message for the player");
    useSessionStore.setState({ sessionPhase: to, errorMessage: message });
    return;
  }
  if (errorMessage !== undefined) throw new Error(`only the error phase takes a message, not ${to}`);
  useSessionStore.setState({ sessionPhase: to, errorMessage: null });
}

/** A new session: the phase, progress, FIXTURE outcome, editor files, bests and stage replay all start over. */
export function resetSession(): void {
  useSessionStore.setState(initialSession(), true);
}

/** The run bar's FIXTURE control; throws a RangeError for anything but a fixture outcome. */
export function setFixtureOutcome(outcome: FixtureOutcome): void {
  if (!FIXTURE_OUTCOMES.includes(outcome)) throw new RangeError(`unknown fixture outcome "${String(outcome)}"`);
  useSessionStore.setState({ fixtureOutcome: outcome });
}

/** What a run sends for editor files: each file's name and text, read-only files included. */
export function sourceFiles(files: readonly PlayerFile[]): readonly SourceFileV2[] {
  return files.map(({ name, content }) => ({ name, content }));
}

/**
 * Opens an objective's challenge. The first time, the editor gets the catalog starter and the
 * fixture ledger takes the starter's codeHash as the previous run ([qa]'s openObjective), so
 * running the untouched starter adds no failed run. Afterwards the learner's edits stay as they
 * were left. Throws a RangeError for an objective the catalog does not hold.
 */
export async function openChallenge(objectiveId: string): Promise<void> {
  const objective = getObjective(objectiveId);
  if (useSessionStore.getState().editorFiles[objectiveId] !== undefined) return;
  const starterHash = await codeHash(objective.wrapper, sourceFiles(objective.starter));
  useSessionStore.setState((state) =>
    state.editorFiles[objectiveId] !== undefined
      ? state
      : {
          editorFiles: { ...state.editorFiles, [objectiveId]: objective.starter },
          progress: openObjective(state.progress, objectiveId, starterHash),
        },
  );
}

/** Replaces one editable file's text; throws for an objective not opened, an unknown file or a read-only one. */
export function setEditorFile(objectiveId: string, name: string, content: string): void {
  const files = useSessionStore.getState().editorFiles[objectiveId];
  if (files === undefined) throw new Error(`objective "${objectiveId}" is not open: call openChallenge first`);
  const file = files.find((candidate) => candidate.name === name);
  if (file === undefined) throw new RangeError(`objective "${objectiveId}" has no file "${name}"`);
  if (file.readOnly) throw new Error(`${name} is read-only`);
  const edited = files.map((candidate) => (candidate === file ? { ...candidate, content } : candidate));
  useSessionStore.setState((state) => ({ editorFiles: { ...state.editorFiles, [objectiveId]: edited } }));
}

function passTicks(done: RunDone): number {
  const run = done.response.run;
  if (run === null) throw new Error(`the passing reply for "${done.submission.objectiveId}" has no run; status ok always carries one`);
  return run.ticks;
}

function lowerBest(bests: SessionState["personalBests"], objectiveId: string, ticks: number): SessionState["personalBests"] {
  const best = bests[objectiveId];
  return best !== undefined && best <= ticks ? bests : { ...bests, [objectiveId]: ticks };
}

function replayPart(run: RunPart | null): ReplayRunPart | null {
  return run !== null && hasReplayStart(run) ? run : null;
}

/**
 * Records a finished run. Every reply becomes the stage's fresh replay. Only a reply that
 * committed the save changes progress (C15), through [qa]'s fixture reducer (AGENTS.md §5.6):
 * the challenge, credits and recap; a pass also lowers the objective's personal best to its
 * run.ticks when that is fewer.
 */
export function recordRun(done: RunDone, runCodeHash: string): void {
  replies += 1;
  const stageReplay: StageReplay = {
    run: replayPart(done.response.run),
    islandId: getObjective(done.submission.objectiveId).island,
    key: `reply-${replies}`,
    autoplay: true,
  };
  if (!done.saveCommitted) {
    useSessionStore.setState({ stageReplay });
    return;
  }
  const objectiveId = done.submission.objectiveId;
  const conceptCode = challengeConcept(objectiveId);
  const best = isPassing(done.response) ? passTicks(done) : null;
  useSessionStore.setState((state) => ({
    stageReplay,
    progress: applyRun(state.progress, done, { conceptCode, codeHash: runCodeHash }),
    personalBests: best === null ? state.personalBests : lowerBest(state.personalBests, objectiveId, best),
  }));
}

/** The stage replay is no longer fresh (it ended, it stopped, or the next run went out): it does not autoplay again. */
export function endStageAutoplay(): void {
  const { stageReplay } = useSessionStore.getState();
  if (stageReplay.autoplay) useSessionStore.setState({ stageReplay: { ...stageReplay, autoplay: false } });
}

export const selectSessionPhase = (state: SessionState): SessionPhase => state.sessionPhase;
export const selectSessionError = (state: SessionState): string | null => state.errorMessage;
export const selectIsBusy = (state: SessionState): boolean =>
  state.sessionPhase === "submitting" || state.sessionPhase === "playing";
export const selectProgressView = (state: SessionState): ProgressView => state.progress.progress;
export const selectFixtureOutcome = (state: SessionState): FixtureOutcome => state.fixtureOutcome;
export const selectSuggestedNext = (state: SessionState): IslandId | null => state.progress.progress.suggestedNext;
/** The same object until the next reply or autoplay change, so React can read it as is. */
export const selectStageReplay = (state: SessionState): StageReplay => state.stageReplay;

export function selectRunPhase(state: SessionState): RunPhase {
  if (state.sessionPhase === "submitting") return "waiting";
  if (state.sessionPhase === "playing") return "replay";
  return "idle";
}

/** The island's progress in this session, so a pass shows on the map and the island view. */
export function selectIslandProgress(id: IslandId): (state: SessionState) => IslandProgress {
  return (state) => {
    const island = state.progress.progress.islands.find((candidate) => candidate.id === id);
    if (island === undefined) throw new RangeError(`progress has no island "${id}"`);
    return island;
  };
}

/** The objective's editor files, or null before its first open. */
export function selectEditorFiles(objectiveId: string): (state: SessionState) => readonly PlayerFile[] | null {
  return (state) => state.editorFiles[objectiveId] ?? null;
}

/** The fewest ticks of a committed pass, or null before the first. */
export function selectPersonalBest(objectiveId: string): (state: SessionState) => number | null {
  return (state) => state.personalBests[objectiveId] ?? null;
}
