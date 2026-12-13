// @vitest-environment node
import { describe, expect, expectTypeOf, it, vi } from "vitest";
import firstSproutReference from "@/fixtures/engine/backend/envelopes/first-sprout.reference.json";
import { FixtureReplyError, buildFixtureReply, checked, type FixtureOutcome } from "@/lib/ui/run/fixtureReplies";
import { FIXTURE_DELAY_MS, FixtureRunController, type FixtureReplyBuilder } from "@/lib/ui/run/fixtureRunController";
import { INFRA_ERROR_MESSAGE } from "@/lib/ui/run/strings";
import {
  isPassing,
  type RunController,
  type RunControllerState,
  type RunResponseV2,
  type RunSubmissionV2,
  type SubmitResult,
} from "@/lib/ui/runTypes";

/**
 * lib/ui/run/fixtureRunController.ts: the contract's RunController semantics over canned replies.
 * A manual clock, timer queue and reply builder let each test decide when time passes and when
 * the reply is ready.
 */

/** The server's runId format: 24 base64url characters (contract mintRunId). */
const SERVER_RUN_ID = /^[A-Za-z0-9_-]{24}$/;
const SUBMISSION: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: "first-sprout",
  wrapper: "strategy-body",
  files: [{ name: "Strategy.java", content: "drone.plant(Crop.WHEAT);" }],
  save: null,
};

function reply(changes: Partial<RunResponseV2> = {}): RunResponseV2 {
  return {
    v: 2,
    runId: "fixture-1",
    objectiveId: "first-sprout",
    status: "ok",
    diagnostics: [],
    run: null,
    verdict: null,
    meta: { engineHash: "test", elapsedMs: 0, frameBytes: 0 },
    ...changes,
  };
}

interface Deferred<T> {
  readonly promise: Promise<T>;
  resolve(value: T): void;
  reject(reason: unknown): void;
}

function deferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined;
  let reject: (reason: unknown) => void = () => undefined;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

interface Build {
  readonly outcome: FixtureOutcome;
  readonly runId: string;
  readonly reply: Deferred<RunResponseV2>;
}

function harness(outcome: () => FixtureOutcome = () => "pass", delayMs?: number) {
  let clock = 1000;
  let nextTimer = 1;
  const timers = new Map<number, { readonly callback: () => void; readonly ms: number }>();
  const builds: Build[] = [];
  const states: RunControllerState[] = [];
  const controller = new FixtureRunController({
    outcome,
    delayMs,
    now: () => clock,
    setTimer: (callback, ms) => {
      const id = nextTimer++;
      timers.set(id, { callback, ms });
      return id;
    },
    clearTimer: (handle) => {
      if (typeof handle === "number") timers.delete(handle);
    },
    buildReply: (chosen, _submission, runId) => {
      const pending = deferred<RunResponseV2>();
      builds.push({ outcome: chosen, runId, reply: pending });
      return pending.promise;
    },
  });
  controller.subscribe((state) => states.push(state));
  const fireTimers = (): void => {
    for (const [id, timer] of [...timers]) {
      timers.delete(id);
      timer.callback();
    }
  };
  const setClock = (ms: number): void => {
    clock = ms;
  };
  return { controller, timers, builds, states, fireTimers, setClock };
}

/** Lets pending promise callbacks run (a real macrotask; the controller's timers are the manual ones). */
const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));
const phases = (states: readonly RunControllerState[]): string[] => states.map((state) => state.phase);

function accepted(result: SubmitResult) {
  if (!result.accepted) throw new Error("submit() was refused");
  return result;
}

