/**
 * The run loop (brief-ui-w3a step 3; on the page's run kit since brief-ui-w5-kitprep Update 5). It turns
 * an objective's editor files into one RunSubmissionV2, submits it through the page's RunController
 * (backend's real controller: over /api/run on the live kit, the FIXTURE transport on the dev pages' kit)
 * and moves the session store through its phases from the reply. The controller commits the save before the reply
 * lands; nothing here writes it. Play is blocked while the save would not load (backend README).
 * The kit's Run and Run again call run(); Close and Escape on the results call dismissResult(); the
 * island screen calls finishReplay() when the replay clock stops on the last frame.
 *
 * The hooks at the end read the controller with useSyncExternalStore. While a run is in flight the
 * timer (and Bossy's prep) reads RunRunning.elapsedMs() from its own frame loop, because the
 * controller does not notify as time passes (founder ruling "Bossy prep + timer").
 */
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import {
  canTransition,
  endStageAutoplay,
  recordRun,
  sourceFiles,
  transitionSession,
  useSessionStore,
} from "@/lib/stores/session";
import type { KitChallenge } from "@/lib/ui/kit/challenge";
import type { RunKit } from "@/lib/ui/run/runKit";
import { useRunKitGetter } from "@/lib/ui/run/runKitContext";
import { INFRA_ERROR_MESSAGE, RUNNER_BUSY_MESSAGE } from "@/lib/ui/run/strings";
import {
  hasReplayStart,
  type RunController,
  type RunControllerState,
  type RunDone,
  type RunPart,
  type RunRunning,
  type RunStatus,
  type RunSubmissionV2,
  type SaveStore,
} from "@/lib/ui/runTypes";

/** Where the session went once the reply was handled. */
export type SettledPhase = "playing" | "result" | "error";

export type LoopRunEnd =
  /** A run was in flight, or the session was replaying: nothing changed. */
  | { readonly kind: "refused" }
  /** The save would not load: nothing was sent, and play waits until the player starts over. */
  | { readonly kind: "blocked" }
  /** abort() stopped it; the controller drops a reply that still arrives. */
  | { readonly kind: "aborted" }
  | { readonly kind: "settled"; readonly phase: SettledPhase };

/** What a run needs of the open challenge: its id (its editor files), its wrapper and its island (the replay's). */
export type LoopChallenge = Pick<KitChallenge, "id" | "wrapper" | "island">;

export interface Loop {
  /** Runs the challenge's editor files once. Settles when the reply is handled; rejects only on a bug. */
  readonly run: (challenge: LoopChallenge) => Promise<LoopRunEnd>;
  /** Stops the run in flight or the replay: back to editing, the late reply dropped. */
  readonly abort: () => void;
  /** The replay reached its end: playing -> result. Does nothing in any other phase. */
  readonly finishReplay: () => void;
  /** The player closed the results: result -> editing. Does nothing in any other phase. */
  readonly dismissResult: () => void;
}

/** What the loop needs from the page: the run controller, and the save store to block play on. */
export interface LoopDeps {
  readonly controller: RunController;
  readonly saveStore: Pick<SaveStore, "getSnapshot">;
}

/** Runs read their timer from a frame loop: the browser's requestAnimationFrame, or a test's. */
export interface FrameScheduler {
  readonly request: (callback: () => void) => number;
  readonly cancel: (handle: number) => void;
}

/** The run timer's step: it shows tenths of a second, so it re-renders only when the tenth changes. */
export const RUN_TIMER_STEP_MS = 100;

const REFUSED: LoopRunEnd = Object.freeze({ kind: "refused" });
const BLOCKED: LoopRunEnd = Object.freeze({ kind: "blocked" });
const ABORTED: LoopRunEnd = Object.freeze({ kind: "aborted" });
const CONTRACT_VERSION = 2;
const RUN_MODE = "run";
/** The contract's save field is @unstable and the engine does not read it yet: the run sends none. */
const NO_SAVE = null;
const SERVER_RUN_STATE: RunControllerState = Object.freeze({ phase: "idle" });
const BROWSER_FRAMES: FrameScheduler = {
  request: (callback) => window.requestAnimationFrame(callback),
  cancel: (handle) => window.cancelAnimationFrame(handle),
};

/** The two server-side failures with their own message; every other reply shows its result. */
const SERVER_ERROR_MESSAGES: Readonly<Partial<Record<RunStatus, string>>> = {
  runner_busy: RUNNER_BUSY_MESSAGE,
  infra_error: INFRA_ERROR_MESSAGE,
};

/**
 * The run for the challenge's editor files, with the challenge's own wrapper: "strategy-body" sends
 * only the run() body, "none" the whole files with their method shells. Throws when it is not open.
 */
