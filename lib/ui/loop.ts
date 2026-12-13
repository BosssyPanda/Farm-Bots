/**
 * The loop service (brief-ui-w3a step 3), without React: it turns an objective's editor files into
 * one RunSubmissionV2, submits it to the page's RunController and moves the session store through its
 * phases from the reply. The cockpit wires its controls to run(), abort() and finishReplay() later.
 * Until backend's RunController lands, the page's controller is the FIXTURE one, whose canned reply
 * the run bar's FIXTURE control picks (createFixtureRunController).
 */
import {
  canTransition,
  endStageAutoplay,
  recordRun,
  sourceFiles,
  transitionSession,
  useSessionStore,
} from "@/lib/stores/session";
import { getObjective } from "@/lib/ui/content";
import { codeHash } from "@/lib/ui/run/fixtureProgress";
import { FixtureRunController, type FixtureRunControllerOptions } from "@/lib/ui/run/fixtureRunController";
import { INFRA_ERROR_MESSAGE, RUNNER_BUSY_MESSAGE } from "@/lib/ui/run/strings";
import {
  hasReplayStart,
  type RunController,
  type RunDone,
  type RunPart,
  type RunStatus,
  type RunSubmissionV2,
} from "@/lib/ui/runTypes";

/** Where the session went once the reply was handled. */
export type SettledPhase = "playing" | "result" | "error";

export type LoopRunEnd =
  /** A run was pending or in flight, or the session was replaying: nothing changed. */
  | { readonly kind: "refused" }
  /** abort() stopped it; a reply that still arrives is dropped. */
  | { readonly kind: "aborted" }
  | { readonly kind: "settled"; readonly phase: SettledPhase };

export interface Loop {
  /** Runs the objective's editor files once. Settles when the reply is handled; rejects only on a bug. */
  readonly run: (objectiveId: string) => Promise<LoopRunEnd>;
  /** Stops the pending run, the run in flight or the replay: back to editing, the late reply dropped. */
  readonly abort: () => void;
  /** The replay reached its end: playing -> result. Does nothing in any other phase. */
  readonly finishReplay: () => void;
}

const REFUSED: LoopRunEnd = Object.freeze({ kind: "refused" });
const ABORTED: LoopRunEnd = Object.freeze({ kind: "aborted" });
const CONTRACT_VERSION = 2;
const RUN_MODE = "run";
/** No SaveV2 before M1 step 9: the contract takes an object or null, and the engine only checks that. */
const NO_SAVE = null;

/** The two server-side failures with their own message; every other reply shows its result. */
const SERVER_ERROR_MESSAGES: Readonly<Partial<Record<RunStatus, string>>> = {
  runner_busy: RUNNER_BUSY_MESSAGE,
  infra_error: INFRA_ERROR_MESSAGE,
};

/**
 * The run for the objective's editor files, with the objective's own wrapper: "strategy-body" sends
 * only the run() body, "none" the whole files with their method shells. Throws when it is not open.
 */
export function buildSubmission(objectiveId: string): RunSubmissionV2 {
  const objective = getObjective(objectiveId);
  const files = useSessionStore.getState().editorFiles[objectiveId];
  if (files === undefined) throw new Error(`objective "${objectiveId}" is not open: call openChallenge first`);
  return { v: CONTRACT_VERSION, mode: RUN_MODE, objectiveId, wrapper: objective.wrapper, files: sourceFiles(files), save: NO_SAVE };
}

/** A reply is replayed when its run has a start and at least one frame. */
function isReplayable(run: RunPart | null): boolean {
  return run !== null && hasReplayStart(run) && run.frames.length > 0;
}

/** Records the reply, then moves the session; a recording bug still leaves the session in a phase the player can act on. */
function settle(done: RunDone, runCodeHash: string): SettledPhase {
  try {
    recordRun(done, runCodeHash);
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

export function createLoop(controller: RunController): Loop {
  /** Set while run() hashes the files, before it submits; abort() clears it. */
  let pending: symbol | null = null;
  const canSubmit = (): boolean => canTransition(useSessionStore.getState().sessionPhase, "submitting");

  /** The files' codeHash, or null when abort() came first. Never leaves `pending` set. */
  async function hashUnlessAborted(token: symbol, submission: RunSubmissionV2): Promise<string | null> {
    try {
      const hash = await codeHash(submission.wrapper, submission.files);
      return pending === token ? hash : null;
    } finally {
      if (pending === token) pending = null;
    }
  }

  async function run(objectiveId: string): Promise<LoopRunEnd> {
    if (pending !== null || !canSubmit()) return REFUSED;
    const submission = buildSubmission(objectiveId);
    const token = Symbol(objectiveId);
    pending = token;
    const runCodeHash = await hashUnlessAborted(token, submission);
    if (runCodeHash === null) return ABORTED;
    if (!canSubmit()) return REFUSED;
    const submitted = controller.submit(submission);
    if (!submitted.accepted) return REFUSED;
    endStageAutoplay();
    transitionSession("submitting");
    const end = await submitted.ended;
    return end.kind === "aborted" ? ABORTED : { kind: "settled", phase: settle(end.state, runCodeHash) };
  }

  function abort(): void {
    pending = null;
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

  return { run, abort, finishReplay };
}

/** The page's one FIXTURE controller: its canned reply follows the store's fixtureOutcome. */
export function createFixtureRunController(
  options: Omit<FixtureRunControllerOptions, "outcome"> = {},
): FixtureRunController {
  return new FixtureRunController({ ...options, outcome: () => useSessionStore.getState().fixtureOutcome });
}