describe("FixtureRunController", () => {
  it("satisfies the contract's RunController and starts idle", () => {
    expectTypeOf<FixtureRunController>().toExtend<RunController>();
    const controller: RunController = new FixtureRunController({ outcome: () => "pass" });
    expect(controller.getState()).toEqual({ phase: "idle" });
  });

  it("is single flight: a submit while running is refused and changes nothing", () => {
    const h = harness();
    expect(h.controller.submit(SUBMISSION).accepted).toBe(true);
    const running = h.controller.getState();
    expect(h.controller.submit({ ...SUBMISSION, objectiveId: "sweep-the-field" })).toEqual({
      accepted: false,
      reason: "already-running",
    });
    expect(h.controller.getState()).toBe(running);
    expect(h.builds).toHaveLength(1);
    expect(phases(h.states)).toEqual(["running"]);
  });

  it("lands the reply only once both the delay and the build are over", async () => {
    const h = harness();
    h.controller.submit(SUBMISSION);
    expect([...h.timers.values()].map((timer) => timer.ms)).toEqual([FIXTURE_DELAY_MS]);
    h.builds[0].reply.resolve(reply());
    await flush();
    expect(h.controller.getState().phase).toBe("running");
    h.fireTimers();
    await flush();
    expect(h.controller.getState().phase).toBe("done");

    const slow = harness(() => "pass", 50);
    slow.controller.submit(SUBMISSION);
    expect([...slow.timers.values()].map((timer) => timer.ms)).toEqual([50]);
    slow.fireTimers();
    await flush();
    expect(slow.controller.getState().phase).toBe("running");
    slow.builds[0].reply.resolve(reply());
    await flush();
    expect(slow.controller.getState().phase).toBe("done");
  });

  it("notifies idle to running to done to running, never as time passes, and replaces the held reply", async () => {
    const h = harness();
    h.controller.submit(SUBMISSION);
    h.builds[0].reply.resolve(reply({ runId: "fixture-1" }));
    h.fireTimers();
    await flush();
    expect(h.controller.getState()).toMatchObject({ phase: "done", submission: SUBMISSION, saveCommitted: true });
    h.controller.submit(SUBMISSION);
    expect(phases(h.states)).toEqual(["running", "done", "running"]);
    const running = h.controller.getState();
    h.setClock(9000);
    if (running.phase === "running") running.elapsedMs();
    expect(h.states).toHaveLength(3);
    h.builds[1].reply.resolve(reply({ runId: "fixture-2" }));
    h.fireTimers();
    await flush();
    expect(h.controller.getState()).toMatchObject({ phase: "done", response: { runId: "fixture-2" } });
  });

  it("abort() returns to idle at once, settles ended as aborted and drops the late reply", async () => {
    const h = harness();
    const result = accepted(h.controller.submit(SUBMISSION));
    h.controller.abort();
    expect(h.controller.getState()).toEqual({ phase: "idle" });
    expect(h.timers.size).toBe(0);
    await expect(result.ended).resolves.toEqual({ kind: "aborted" });
    h.builds[0].reply.resolve(reply());
    await flush();
    expect(h.controller.getState()).toEqual({ phase: "idle" });

    const late = accepted(h.controller.submit(SUBMISSION));
    h.fireTimers();
    h.controller.abort();
    h.builds[1].reply.resolve(reply());
    await flush();
    await expect(late.ended).resolves.toEqual({ kind: "aborted" });
    expect(h.controller.getState()).toEqual({ phase: "idle" });
    expect(phases(h.states)).toEqual(["running", "idle", "running", "idle"]);
  });

  it("abort() does nothing when no run is in flight", async () => {
    const h = harness();
    h.controller.abort();
    h.controller.submit(SUBMISSION);
    h.builds[0].reply.resolve(reply());
    h.fireTimers();
    await flush();
    const done = h.controller.getState();
    h.controller.abort();
    expect(h.controller.getState()).toBe(done);
    expect(phases(h.states)).toEqual(["running", "done"]);
  });

  it.each([
    ["ok for the same objective", reply(), true],
    ["ok for another objective", reply({ objectiveId: "sweep-the-field" }), false],
    ["time_limit", reply({ status: "time_limit" }), false],
  ] as const)("saveCommitted for %s is %s", async (_case, response, committed) => {
    const h = harness();
    const result = accepted(h.controller.submit(SUBMISSION));
    h.builds[0].reply.resolve(response);
    h.fireTimers();
    await expect(result.ended).resolves.toEqual({
      kind: "done",
      state: { phase: "done", submission: SUBMISSION, response, saveCommitted: committed, reward: null },
    });
  });

  it("elapsedMs() reads the injected clock and never decreases", () => {
    const h = harness();
    h.controller.submit(SUBMISSION);
    const state = h.controller.getState();
    if (state.phase !== "running") throw new Error("not running");
    expect(state.startedAt).toBe(1000);
    h.setClock(900);
    expect(state.elapsedMs()).toBe(0);
    h.setClock(1500);
    expect(state.elapsedMs()).toBe(500);
    h.setClock(1200);
    expect(state.elapsedMs()).toBe(500);
    h.setClock(3200);
    expect(state.elapsedMs()).toBe(2200);
  });

  it("ends a failed build as infra_error and keeps the error in lastError", async () => {
    const h = harness();
    expect(h.controller.lastError).toBeNull();
    const result = accepted(h.controller.submit(SUBMISSION));
    const failure = new Error("fixture envelope missing");
    h.builds[0].reply.reject(failure);
    h.fireTimers();
    const end = await result.ended;
    expect(h.controller.lastError).toBe(failure);
    if (end.kind !== "done") throw new Error("aborted");
    expect(end.state.saveCommitted).toBe(false);
    expect(end.state.response).toMatchObject({ status: "infra_error", runId: null, objectiveId: null, run: null });
    expect(end.state.response.diagnostics[0]?.message).toBe(INFRA_ERROR_MESSAGE);
  });

  it("treats a throwing outcome choice as a failed build too", async () => {
    const failure = new Error("no outcome chosen");
    const h = harness(() => {
      throw failure;
    });
    const result = accepted(h.controller.submit(SUBMISSION));
    h.fireTimers();
    await expect(result.ended).resolves.toMatchObject({ kind: "done", state: { response: { status: "infra_error" } } });
    expect(h.controller.lastError).toBe(failure);
    expect(h.builds).toHaveLength(0);
  });

  it("reads the outcome and mints a fresh runId in the server's format at each submit", async () => {
    let choice: FixtureOutcome = "fail";
    const outcome = vi.fn(() => choice);
    const h = harness(outcome);
    h.controller.submit(SUBMISSION);
    expect(outcome).toHaveBeenCalledTimes(1);
    h.builds[0].reply.resolve(reply());
    h.fireTimers();
    await flush();
    choice = "pass";
    h.controller.submit(SUBMISSION);
    expect(h.builds.map((build) => build.outcome)).toEqual(["fail", "pass"]);
    const [first, second] = h.builds.map((build) => build.runId);
    expect(first).toMatch(SERVER_RUN_ID);
    expect(second).toMatch(SERVER_RUN_ID);
    expect(second).not.toBe(first);
  });

  it("stops notifying after unsubscribe and rejects an invalid delay", () => {
    const h = harness();
    const listener = vi.fn();
    const unsubscribe = h.controller.subscribe(listener);
    unsubscribe();
    h.controller.submit(SUBMISSION);
    expect(listener).not.toHaveBeenCalled();
    expect(() => new FixtureRunController({ outcome: () => "pass", delayMs: -1 })).toThrow(RangeError);
  });

  it("answers first-sprout's pass with the real reference envelope through the defaults", async () => {
    const controller = new FixtureRunController({ outcome: () => "pass", delayMs: 0 });
    const end = await accepted(controller.submit(SUBMISSION)).ended;
    if (end.kind !== "done") throw new Error("aborted");
    const { response } = end.state;
    expect(end.state.saveCommitted).toBe(true);
    expect(isPassing(response)).toBe(true);
    expect(response.runId).toMatch(SERVER_RUN_ID);
    expect(JSON.stringify(response)).toBe(JSON.stringify({ ...firstSproutReference, runId: response.runId }));
  });

  it("lands a reply that fails parseEnvelope as infra_error and keeps the FixtureReplyError", async () => {
    // The real builder's reply plus a key outside the contract, checked the way the builder checks every reply.
    const buildReply: FixtureReplyBuilder = async (outcome, submission, runId) =>
      checked({ ...(await buildFixtureReply(outcome, submission, runId)), extra: true }, submission, runId, "test-source.json");
    const controller = new FixtureRunController({ outcome: () => "pass", delayMs: 0, buildReply });
    const end = await accepted(controller.submit(SUBMISSION)).ended;
    if (end.kind !== "done") throw new Error("aborted");
    expect(end.state.saveCommitted).toBe(false);
    expect(end.state.response).toMatchObject({ status: "infra_error", runId: null, objectiveId: null, run: null });
    expect(controller.lastError).toBeInstanceOf(FixtureReplyError);
  });
});
