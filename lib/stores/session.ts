/**
 * Session store (AGENTS.md 6.4): where the player is in the edit, run, replay loop, plus the UI state
 * the loop keeps for this visit (brief-ui-w3d step 3): each opened challenge's editor files, the latest
 * reply's replay for [world]'s stage, the latest reply itself for the results card, and each challenge's
 * latest visible call for the results board. Progress is not
 * here: the screens read it from the save store (lib/ui/saveProgress.ts), which backend's run
 * controller commits, and the FIXTURE outcome lives in the kit (lib/ui/run/kit.ts). The loop service
 * (lib/ui/loop.ts) drives this store; nothing here calls the network or writes the save.
 *
 *   editing -> submitting -> playing -> result -> editing
 *   Stop: submitting | playing -> editing. Failures: submitting | playing -> error.
 */
import { create } from "zustand";
import type { IslandId, PlayerFile } from "@/fixtures/engine/first-pass/types";
import { hasReplayStart, type ReplayRunPart, type RunDone, type RunPart, type SourceFileV2, type VisibleCall } from "@/lib/ui/runTypes";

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
  /** Each opened challenge's editor files, by objective id. */
  readonly editorFiles: Readonly<Partial<Record<string, readonly PlayerFile[]>>>;
  readonly stageReplay: StageReplay;
  /** The latest reply, for the results card; null before the first. */
  readonly lastRun: RunDone | null;
  /**
   * The latest visible call each challenge's replies carried this visit, by objective id: the results board's call
   * line after a reply with none (a compile error). A reply with no call leaves its challenge's entry as it was.
   */
  readonly lastCalls: Readonly<Partial<Record<string, VisibleCall>>>;
  /**
   * The save's suggested island for [world]'s stage, which reads this store
   * (components/world/stage/stageInputs.ts): a copy that connectSave (lib/ui/saveHooks.ts) keeps
   * equal to suggestedIsland over the save store; null until the save is read or while it would not
   * load. Once the stage reads the save store itself, this copy can go.
   */
  readonly suggestedNext: IslandId | null;
}

const NO_REPLAY: StageReplay = Object.freeze({ run: null, islandId: null, key: "none", autoplay: false });
/** Replies recorded on this page, for the stage key; never reset, so no key is reused. */
let replies = 0;

function initialSession(): SessionState {
  return { sessionPhase: "editing", errorMessage: null, editorFiles: {}, stageReplay: NO_REPLAY, lastRun: null, lastCalls: {}, suggestedNext: null };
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

/** A new session: the phase, editor files, stage replay, last reply, last calls and stage suggestion all start over. */
export function resetSession(): void {
  useSessionStore.setState(initialSession(), true);
}

/** What a run sends for editor files: each file's name and text, read-only files included. */
export function sourceFiles(files: readonly PlayerFile[]): readonly SourceFileV2[] {
  return files.map(({ name, content }) => ({ name, content }));
}

/** The challenge being opened: its id and its starter files (the page's challenge list carries both). */
export interface OpenedChallenge {
  readonly id: string;
  readonly starter: readonly PlayerFile[];
}

/**
 * Opens a challenge: the first time, the editor gets the challenge's starter; afterwards the learner's edits
 * stay as they were left.
 */
export function openChallenge(challenge: OpenedChallenge): void {
  const { id, starter } = challenge;
  useSessionStore.setState((state) => (state.editorFiles[id] !== undefined ? state : { editorFiles: { ...state.editorFiles, [id]: starter } }));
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

function replayPart(run: RunPart | null): ReplayRunPart | null {
  return run !== null && hasReplayStart(run) ? run : null;
}

/**
 * Records a finished run for the screens: the reply becomes the stage's fresh replay and the results
 * card's last reply, and its visible call, if it has one, its challenge's last call. It never touches
 * progress: the run controller committed the save, or chose not to, before the reply arrived (contract:
 * UI code never writes the save from a reply).
 */
export function recordRun(done: RunDone, islandId: IslandId): void {
  replies += 1;
  const stageReplay: StageReplay = {
    run: replayPart(done.response.run),
    islandId,
    key: `reply-${replies}`,
    autoplay: true,
  };
  const call = done.response.run?.call ?? null;
  const { lastCalls } = useSessionStore.getState();
  const calls = call === null ? lastCalls : { ...lastCalls, [done.submission.objectiveId]: call };
  useSessionStore.setState({ stageReplay, lastRun: done, lastCalls: calls });
}

/**
 * The player left the finished run for another challenge (Next challenge): the stage has no replay to show and
 * the card no reply. The stage key goes back to "none", which is [world]'s signal to set the island back to ready.
 * Throws while a run is in flight or replaying: stop it first.
 */
export function clearRun(): void {
  if (selectIsBusy(useSessionStore.getState())) throw new Error("a run is in flight or replaying: stop it before leaving it");
  useSessionStore.setState({ stageReplay: NO_REPLAY, lastRun: null });
}

/** The stage replay is no longer fresh (it ended, it stopped, or the next run went out): it does not autoplay again. */
export function endStageAutoplay(): void {
  const { stageReplay } = useSessionStore.getState();
  if (stageReplay.autoplay) useSessionStore.setState({ stageReplay: { ...stageReplay, autoplay: false } });
}

/** connectSave's copy of the save's suggested island (see SessionState.suggestedNext). */
export function setSuggestedNext(id: IslandId | null): void {
  if (useSessionStore.getState().suggestedNext !== id) useSessionStore.setState({ suggestedNext: id });
}

export const selectSessionPhase = (state: SessionState): SessionPhase => state.sessionPhase;
export const selectSessionError = (state: SessionState): string | null => state.errorMessage;
export const selectIsBusy = (state: SessionState): boolean =>
  state.sessionPhase === "submitting" || state.sessionPhase === "playing";
export const selectSuggestedNext = (state: SessionState): IslandId | null => state.suggestedNext;
/** The same object until the next reply or autoplay change, so React can read it as is. */
export const selectStageReplay = (state: SessionState): StageReplay => state.stageReplay;
export const selectLastRun = (state: SessionState): RunDone | null => state.lastRun;
/** The latest reply's visible call, for the results card slot (brief-ui-w3d step 5): null without one. */
export const selectLastRunCall = (state: SessionState): VisibleCall | null => state.lastRun?.response.run?.call ?? null;

/** The latest visible call the objective's replies carried this visit (see SessionState.lastCalls), or null. */
export function selectLastCall(objectiveId: string): (state: SessionState) => VisibleCall | null {
  return (state) => state.lastCalls[objectiveId] ?? null;
}

export function selectRunPhase(state: SessionState): RunPhase {
  if (state.sessionPhase === "submitting") return "waiting";
  if (state.sessionPhase === "playing") return "replay";
  return "idle";
}

/** The objective's editor files, or null before its first open. */
export function selectEditorFiles(objectiveId: string): (state: SessionState) => readonly PlayerFile[] | null {
  return (state) => state.editorFiles[objectiveId] ?? null;
}
