// @vitest-environment node
import { describe, expect, it } from "vitest";
import firstSproutReference from "@/fixtures/engine/backend/envelopes/first-sprout.reference.json";
import firstSproutStarter from "@/fixtures/engine/backend/envelopes/first-sprout.starter.json";
import harvestReference from "@/fixtures/engine/backend/envelopes/harvest-til-done.reference.json";
import harvestStarter from "@/fixtures/engine/backend/envelopes/harvest-til-done.starter.json";
import splitReference from "@/fixtures/engine/backend/envelopes/split-the-harvest.reference.json";
import splitStarter from "@/fixtures/engine/backend/envelopes/split-the-harvest.starter.json";
import sweepReference from "@/fixtures/engine/backend/envelopes/sweep-the-field.reference.json";
import sweepStarter from "@/fixtures/engine/backend/envelopes/sweep-the-field.starter.json";
import catalogJson from "@/fixtures/engine/first-pass/catalog.json";
import okMix from "@/fixtures/engine/handoff1/1-ok-mix.json";
import type { CatalogObjective } from "@/fixtures/engine/first-pass/types";
import { catalogData } from "@/lib/ui/catalog";
import { CANNED_ENGINE_HASH, type EngineOutcome } from "@/lib/ui/run/cannedReplies";
import { FixtureReplyError } from "@/lib/ui/run/fixtureReplies";
import {
  FIXTURE_RUN_OUTCOMES,
  createFixtureTransport,
  type FixtureReplyRecord,
  type FixtureRunOutcome,
  type FixtureTransportOptions,
  type TimerHandle,
} from "@/lib/ui/run/fixtureTransport";
import { BUILD_FAILED_LABEL, COMPILE_ERROR_MESSAGE, INFRA_ERROR_MESSAGE } from "@/lib/ui/run/strings";
import { FREE_PLOT_START, parseRunReply, type RunResponseV2, type RunStatus, type RunSubmissionV2, type VisibleCall } from "@/lib/ui/runTypes";

/**
 * lib/ui/run/fixtureTransport.ts, the RunTransport backend's real RunController calls in place of fetch:
 * backend's real envelopes for the 4 objectives that have them, canned replies in the real shape for the
 * other 29, the run API's own 400 and 503 answers, a fetch-like network failure, and the AbortSignal.
 */

const URL = "/api/run";
const RUN_ID = "FIXTUREfixtureFIXTURE_07";
const SERVER_RUN_ID = /^[A-Za-z0-9_-]{24}$/;
const REAL_ENGINE_HASH = "8291dc1719ff0b6d";
const ENGINE_OUTCOMES: ReadonlyArray<EngineOutcome> = ["pass", "fail", "compile-error", "runtime-error", "time-limit", "memory-limit", "gate-error"];
const STATUS: Readonly<Record<EngineOutcome, RunStatus>> = {
  pass: "ok",
  fail: "ok",
  "compile-error": "compile_error",
  "runtime-error": "runtime_error",
  "time-limit": "time_limit",
  "memory-limit": "memory_limit",
  "gate-error": "gate_error",
};
const OBJECTIVES = catalogData().objectives;
const OBJECTIVE_IDS = catalogJson.objectives.map((objective) => objective.id);
const REAL = new Map<string, Readonly<Record<"pass" | "fail", { readonly runId: string }>>>([
  ["first-sprout", { pass: firstSproutReference, fail: firstSproutStarter }],
  ["harvest-til-done", { pass: harvestReference, fail: harvestStarter }],
  ["split-the-harvest", { pass: splitReference, fail: splitStarter }],
  ["sweep-the-field", { pass: sweepReference, fail: sweepStarter }],
]);

function objectiveOf(id: string): CatalogObjective {
  const objective = OBJECTIVES.get(id);
  if (objective === undefined) throw new Error(`${id} is not in the catalog`);
  return objective;
}

/** The player's first run: the catalog starter, sent with the objective's wrapper. */
function submissionFor(objectiveId: string): RunSubmissionV2 {
  const objective = OBJECTIVES.get(objectiveId);
  const files = objective?.starter.map((file) => ({ name: file.name, content: file.content })) ?? [{ name: "Strategy.java", content: "drone.moveEast();" }];
  return { v: 2, mode: "run", objectiveId, wrapper: objective?.wrapper ?? "strategy-body", files, save: null };
}