export function buildSubmission(challenge: Pick<KitChallenge, "id" | "wrapper">): RunSubmissionV2 {
  const objectiveId = challenge.id;
  const files = useSessionStore.getState().editorFiles[objectiveId];
  if (files === undefined) throw new Error(`objective "${objectiveId}" is not open: call openChallenge first`);
  return { v: CONTRACT_VERSION, mode: RUN_MODE, objectiveId, wrapper: challenge.wrapper, files: sourceFiles(files), save: NO_SAVE };
}

/** A reply is replayed when its run has a start and at least one frame. */
function isReplayable(run: RunPart | null): boolean {
  return run !== null && hasReplayStart(run) && run.frames.length > 0;
}

/** Records the reply, then moves the session; a recording bug still leaves the session in a phase the player can act on. */
function settle(done: RunDone, islandId: LoopChallenge["island"]): SettledPhase {
  try {
    recordRun(done, islandId);
  } catch (error: unknown) {
    transitionSession("error", INFRA_ERROR_MESSAGE);
    throw error;
  }
  const message = SERVER_ERROR_MESSAGES[done.response.status];
  if (message !== undefined) {
    transitionSession("error", message);
    return "error";
  }
  const next = isReplayable(done.response.run) ? "playing" : "result";
  transitionSession(next);
  return next;
}

export function createLoop({ controller, saveStore }: LoopDeps): Loop {
  const canSubmit = (): boolean => canTransition(useSessionStore.getState().sessionPhase, "submitting");

  async function run(challenge: LoopChallenge): Promise<LoopRunEnd> {
    if (!canSubmit()) return REFUSED;
    if (saveStore.getSnapshot().save === null) return BLOCKED;
    const submitted = controller.submit(buildSubmission(challenge));
    if (!submitted.accepted) return REFUSED;
    endStageAutoplay();
    transitionSession("submitting");
    const end = await submitted.ended;
    return end.kind === "aborted" ? ABORTED : { kind: "settled", phase: settle(end.state, challenge.island) };
  }

  function abort(): void {
    controller.abort();
    endStageAutoplay();
    const phase = useSessionStore.getState().sessionPhase;
    if (phase === "submitting" || phase === "playing") transitionSession("editing");
  }

  function finishReplay(): void {
    if (useSessionStore.getState().sessionPhase !== "playing") return;
    endStageAutoplay();
    transitionSession("result");
  }

  function dismissResult(): void {
    if (useSessionStore.getState().sessionPhase !== "result") return;
    transitionSession("editing");
  }

  return { run, abort, finishReplay, dismissResult };
}

const pageLoops = new WeakMap<RunKit, Loop>();

/** The page's loop, on the kit its provider hands out (useRunKitGetter). Browser only, as the kits are. */
export function pageLoop(getKit: () => RunKit): Loop {
  const kit = getKit();
  const known = pageLoops.get(kit);
  if (known !== undefined) return known;
  const loop = createLoop(kit);
  pageLoops.set(kit, loop);
  return loop;
}

const serverRunState = (): RunControllerState => SERVER_RUN_STATE;

/** The controller's state, re-read on every change it reports; idle in the server render. */
export function useRunState(controller: RunController): RunControllerState {
  const subscribe = useCallback((listener: () => void) => controller.subscribe(listener), [controller]);
  const read = useCallback(() => controller.getState(), [controller]);
  return useSyncExternalStore(subscribe, read, serverRunState);
}

/** The page's run controller state (its provider's kit), without touching the kit in the server render: idle there. */
export function usePageRunState(): RunControllerState {
  const getKit = useRunKitGetter();
  const subscribe = useCallback((listener: () => void) => getKit().controller.subscribe(listener), [getKit]);
  const read = useCallback((): RunControllerState => getKit().controller.getState(), [getKit]);
  return useSyncExternalStore(subscribe, read, serverRunState);
}

interface TimerTick {
  readonly run: RunRunning;
  readonly ms: number;
}

/**
 * Milliseconds the run in flight has taken, in RUN_TIMER_STEP_MS steps, read from `frames` each frame
 * (the controller does not notify as time passes); null when no run is in flight.
 */
export function useRunElapsedMs(state: RunControllerState, frames: FrameScheduler = BROWSER_FRAMES): number | null {
  const running = state.phase === "running" ? state : null;
  const [tick, setTick] = useState<TimerTick | null>(null);
  useEffect(() => {
    if (running === null) return undefined;
    let handle = 0;
    const step = (): void => {
      const ms = Math.floor(running.elapsedMs() / RUN_TIMER_STEP_MS) * RUN_TIMER_STEP_MS;
      setTick((current) => (current !== null && current.run === running && current.ms === ms ? current : { run: running, ms }));
      handle = frames.request(step);
    };
    handle = frames.request(step);
    return () => frames.cancel(handle);
  }, [running, frames]);
  if (running === null) return null;
  return tick !== null && tick.run === running ? tick.ms : 0;
}
