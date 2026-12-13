/**
 * FIXTURE RunController: the contract's exact RunController semantics (contract v2, RunController
 * section) over canned replies, until backend's lib/client/runController.ts (M1 step 10) replaces it at
 * chore/m2-reconcile. Every run it answers must show FIXTURE_RUN_LABEL: the run bar's FIXTURE control
 * picks the reply, never the player's code. A reply build that fails (a broken source, or a reply the
 * contract's parseEnvelope refuses) lands as the run API's infra_error, with the error kept in lastError.
 */
import { buildFixtureReply, cannedServerReply, type FixtureOutcome } from "./fixtureReplies";
import {
  mintRunId as mintServerRunId,
  type RunController,
  type RunControllerState,
  type RunDone,
  type RunEnd,
  type RunIdle,
  type RunResponseV2,
  type RunRunning,
  type RunSubmissionV2,
  type SubmitResult,
} from "@/lib/ui/runTypes";

/** DRAFT feel value: the shortest wait, long enough for Bossy's prep and the run bar timer to read. */
export const FIXTURE_DELAY_MS = 2400;

/** What setTimer returns: a number in browsers, a Timeout object in Node (whichever setTimeout overload applies). */
export type TimerHandle = number | NodeJS.Timeout;
export type FixtureReplyBuilder = (
  outcome: FixtureOutcome,
  submission: RunSubmissionV2,
  runId: string,
) => Promise<RunResponseV2>;

export interface FixtureRunControllerOptions {
  /** The run bar's FIXTURE choice, read once per accepted submit. */
  readonly outcome: () => FixtureOutcome;
  /** The shortest wait before the reply lands, in ms. Default FIXTURE_DELAY_MS. */
  readonly delayMs?: number;
  /** A monotonic clock in ms. Default performance.now(). */
  readonly now?: () => number;
  /** Default setTimeout. */
  readonly setTimer?: (callback: () => void, ms: number) => TimerHandle;
  /** Default clearTimeout. */
  readonly clearTimer?: (handle: TimerHandle) => void;
  /** Default: the contract's mintRunId, 24 base64url characters as the server mints them. */
  readonly mintRunId?: () => string;
  /** Default buildFixtureReply. Tests inject failures here. */
  readonly buildReply?: FixtureReplyBuilder;
}

interface Flight {
  readonly id: number;
  readonly timer: TimerHandle;
  readonly settle: (end: RunEnd) => void;
}

const IDLE: RunIdle = Object.freeze({ phase: "idle" });
const REFUSED: SubmitResult = Object.freeze({ accepted: false, reason: "already-running" });

/** A promise and its resolve function; the executor runs synchronously, so `resolve` is set on return. */
function settleable<T>(): { readonly promise: Promise<T>; readonly resolve: (value: T) => void } {
  let resolve: (value: T) => void = () => undefined;
  const promise = new Promise<T>((settle) => {
    resolve = settle;
  });
  return { promise, resolve };
}

export class FixtureRunController implements RunController {
  private state: RunControllerState = IDLE;
  private flight: Flight | null = null;
  private flights = 0;
  private error: unknown = null;
  private readonly listeners = new Set<(state: RunControllerState) => void>();
  private readonly outcome: () => FixtureOutcome;
  private readonly delayMs: number;
  private readonly now: () => number;
  private readonly setTimer: (callback: () => void, ms: number) => TimerHandle;
  private readonly clearTimer: (handle: TimerHandle) => void;
  private readonly mintRunId: () => string;
  private readonly buildReply: FixtureReplyBuilder;

  constructor(options: FixtureRunControllerOptions) {
    const delayMs = options.delayMs ?? FIXTURE_DELAY_MS;
    if (!Number.isFinite(delayMs) || delayMs < 0) {
      throw new RangeError(`delayMs must be a finite number of ms, 0 or more; got ${delayMs}`);
    }
    this.outcome = options.outcome;
    this.delayMs = delayMs;
    this.now = options.now ?? (() => performance.now());
    this.setTimer = options.setTimer ?? ((callback, ms) => setTimeout(callback, ms));
    this.clearTimer = options.clearTimer ?? ((handle) => clearTimeout(handle));
    this.mintRunId = options.mintRunId ?? mintServerRunId;
    this.buildReply = options.buildReply ?? buildFixtureReply;
  }

  /** The last error a reply build threw, kept for tests and debugging; null until one does. */
  get lastError(): unknown {
    return this.error;
  }

  getState(): RunControllerState {
    return this.state;
  }

  subscribe(listener: (state: RunControllerState) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  submit(submission: RunSubmissionV2): SubmitResult {
    if (this.state.phase === "running") return REFUSED;
    const runId = this.mintRunId();
    const startedAt = this.now();
    const id = ++this.flights;
    const ended = settleable<RunEnd>();
    const delay = settleable<void>();
    const timer = this.setTimer(() => delay.resolve(), this.delayMs);
    this.flight = { id, timer, settle: ended.resolve };
    const reply = this.build(submission, runId);
    void Promise.all([reply, delay.promise]).then(([response]) => this.land(id, submission, response));
    this.setState(this.running(submission, startedAt));
    return { accepted: true, ended: ended.promise };
  }

  abort(): void {
    const flight = this.flight;
    if (flight === null) return;
    this.flight = null;
    this.clearTimer(flight.timer);
    this.state = IDLE;
    flight.settle({ kind: "aborted" });
    this.notify();
  }

  /** Never rejects: a failed build becomes the infra_error reply, and the error is kept in lastError. */
  private async build(submission: RunSubmissionV2, runId: string): Promise<RunResponseV2> {
    try {
      return await this.buildReply(this.outcome(), submission, runId);
    } catch (error: unknown) {
      this.error = error;
      return cannedServerReply("infra_error");
    }
  }

  private running(submission: RunSubmissionV2, startedAt: number): RunRunning {
    let highest = 0;
    return {
      phase: "running",
      submission,
      startedAt,
      elapsedMs: () => {
        highest = Math.max(highest, this.now() - startedAt);
        return highest;
      },
    };
  }

  /** The reply of flight `id`; dropped when that flight was aborted. */
  private land(id: number, submission: RunSubmissionV2, response: RunResponseV2): void {
    const flight = this.flight;
    if (flight === null || flight.id !== id) return;
    this.flight = null;
    const saveCommitted = response.status === "ok" && response.objectiveId === submission.objectiveId;
    const done: RunDone = { phase: "done", submission, response, saveCommitted, reward: null };
    this.state = done;
    flight.settle({ kind: "done", state: done });
    this.notify();
  }

  private setState(next: RunControllerState): void {
    this.state = next;
    this.notify();
  }

  private notify(): void {
    const state = this.state;
    for (const listener of [...this.listeners]) listener(state);
  }
}