const init = (body: string, signal = new AbortController().signal) => ({
  method: "POST" as const,
  headers: { "Content-Type": "application/json" },
  body,
  signal,
});

function transportFor(outcome: FixtureRunOutcome, extra: Partial<FixtureTransportOptions> = {}) {
  const records: FixtureReplyRecord[] = [];
  const errors: unknown[] = [];
  const transport = createFixtureTransport({
    outcome: () => outcome,
    delayMs: 0,
    mintRunId: () => RUN_ID,
    onReply: (record) => records.push(record),
    onError: (error) => errors.push(error),
    ...extra,
  });
  return { transport, records, errors };
}

async function send(outcome: FixtureRunOutcome, submission: RunSubmissionV2, extra: Partial<FixtureTransportOptions> = {}) {
  const { transport, records, errors } = transportFor(outcome, extra);
  const response = await transport(URL, init(JSON.stringify(submission)));
  const text = await response.text();
  return { status: response.status, text, body: JSON.parse(text) as RunResponseV2, records, errors };
}

/** What the real RunController does with the answer. */
function controllerRead(status: number, text: string, submission: RunSubmissionV2): RunResponseV2 {
  const parsed = parseRunReply(status, text, submission);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.value;
}

function manualTimers() {
  const pending = new Map<number, () => void>();
  let next = 1;
  return {
    setTimer: (callback: () => void): TimerHandle => {
      pending.set(next, callback);
      next += 1;
      return (next - 1) as unknown as TimerHandle;
    },
    clearTimer: (handle: TimerHandle): void => {
      pending.delete(handle as unknown as number);
    },
    fire: (): void => {
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((callback) => callback());
    },
    size: (): number => pending.size,
  };
}

const flush = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

describe("the outcomes", () => {
  it("offer what the real controller can produce today, and nothing from backend's step 8", () => {
    expect(FIXTURE_RUN_OUTCOMES).toEqual([...ENGINE_OUTCOMES, "network-error", "server-error"]);
  });
});

describe("the 4 objectives with real envelopes", () => {
  it.each([...REAL.entries()].flatMap(([id, real]) => (["pass", "fail"] as const).map((outcome) => [id, outcome, real[outcome]] as const)))(
    "%s %s: backend's envelope with a fresh server-format runId, every other byte the same",
    async (objectiveId, outcome, envelope) => {
      const { status, text, body, records } = await send(outcome, submissionFor(objectiveId), { mintRunId: undefined });
      expect(status).toBe(200);
      expect(body.runId).toMatch(SERVER_RUN_ID);
      expect(body.runId).not.toBe(envelope.runId);
      expect(JSON.stringify({ ...body, runId: envelope.runId })).toBe(JSON.stringify(envelope));
      expect(text).toBe(JSON.stringify(body));
      expect(body.meta.engineHash).toBe(REAL_ENGINE_HASH);
      expect(records).toEqual([{ objectiveId, outcome, source: "real", label: expect.stringContaining(`real "`) }]);
    },
  );
});

describe("every objective and engine outcome", () => {
  it("covers the 33 catalog objectives", () => {
    expect(OBJECTIVE_IDS).toHaveLength(33);
  });

  it.each(OBJECTIVE_IDS.flatMap((id) => ENGINE_OUTCOMES.map((outcome) => [id, outcome] as const)))(
    "%s %s: a reply the controller's parseRunReply accepts, in the real shape",
    async (objectiveId, outcome) => {
      const submission = submissionFor(objectiveId);
      const { status, text, body } = await send(outcome, submission);
      const reply = controllerRead(status, text, submission);
      const expected = objectiveId === "sweep-the-field" && outcome === "fail" ? "gate_error" : STATUS[outcome];
      expect([status, reply.status, reply.objectiveId]).toEqual([200, expected, objectiveId]);
      expect(body).toEqual(reply);
      if (reply.run === null) return;
      const keys = Object.keys(reply.run);
      expect([keys[0], keys[keys.length - 1]]).toEqual(["start", "call"]);
      const canned = !(REAL.has(objectiveId) && (outcome === "pass" || outcome === "fail"));
      if (canned) expect(reply.meta.engineHash).toBe(CANNED_ENGINE_HASH);
      if (objectiveOf(objectiveId).wrapper === "strategy-body") expect(reply.run.call).toBeNull();
      else expect(reply.run.call).not.toBeNull();
    },
  );
});

