/**
 * The FIXTURE RunTransport: what backend's real RunController (handoff 4) calls in place of the global
 * fetch until the cutover. It answers like the run API: it waits like a run, reads the body with the
 * contract's parseRunSubmission (400 infra-request when refused) and answers 200 with the engine reply the
 * picked outcome names (cannedReplies.ts); "server-error" answers 503 with an infra_error body and
 * "network-error" rejects as a fetch does when no server answers. It honours the controller's AbortSignal.
 * The player's code never runs: onReply labels every answer FIXTURE. Removed at chore/m2-reconcile.
 */
import type { RunTransport } from "@/fixtures/engine/backend/lib/client/runController";
import type { CatalogObjective } from "@/fixtures/engine/first-pass/types";
import { catalogData } from "@/lib/ui/catalog";
import {
  INFRA_REQUEST,
  INFRA_RUNNER,
  infraError,
  mintRunId as mintServerRunId,
  parseRunSubmission,
  type Parsed,
  type RunResponseV2,
  type RunSubmissionV2,
} from "@/lib/ui/runTypes";
import { engineReply, type EngineOutcome, type FixtureReplySource } from "./cannedReplies";
import {
  BUILD_FAILED_LABEL,
  INFRA_ERROR_MESSAGE,
  NETWORK_ERROR_LABEL,
  REQUEST_REFUSED_LABEL,
  SERVER_ERROR_LABEL,
  buildFailedMessage,
  fixtureReplyLabel,
} from "./strings";

export type { FixtureReplySource };

/** The outcomes the FIXTURE control offers: what the real controller can produce before backend's step 8. */
export const FIXTURE_RUN_OUTCOMES = [
  "pass",
  "fail",
  "compile-error",
  "runtime-error",
  "time-limit",
  "memory-limit",
  "gate-error",
  "network-error",
  "server-error",
] as const;
export type FixtureRunOutcome = (typeof FIXTURE_RUN_OUTCOMES)[number];

/** How long a FIXTURE run takes to answer: long enough for Bossy's prep animation. */
export const FIXTURE_REPLY_DELAY_MS = 2_400;

export type TimerHandle = ReturnType<typeof setTimeout>;

export interface FixtureReplyRecord {
  /** The submission's objective; null when the body could not be read. */
  readonly objectiveId: string | null;
  readonly outcome: FixtureRunOutcome;
  readonly source: FixtureReplySource;
  /** DRAFT copy: what the answer is and where it came from, for the FIXTURE label beside the run. */
  readonly label: string;
}

export interface FixtureTransportOptions {
  /** The picked outcome, read once as each request goes out. */
  readonly outcome: () => FixtureRunOutcome;
  /** Default: the validated catalog (lib/ui/catalog.ts). */
  readonly objectives?: ReadonlyMap<string, CatalogObjective>;
  readonly delayMs?: number;
  readonly setTimer?: (callback: () => void, ms: number) => TimerHandle;
  readonly clearTimer?: (handle: TimerHandle) => void;
  /** Default: the contract's mintRunId, the server's format. */
  readonly mintRunId?: () => string;
  /** Every answer, labelled; never called for a request aborted before its answer. */
  readonly onReply?: (record: FixtureReplyRecord) => void;
  /** A canned reply that could not be built; it is answered 500 infra_error. Default: rethrow in a microtask. */
  readonly onError?: (error: unknown) => void;
}

const HTTP_OK = 200;
const HTTP_BAD_REQUEST = 400;
const HTTP_SERVER_ERROR = 500;
const HTTP_UNAVAILABLE = 503;
const JSON_HEADERS = { "Content-Type": "application/json" } as const;
/** What a browser's fetch rejects with when no server answers. */
const NETWORK_FAILURE = "Failed to fetch";
const ABORTED = "The run was aborted.";
/** The run API's own answers name no engine and took no engine time (contract infraError). */
const NO_ENGINE = { engineHash: "", elapsedMs: 0 } as const;

type Answer =
  | { readonly kind: "response"; readonly response: Response; readonly record: FixtureReplyRecord }
  | { readonly kind: "network"; readonly record: FixtureReplyRecord };

const abortError = (): DOMException => new DOMException(ABORTED, "AbortError");

const json = (body: RunResponseV2, status: number): Response =>
  new Response(JSON.stringify(body), { status, headers: JSON_HEADERS });

