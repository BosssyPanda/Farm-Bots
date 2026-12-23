/*
 * The RunController (M1 step 10, AGENTS.md §5.5): the client side of one run. Implements the contract's
 * RunController interface (lib/runner/contract.ts) with plain TypeScript and no React import.
 *
 * - One flight: submit() while a run is in flight is refused and changes nothing; it never queues.
 * - One server reply per run. It is read with parseRunReply: a contract reply (including objective_locked,
 *   runner_busy and quota_exhausted) passes through as it is. A transport or HTTP failure becomes a response
 *   the controller builds, never an exception: `infra_error` `infra-network` (no answer) or `infra-reply`
 *   (an answer that is not contract v2), and for an HTTP 429 without a contract body (Vercel's firewall
 *   rate-limit page) a runner_busy with code `runner-busy` (M1 step 8).
 * - The save commits when the reply arrives, before the state turns "done" and so before any playback
 *   (bug C6): saveStore.update(applyRun(...)). A reply for another objective, a non-ok reply and a malformed
 *   one leave the save alone (bugs C3, C15); a crash reply moves only the help counters.
 * - abort() returns to idle at once and settles that run's `ended` with "aborted"; a reply that still arrives
 *   is dropped and the save does not change.
 * - Nothing here throws to its caller and `ended` never rejects.
 */

import { breakRow, rightFirstTry, rightLate } from "@/lib/stores/rightRow";
import { addCropsSeen, harvestFrames } from "@/lib/game/cropsSeen";
import { applyRun, type RunChange } from "@/lib/game/progress";
import type { ConceptRegistry } from "@/lib/game/registry";
import {
  INFRA_NETWORK,
  INFRA_REPLY,
  RUNNER_BUSY_MESSAGE,
  type RunController,
  type RunControllerState,
  type RunDone,
  type RunEnd,
  type RunResponseV2,
  type RunReward,
  type RunRunning,
  type RunSubmissionV2,
  type SubmitResult,
  infraError,
  parseRunReply,
  runApiResponse,
} from "@/lib/runner/contract";
import type { SaveStore } from "./saveStore";

/**
 * How the controller reaches the run API: pass the global `fetch` as is. The controller calls the transport
 * unbound, because a browser's fetch rejects any other receiver ("Illegal invocation"). The controller passes
 * the AbortSignal that abort() fires; a transport must reject (or ignore it) when it fires.
 */
export type RunTransport = (
  url: string,
  init: { method: "POST"; headers: Record<string, string>; body: string; signal: AbortSignal },
) => Promise<Response>;

export interface RunControllerOptions {
  readonly fetch: RunTransport;
  /** A monotonic clock in milliseconds: pass `() => performance.now()`. A bare `performance.now` throws "Illegal invocation" when called. */
  readonly clock: () => number;
  /** Epoch milliseconds (Date.now), for the save. */
  readonly now: () => number;
  /** The device's UTC offset in minutes, east positive (`() => -new Date().getTimezoneOffset()`): the day boundary is local 04:00. */
  readonly offsetMinutes: () => number;
  readonly saveStore: SaveStore;
  readonly registry: ConceptRegistry;
  /** Receives every error the controller catches (a throwing listener or save update). Default: rethrow in a microtask. */
  readonly onError?: (error: unknown) => void;
}

export const RUN_ENDPOINT = "/api/run";

/** Whether a reply body is a JSON object that says it is contract v2 (`"v": 2`): such a body is the run API's, not a proxy's. */
function claimsContractV2(text: string): boolean {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === "object" && value !== null && !Array.isArray(value) && (value as { v?: unknown }).v === 2;
  } catch {
    return false;
  }
}

const IDLE: RunControllerState = { phase: "idle" };

/** What a committed pass paid, or null when the change was not a pass (a failure, a crash or an ignored reply). */
function rewardOf(change: RunChange | null, rightRow: number): RunReward | null {
  if (change === null || change.kind !== "pass") {
    return null;
  }
  return { xp: change.xp, levelUp: change.levelUp, firstPass: change.firstPass, ticks: change.ticks, oldBestTicks: change.oldBestTicks, mastered: change.newlyMastered, rightRow };
}