describe("the canned call of a whole-file objective", () => {
  it.each([
    ["valve-check", "pass", { method: "remainder", args: ["1"], returned: "1", expected: null }],
    ["boolean-helper", "fail", { method: "isRipe", args: ["1"], returned: "true", expected: null }],
    ["find-the-crop", "pass", { method: "foundIndex", args: ['{"wheat", "corn"}', '"wheat"'], returned: "1", expected: null }],
    ["fast-market", "pass", { method: "foundIndex", args: ["ledger", "1"], returned: "1", expected: null }],
    ["pass-the-tokens", "pass", { method: "passTokens", args: ["{1, 2, 3}"], returned: null, expected: null }],
    ["tidy-the-stalls", "runtime-error", { method: "tidy", args: ["shelf"], returned: null, expected: null }],
    ["grid-totals", "time-limit", { method: "gridSum", args: ["{{1, 2}, {3}}"], returned: null, expected: null }],
  ] as const)("%s %s: the starter's first public method, placeholder values", async (objectiveId, outcome, call: VisibleCall) => {
    const { body } = await send(outcome, submissionFor(objectiveId));
    expect(body.run?.call).toEqual(call);
  });

  it.each(OBJECTIVE_IDS.filter((id) => objectiveOf(id).wrapper === "none" && !REAL.has(id)))(
    "%s: names a method its starter declares, and returns nothing when the run crashed",
    async (objectiveId) => {
      const starter = objectiveOf(objectiveId).starter.map((file) => file.content).join("\n");
      const passed = (await send("pass", submissionFor(objectiveId))).body.run?.call;
      const crashed = (await send("runtime-error", submissionFor(objectiveId))).body.run?.call;
      expect(starter).toMatch(new RegExp(`public [^(]*\\b${passed?.method ?? "-"}\\s*\\(`));
      expect(crashed).toEqual({ ...passed, returned: null });
    },
  );

  it("is null when the whole-file objective's run is sent as a strategy body", async () => {
    const { body } = await send("pass", { ...submissionFor("valve-check"), wrapper: "strategy-body", files: [{ name: "Strategy.java", content: "" }] });
    expect(body.run?.call).toBeNull();
  });

  it("is documented in the reply's label", async () => {
    const whole = await send("pass", submissionFor("valve-check"));
    expect(whole.records[0]).toEqual({ objectiveId: "valve-check", outcome: "pass", source: "canned", label: expect.stringMatching(/remainder.*placeholders/) });
    const strategy = await send("runtime-error", submissionFor("first-sprout"));
    expect(strategy.records[0].label).toMatch(/^FIXTURE: a canned "Runtime error" reply for first-sprout\.$/);
  });
});

describe("the replies built here", () => {
  it("canned replies carry handoff 1's engine hash, the engine their runs come from", () => {
    expect(CANNED_ENGINE_HASH).toBe(okMix.meta.engineHash);
  });

  it("compile-error: javac's cannot-find-symbol on line 1 of the first file, the whole line marked, labelled FIXTURE", async () => {
    const submission = submissionFor("valve-check");
    const firstLine = submission.files[0].content.split("\n")[0];
    const { body } = await send("compile-error", submission);
    expect(body.diagnostics).toEqual([
      { code: "compiler.err.cant.resolve.location", file: "Strategy.java", line: 1, col: 1, endLine: 1, endCol: firstLine.length + 1, message: COMPILE_ERROR_MESSAGE },
    ]);
    expect([body.run, body.verdict, body.meta]).toEqual([null, null, { engineHash: CANNED_ENGINE_HASH, elapsedMs: 0, frameBytes: 0 }]);
  });

  it("memory-limit: the runner contract's own exit-3 response, ids echoed", async () => {
    const { body } = await send("memory-limit", submissionFor("first-sprout"));
    expect(body).toEqual({
      v: 2,
      runId: RUN_ID,
      objectiveId: "first-sprout",
      status: "memory_limit",
      diagnostics: [{ code: "memory-limit", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "Your program used more memory than a run may (384 MB)." }],
      run: null,
      verdict: null,
      meta: { engineHash: CANNED_ENGINE_HASH, elapsedMs: 0, frameBytes: 0 },
    });
  });

  it("the free plot (an objective outside the catalog): the empty 12 x 8 field, no verdict, no call", async () => {
    const submission = submissionFor("free-plot");
    const { status, text } = await send("pass", submission);
    const reply = controllerRead(status, text, submission);
    expect([reply.status, reply.verdict, reply.run?.call, reply.run?.start]).toEqual(["ok", null, null, FREE_PLOT_START]);
  });
});