const messageOf = (error: unknown): string => (error instanceof Error ? error.message : String(error));

function readSubmission(body: string): Parsed<RunSubmissionV2> {
  let value: unknown;
  try {
    value = JSON.parse(body);
  } catch {
    return { ok: false, message: "the request body is not JSON" };
  }
  return parseRunSubmission(value);
}

interface TransportDeps {
  readonly objectives: ReadonlyMap<string, CatalogObjective>;
  readonly delayMs: number;
  readonly setTimer: (callback: () => void, ms: number) => TimerHandle;
  readonly clearTimer: (handle: TimerHandle) => void;
  readonly mintRunId: () => string;
  readonly onError: (error: unknown) => void;
}

function depsOf(options: FixtureTransportOptions): TransportDeps {
  return {
    objectives: options.objectives ?? catalogData().objectives,
    delayMs: options.delayMs ?? FIXTURE_REPLY_DELAY_MS,
    setTimer: options.setTimer ?? ((callback: () => void, ms: number): TimerHandle => setTimeout(callback, ms)),
    clearTimer: options.clearTimer ?? ((handle: TimerHandle): void => clearTimeout(handle)),
    mintRunId: options.mintRunId ?? mintServerRunId,
    onError:
      options.onError ??
      ((error: unknown): void => {
        queueMicrotask(() => {
          throw error;
        });
      }),
  };
}

/** Waits like a run; rejects with an AbortError as soon as the signal fires, and drops its timer. */
function wait(deps: TransportDeps, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(abortError());
      return;
    }
    const onAbort = (): void => {
      deps.clearTimer(handle);
      reject(abortError());
    };
    const handle = deps.setTimer(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, deps.delayMs);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

async function engineAnswer(deps: TransportDeps, outcome: EngineOutcome, submission: RunSubmissionV2): Promise<Answer> {
  const { objectiveId } = submission;
  try {
    const { response, source } = await engineReply(outcome, submission, deps.mintRunId(), deps.objectives.get(objectiveId));
    const call = response.run === null ? null : response.run.call;
    const record = { objectiveId, outcome, source, label: fixtureReplyLabel({ objectiveId, outcome, source, call }) };
    return { kind: "response", response: json(response, HTTP_OK), record };
  } catch (error) {
    deps.onError(error);
    const failure = infraError(INFRA_RUNNER, buildFailedMessage(messageOf(error)), NO_ENGINE);
    const record = { objectiveId, outcome, source: "canned" as const, label: BUILD_FAILED_LABEL };
    return { kind: "response", response: json(failure, HTTP_SERVER_ERROR), record };
  }
}

/** The answer the run API would give, in its order: no server, an unavailable server, a refused body, a run. */
async function answer(deps: TransportDeps, outcome: FixtureRunOutcome, body: string): Promise<Answer> {
  const submission = readSubmission(body);
  const objectiveId = submission.ok ? submission.value.objectiveId : null;
  const canned = (label: string): FixtureReplyRecord => ({ objectiveId, outcome, source: "canned", label });
  if (outcome === "network-error") return { kind: "network", record: canned(NETWORK_ERROR_LABEL) };
  if (outcome === "server-error") {
    const unavailable = infraError(INFRA_RUNNER, INFRA_ERROR_MESSAGE, NO_ENGINE);
    return { kind: "response", response: json(unavailable, HTTP_UNAVAILABLE), record: canned(SERVER_ERROR_LABEL) };
  }
  if (!submission.ok) {
    const refused = infraError(INFRA_REQUEST, submission.message, NO_ENGINE);
    return { kind: "response", response: json(refused, HTTP_BAD_REQUEST), record: canned(REQUEST_REFUSED_LABEL) };
  }
  return engineAnswer(deps, outcome, submission.value);
}

/** The RunTransport to hand createRunController as `fetch`. */
export function createFixtureTransport(options: FixtureTransportOptions): RunTransport {
  const deps = depsOf(options);
  const onReply = options.onReply ?? ((): void => undefined);
  return async (_url, init) => {
    const outcome = options.outcome();
    await wait(deps, init.signal);
    const result = await answer(deps, outcome, init.body);
    if (init.signal.aborted) throw abortError();
    onReply(result.record);
    if (result.kind === "network") throw new TypeError(NETWORK_FAILURE);
    return result.response;
  };
}