export function createRunController(deps: RunControllerOptions): RunController {
  const onError =
    deps.onError ??
    ((error: unknown): void => {
      queueMicrotask(() => {
        throw error;
      });
    });
  const listeners = new Set<(state: RunControllerState) => void>();
  let state: RunControllerState = IDLE;
  /** The row after the latest pass (lib/stores/rightRow.ts, shared with the lesson steps), for its reward. */
  let rightRow = 0;
  /** The run in flight: its abort handle and the settle function of its `ended` promise. */
  let flight: { readonly abort: AbortController; readonly settle: (end: RunEnd) => void } | null = null;

  function setState(next: RunControllerState): void {
    state = next;
    for (const listener of [...listeners]) {
      try {
        listener(next);
      } catch (error) {
        onError(error); // a subscriber's failure must not stop the others or the run
      }
    }
  }

  function failure(code: string, message: string, startedAt: number): RunResponseV2 {
    return infraError(code, message, { engineHash: "", elapsedMs: Math.max(0, Math.round(deps.clock() - startedAt)) });
  }

  /** The run API's reply, or the infra_error the controller builds. Never throws. */
  async function requestReply(submission: RunSubmissionV2, signal: AbortSignal, startedAt: number): Promise<RunResponseV2> {
    let status: number;
    let text: string;
    try {
      // Unbound: called as deps.fetch(...), a browser's fetch would reject deps as its receiver.
      const transport = deps.fetch;
      const reply = await transport(RUN_ENDPOINT, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(submission),
        signal,
      });
      status = reply.status;
      text = await reply.text();
    } catch {
      return failure(INFRA_NETWORK, "The game could not reach the server. Check your connection and run again.", startedAt);
    }
    const parsed = parseRunReply(status, text, submission);
    if (!parsed.ok) {
      if (status === 429 && !claimsContractV2(text)) {
        // A 429 the run API did not write (the firewall's rate limit answers before the route runs): the run
        // never started, so it reads as runner_busy. A 429 body that claims contract v2 but is malformed stays
        // an infra-reply, so a server bug shows instead of reading as load.
        return runApiResponse("runner_busy", submission.objectiveId, RUNNER_BUSY_MESSAGE, Math.max(0, Math.round(deps.clock() - startedAt)));
      }
      return failure(INFRA_REPLY, `The server's answer could not be read (HTTP ${status}): ${parsed.message}.`, startedAt);
    }
    return parsed.value;
  }

  function submit(submission: RunSubmissionV2): SubmitResult {
    if (flight !== null) {
      return { accepted: false, reason: "already-running" };
    }
    const startedAt = deps.clock();
    const abort = new AbortController();
    let settle: (end: RunEnd) => void = () => undefined;
    const ended = new Promise<RunEnd>((resolve) => {
      settle = resolve;
    });
    const mine = { abort, settle };
    flight = mine;
    const running: RunRunning = {
      phase: "running",
      submission,
      startedAt,
      elapsedMs: () => Math.max(0, deps.clock() - startedAt),
    };
    setState(running);

    void (async () => {
      let response: RunResponseV2;
      try {
        response = await requestReply(submission, abort.signal, startedAt);
      } catch {
        response = failure(INFRA_REPLY, "The game could not read the server's answer.", startedAt);
      }
      if (flight !== mine) {
        return; // aborted while the reply was on its way: dropped
      }
      let saveCommitted = false;
      // applyRun's change, read back after the store commits it: the pass sheet's reward comes from it.
      const applied: { change: RunChange | null } = { change: null };
      try {
        const result = deps.saveStore.update((save) => {
          // The text kept with a pass or a failure is the repaired text when autocorrect repaired it (the player sees that text).
          const { repaired } = response;
          const kept = repaired === undefined ? submission : { ...submission, files: submission.files.map((file) => ({ ...file, content: repaired.find((fixed) => fixed.name === file.name)?.content ?? file.content })) };
          const outcome = applyRun(save, deps.registry, kept, response, deps.now(), deps.offsetMinutes());
          applied.change = outcome.change;
          return addCropsSeen(outcome.save, harvestFrames(response.run));
        });
        saveCommitted = result.ok && result.changed;
      } catch (error) {
        onError(error);
      }
      // The row of right answers (lib/stores/rightRow.ts): a pass on the first try raises it, a counted wrong run ends it.
      if (applied.change?.kind === "pass") rightRow = applied.change.firstTry ? rightFirstTry() : rightLate();
      else if (applied.change?.kind === "fail" && applied.change.counted) breakRow();
      flight = null;
      const done: RunDone = { phase: "done", submission, response, saveCommitted, reward: saveCommitted ? rewardOf(applied.change, rightRow) : null };
      setState(done);
      settle({ kind: "done", state: done });
    })();

    return { accepted: true, ended };
  }

  function abort(): void {
    const current = flight;
    if (current === null) {
      return;
    }
    flight = null;
    current.abort.abort();
    setState(IDLE);
    current.settle({ kind: "aborted" });
  }

  return {
    getState: () => state,
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    submit,
    abort,
  };
}