describe("the run API's own answers", () => {
  it("network-error rejects as fetch does when no server answers, and is labelled", async () => {
    const { transport, records } = transportFor("network-error");
    await expect(transport(URL, init(JSON.stringify(submissionFor("first-sprout"))))).rejects.toThrow(TypeError);
    expect(records).toEqual([{ objectiveId: "first-sprout", outcome: "network-error", source: "canned", label: expect.stringContaining("FIXTURE") }]);
  });

  it("server-error answers 503 with an infra_error body the controller accepts", async () => {
    const submission = submissionFor("first-sprout");
    const { status, text, body } = await send("server-error", submission);
    expect(status).toBe(503);
    expect(body).toEqual({
      v: 2,
      runId: null,
      objectiveId: null,
      status: "infra_error",
      diagnostics: [{ code: "infra-runner", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: INFRA_ERROR_MESSAGE }],
      run: null,
      verdict: null,
      meta: { engineHash: "", elapsedMs: 0, frameBytes: 0 },
    });
    expect(controllerRead(status, text, submission)).toEqual(body);
  });

  it.each([
    ["a client runId", JSON.stringify({ ...submissionFor("first-sprout"), runId: RUN_ID }), /runId/],
    ["text that is not JSON", "drone.moveEast();", /not JSON/],
  ])("a body with %s is refused 400 infra-request, as the run API refuses it", async (_case, body, message) => {
    const { transport, records } = transportFor("pass");
    const response = await transport(URL, init(body));
    const reply = JSON.parse(await response.text()) as RunResponseV2;
    expect([response.status, reply.status, reply.diagnostics[0].code]).toEqual([400, "infra_error", "infra-request"]);
    expect(reply.diagnostics[0].message).toMatch(message);
    expect(records[0].source).toBe("canned");
  });

  it("a canned reply that cannot be built answers 500 infra_error and reports a FixtureReplyError", async () => {
    const broken = { ...objectiveOf("valve-check"), starter: [{ name: "Strategy.java", content: "public class Strategy {}", readOnly: false }] };
    const { status, body, errors, records } = await send("pass", submissionFor("valve-check"), { objectives: new Map([["valve-check", broken]]) });
    expect([status, body.status, body.diagnostics[0].code]).toEqual([500, "infra_error", "infra-runner"]);
    expect(body.diagnostics[0].message).toMatch(/^The FIXTURE reply could not be built: .*no public method/);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toBeInstanceOf(FixtureReplyError);
    expect(records[0].label).toBe(BUILD_FAILED_LABEL);
  });
});

describe("timing and the AbortSignal", () => {
  it("answers only after its delay, with the outcome picked when the request went out", async () => {
    const timers = manualTimers();
    let outcome: FixtureRunOutcome = "pass";
    const transport = createFixtureTransport({ outcome: () => outcome, delayMs: 2_400, setTimer: timers.setTimer, clearTimer: timers.clearTimer });
    let settled = false;
    const pending = transport(URL, init(JSON.stringify(submissionFor("first-sprout")))).then((response) => {
      settled = true;
      return response;
    });
    outcome = "fail";
    await flush();
    expect([settled, timers.size()]).toEqual([false, 1]);
    timers.fire();
    const reply = JSON.parse(await (await pending).text()) as RunResponseV2;
    expect(reply.verdict?.passed).toBe(true);
  });

  it("rejects with an AbortError when the signal fires during the wait, drops its timer and reports no reply", async () => {
    const timers = manualTimers();
    const { transport, records } = transportFor("pass", { setTimer: timers.setTimer, clearTimer: timers.clearTimer });
    const abort = new AbortController();
    const pending = transport(URL, init(JSON.stringify(submissionFor("first-sprout")), abort.signal));
    abort.abort();
    await expect(pending).rejects.toMatchObject({ name: "AbortError" });
    expect([timers.size(), records.length]).toEqual([0, 0]);
  });

  it("rejects at once for a signal that already fired", async () => {
    const timers = manualTimers();
    const { transport } = transportFor("pass", { setTimer: timers.setTimer, clearTimer: timers.clearTimer });
    await expect(transport(URL, init("{}", AbortSignal.abort()))).rejects.toMatchObject({ name: "AbortError" });
    expect(timers.size()).toBe(0);
  });
});
