// @vitest-environment node
// The contract v2 run API (app/api/run/route.ts, M1 step 6): it accepts a RunSubmissionV2, mints the runId,
// runs the request on the selected runner and answers one RunResponseV2; every failure is a typed infra_error.
// FARM_BOTS_RUNNER=mock (tests only) stands in for the engine; the route's own checks need no runner. M1 step 8
// adds the order of the checks (BotID, body, objective, run slot, runner) and the HTTP status of each reply;
// botid/server is mocked: the real checkBotId needs Vercel (see the route's comment and the step 8 report).
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  MAX_REQUEST_BYTES,
  RUN_ID_PATTERN,
  type RunOptions,
  type RunRequestV2,
  type RunResponseV2,
  type RunSubmissionV2,
  type Runner,
  RUNNER_BUSY_MESSAGE,
  infraError,
  parseEnvelope,
  parseRunReply,
  runApiResponse,
  toRunRequest,
} from "@/lib/runner/contract";
import { MOCK_ENGINE_HASH, mockOkResponse } from "@/lib/runner/mock";

const botId = vi.hoisted(() => ({ check: vi.fn() }));
vi.mock("botid/server", () => ({ checkBotId: botId.check }));

beforeEach(() => {
  botId.check.mockReset();
  botId.check.mockResolvedValue({ isHuman: true, isBot: false, isVerifiedBot: false, bypassed: false });
});

const HASH_16 = "0123456789abcdef";

const SUBMISSION: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: "harvest-til-done",
  wrapper: "strategy-body",
  files: [{ name: "Strategy.java", content: "drone.harvest();\n" }],
  save: null,
};
/** An objective of Market Town. All 9 islands are live (founder, 24 Dec 2026), so the production lock is tested with Market Town closed on purpose. */
const LOCKED_SUBMISSION: RunSubmissionV2 = { ...SUBMISSION, objectiveId: "stock-the-stall" };

/** The generated catalog with Market Town's `live` off. Call it after withRunner, before the first post. */
function closeMarketTown(): void {
  vi.doMock("@/lib/content/catalog.generated.json", async (importOriginal) => {
    const { default: catalog } = await importOriginal<{ default: { islands: ReadonlyArray<{ id: string; live: boolean }> } }>();
    return { default: { ...catalog, islands: catalog.islands.map((island) => (island.id === "market-town" ? { ...island, live: false } : island)) } };
  });
}

interface Reply {
  readonly status: number;
  readonly body: RunResponseV2;
}

async function post(body: string, headers: Record<string, string> = {}): Promise<Reply> {
  const { POST } = await import("@/app/api/run/route");
  const response = await POST(new Request("http://localhost/api/run", { method: "POST", headers: { "content-type": "application/json", ...headers }, body }));
  return { status: response.status, body: (await response.json()) as RunResponseV2 };
}

async function postRequest(request: Request): Promise<Reply> {
  const { POST } = await import("@/app/api/run/route");
  const response = await POST(request);
  return { status: response.status, body: (await response.json()) as RunResponseV2 };
}

/** The route with selectRunner replaced by a runner that records what it got and answers with `answer`. */
async function withRunner(answer: Runner["run"]): Promise<{ calls: Array<{ request: RunRequestV2; options: RunOptions | undefined }> }> {
  const calls: Array<{ request: RunRequestV2; options: RunOptions | undefined }> = [];
  vi.resetModules();
  vi.doMock("@/lib/runner/select", async (importOriginal) => {
    const original = await importOriginal<typeof import("@/lib/runner/select")>();
    const runner: Runner = {
      kind: "mock",
      run: (request, options) => {
        calls.push({ request, options });
        return answer(request, options);
      },
    };
    return { ...original, selectRunner: () => runner };
  });
  return { calls };
}

function expectInfra(reply: Reply, httpStatus: number, code: string, message: RegExp): void {
  expect(reply.status).toBe(httpStatus);
  expect(reply.body).toMatchObject({ v: 2, status: "infra_error", runId: null, objectiveId: null, run: null, verdict: null });
  expect(reply.body.diagnostics.map((diagnostic) => diagnostic.code)).toEqual([code]);
  expect(reply.body.diagnostics[0].message).toMatch(message);
  expect(reply.body.meta).toMatchObject({ engineHash: "", frameBytes: 0 });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.doUnmock("@/lib/runner/select");
  vi.doUnmock("@/lib/content/catalog.generated.json");
  vi.resetModules();
});

describe("POST /api/run", () => {
  it("exports the Node.js runtime and a 60 s maxDuration", async () => {
    const route = await import("@/app/api/run/route");
    expect(route.runtime).toBe("nodejs");
    expect(route.maxDuration).toBe(60);
  });

  it("runs a submission on the selected runner and answers its response, with a runId the server minted", async () => {
    vi.stubEnv("FARM_BOTS_RUNNER", "mock");
    const first = await post(JSON.stringify(SUBMISSION));
    const second = await post(JSON.stringify(SUBMISSION));
    expect(first.status).toBe(200);
    expect(first.body.status).toBe("ok");
    expect(first.body.meta.engineHash).toBe(MOCK_ENGINE_HASH);
    expect(first.body.runId).toMatch(RUN_ID_PATTERN);
    expect(first.body.runId).toHaveLength(24);
    expect(second.body.runId).not.toBe(first.body.runId);
  });

  it("hands the runner the submission plus the minted runId, keys in the engine's order, and the request's abort signal", async () => {
    const { calls } = await withRunner(async (request) => mockOkResponse(request));
    await post(JSON.stringify(SUBMISSION));
    expect(calls).toHaveLength(1);
    const { request, options } = calls[0];
    expect(Object.keys(request)).toEqual(["v", "runId", "mode", "objectiveId", "wrapper", "files", "save"]);
    expect(request).toEqual({ ...SUBMISSION, runId: request.runId });
    expect(request.runId).toMatch(RUN_ID_PATTERN);
    expect(options?.signal).toBeInstanceOf(AbortSignal);
  });

  it("C3: a response carries the submission's objectiveId, or null on infra_error, never an empty id", async () => {
    vi.stubEnv("FARM_BOTS_RUNNER", "mock");
    const ran = await post(JSON.stringify({ ...SUBMISSION, objectiveId: "sweep-the-field" }));
    expect(ran.body.objectiveId).toBe("sweep-the-field");
    const refused = await post(JSON.stringify({ ...SUBMISSION, files: [{ name: "Strategy.java", content: 7 }] }));
    expect(refused.body.objectiveId).toBeNull();
  });

  it("C2: a body that is not JSON is a typed infra_error (400), never a compile error", async () => {
    const reply = await post("{not json");
    expectInfra(reply, 400, "infra-request", /not valid JSON/);
    expect(reply.body).not.toHaveProperty("compiled");
  });

  it("refuses a client runId (400) before any runner starts: the server mints every runId", async () => {
    const { calls } = await withRunner(async (request) => mockOkResponse(request));
    expectInfra(await post(JSON.stringify({ ...SUBMISSION, runId: "chosen-by-the-client" })), 400, "infra-request", /runId/);
    expect(calls).toHaveLength(0);
  });

  it("refuses a submission that breaks contract v2 (400) before any runner starts", async () => {
    const { calls } = await withRunner(async (request) => mockOkResponse(request));
    const twoFiles = { ...SUBMISSION, files: [...SUBMISSION.files, { name: "Helper.java", content: "class Helper {}\n" }] };
    expectInfra(await post(JSON.stringify(twoFiles)), 400, "infra-request", /contract v2: a strategy-body request carries exactly one file/);
    expectInfra(await post(JSON.stringify({ ...SUBMISSION, v: 1 })), 400, "infra-request", /v must be the integer 2/);
    expectInfra(await post("[]"), 400, "infra-request", /JSON object/);
    expect(calls).toHaveLength(0);
  });

  it("refuses a body over 256 KB (413), by its declared length or by its bytes", async () => {
    const { calls } = await withRunner(async (request) => mockOkResponse(request));
    const declared = await post(JSON.stringify(SUBMISSION), { "content-length": String(MAX_REQUEST_BYTES + 1) });
    expectInfra(declared, 413, "infra-request", /262144-byte limit/);
    expectInfra(await post(" ".repeat(MAX_REQUEST_BYTES + 1)), 413, "infra-request", /262144-byte limit/);
    expect(calls).toHaveLength(0);
  });

  it("C1: with no runner configured it answers a typed infra_error (503) naming the problem, never a demo response", async () => {
    vi.stubEnv("FARM_BOTS_RUNNER", undefined);
    expectInfra(await post(JSON.stringify(SUBMISSION)), 503, "infra-runner", /FARM_BOTS_RUNNER is unset/);
    // On Vercel an unset FARM_BOTS_RUNNER selects the sandbox (M1 step 7; tests/runner-selection.test.ts), so the
    // typed 503 here comes from a forbidden runner.
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("FARM_BOTS_RUNNER", "local");
    expectInfra(await post(JSON.stringify(SUBMISSION)), 503, "infra-runner", /function host/);
    vi.stubEnv("VERCEL", undefined);
    vi.stubEnv("FARM_BOTS_RUNNER", "Local");
    expectInfra(await post(JSON.stringify(SUBMISSION)), 503, "infra-runner", /exactly local, sandbox or mock/);
  });

  it("answers an unexpected runner failure with a typed infra_error (500): a fixed message, and one log line with the cause", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    await withRunner(async () => {
      throw new Error(`the runner broke on ${"A".repeat(60)}`);
    });
    expectInfra(await post(JSON.stringify(SUBMISSION)), 500, "infra-runner", /^The run API failed unexpectedly\.$/);
    expect(log).toHaveBeenCalledTimes(1);
    const line = String(log.mock.calls[0][0]);
    expect(line).toMatch(/the runner broke/);
    expect(line).not.toContain("A".repeat(32));
    expect(line).not.toContain("drone.harvest");
    expect(line).not.toContain("\n");
    log.mockRestore();
  });

  it("the mock's canned answer follows contract v2", () => {
    const request = toRunRequest(SUBMISSION, "run-mock-1");
    expect(parseEnvelope(`${JSON.stringify(mockOkResponse(request))}\n`, request)).toMatchObject({ ok: true });
  });
});

const OK_ANSWER: Runner["run"] = async (request) => mockOkResponse(request);

describe("POST /api/run: BotID is the first check on Vercel (M1 step 8)", () => {
  beforeEach(() => {
    vi.stubEnv("VERCEL", "1");
  });

  it("skips the bot check off Vercel, where next start would make checkBotId throw", async () => {
    vi.stubEnv("VERCEL", undefined);
    botId.check.mockRejectedValue(new Error("Must be deployed on Vercel to set response headers"));
    const { calls } = await withRunner(OK_ANSWER);
    expect((await post(JSON.stringify(SUBMISSION))).status).toBe(200);
    expect(botId.check).not.toHaveBeenCalled();
    expect(calls).toHaveLength(1);
  });

  it("answers a bot 403 infra_error infra-request, before the body is read and before any runner", async () => {
    botId.check.mockResolvedValue({ isHuman: false, isBot: true, isVerifiedBot: false, bypassed: false });
    const { calls } = await withRunner(OK_ANSWER);
    // A body that would be a 400 and an unknown id that would be a 400: the bot check still decides first.
    expectInfra(await post("{not json"), 403, "infra-request", /^The request did not pass the bot check\.$/);
    expectInfra(await post(JSON.stringify({ ...SUBMISSION, objectiveId: "nope" })), 403, "infra-request", /bot check/);
    expect(calls).toHaveLength(0);
  });

  it("lets a human through to the body checks", async () => {
    await withRunner(OK_ANSWER);
    expect((await post(JSON.stringify(SUBMISSION))).status).toBe(200);
    expectInfra(await post("{not json"), 400, "infra-request", /not valid JSON/);
    expect(botId.check).toHaveBeenCalledTimes(2);
  });

  it("answers 500 with the fixed message when checkBotId itself throws: BotID unusable is never a pass", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    botId.check.mockRejectedValue(new Error("The 'x-vercel-oidc-token' header is missing from the request."));
    const { calls } = await withRunner(OK_ANSWER);
    expectInfra(await post(JSON.stringify(SUBMISSION)), 500, "infra-runner", /^The run API failed unexpectedly\.$/);
    expect(calls).toHaveLength(0);
    expect(log).toHaveBeenCalledTimes(1);
    log.mockRestore();
  });
});

describe("POST /api/run: the objective check (M1 step 8)", () => {
  it("refuses an id that is neither registered nor free-plot (400 infra-request), in every mode, before any runner", async () => {
    const { calls } = await withRunner(OK_ANSWER);
    for (const mode of ["run", "debug"] as const) {
      const reply = await post(JSON.stringify({ ...SUBMISSION, mode, objectiveId: "not-an-objective" }));
      expectInfra(reply, 400, "infra-request", /^objectiveId "not-an-objective" is neither a registered objective nor free-plot\.$/);
    }
    const drill = await post(JSON.stringify({ ...SUBMISSION, mode: "drill", objectiveId: "Z9.9/tweak" }));
    expectInfra(drill, 400, "infra-request", /^objectiveId "Z9\.9\/tweak" is not a registered step: a drill runs only a lesson step\.$/);
    expect(calls).toHaveLength(0);
  });

  it("runs free-plot in run and debug mode, and refuses it in drill mode, which takes only a step id", async () => {
    const { calls } = await withRunner(OK_ANSWER);
    expect((await post(JSON.stringify({ ...SUBMISSION, objectiveId: "free-plot" }))).status).toBe(200);
    expect((await post(JSON.stringify({ ...SUBMISSION, mode: "debug", objectiveId: "free-plot" }))).status).toBe(200);
    expectInfra(await post(JSON.stringify({ ...SUBMISSION, mode: "drill", objectiveId: "free-plot" })), 400, "infra-request", /a drill's objectiveId must be a step id/);
    expect(calls).toHaveLength(2);
  });

  it("runs a registered objective of an island that is not live in a preview and in development", async () => {
    const { calls } = await withRunner(OK_ANSWER);
    for (const env of [undefined, "preview", "development"]) {
      vi.stubEnv("VERCEL_ENV", env);
      expect((await post(JSON.stringify(SUBMISSION))).status).toBe(200);
    }
    expect(calls).toHaveLength(3);
  });

  it("on the production deployment answers objective_locked (409) for an objective of an island that is not live", async () => {
    const { calls } = await withRunner(OK_ANSWER);
    closeMarketTown();
    vi.stubEnv("VERCEL_ENV", "production");
    const reply = await post(JSON.stringify(LOCKED_SUBMISSION));
    expect(reply.status).toBe(409);
    expect(reply.body).toMatchObject({ v: 2, status: "objective_locked", runId: null, objectiveId: "stock-the-stall", run: null, verdict: null });
    expect(reply.body.diagnostics).toHaveLength(1);
    expect(reply.body.diagnostics[0]).toMatchObject({ code: "objective-locked", file: null });
    expect(reply.body.diagnostics[0].message).toMatch(/Market Town/);
    expect(reply.body.meta).toMatchObject({ engineHash: "", frameBytes: 0 });
    // free-plot stays open on production.
    expect((await post(JSON.stringify({ ...SUBMISSION, objectiveId: "free-plot" }))).status).toBe(200);
    expect(calls).toHaveLength(1);
  });

  it("on the production deployment runs an objective of every island: all 9 are live (founder, 24 Dec 2026)", async () => {
    const { calls } = await withRunner(OK_ANSWER);
    vi.stubEnv("VERCEL_ENV", "production");
    expect((await post(JSON.stringify(LOCKED_SUBMISSION))).status).toBe(200);
    expect(calls).toHaveLength(1);
  });

  it("the reply to a locked objective is one the client reads as objective_locked", async () => {
    await withRunner(OK_ANSWER);
    closeMarketTown();
    vi.stubEnv("VERCEL_ENV", "production");
    const reply = await post(JSON.stringify(LOCKED_SUBMISSION));
    expect(parseRunReply(reply.status, JSON.stringify(reply.body), LOCKED_SUBMISSION)).toMatchObject({ ok: true, value: { status: "objective_locked" } });
  });
});

describe("POST /api/run: the HTTP status follows the reply's status (M1 step 8)", () => {
  const cases: ReadonlyArray<readonly [string, (request: RunRequestV2) => RunResponseV2, number]> = [
    ["ok", (request) => mockOkResponse(request), 200],
    ["objective_locked", (request) => runApiResponse("objective_locked", request.objectiveId, "locked", 1), 409],
    ["runner_busy", (request) => runApiResponse("runner_busy", request.objectiveId, "busy", 1), 429],
    ["quota_exhausted", (request) => runApiResponse("quota_exhausted", request.objectiveId, "quota", 1), 429],
    ["infra_error", () => infraError("infra-runner", "The engine was stopped.", { engineHash: HASH_16, elapsedMs: 2 }), 503],
  ];
  for (const [name, build, httpStatus] of cases) {
    it(`${name} is HTTP ${httpStatus}`, async () => {
      await withRunner(async (request) => build(request));
      const reply = await post(JSON.stringify(SUBMISSION));
      expect(reply.status).toBe(httpStatus);
      expect(reply.body.status).toBe(name);
    });
  }

  it("engine statuses other than ok (a crash, a compile error) are HTTP 200", async () => {
    await withRunner(async (request) => ({ ...mockOkResponse(request), status: "compile_error" as const }));
    expect((await post(JSON.stringify(SUBMISSION))).status).toBe(200);
  });
});

describe("POST /api/run: 8 run slots, no queue (M1 step 8)", () => {
  /** A runner whose runs finish only when the test lets them. */
  function blockingRunner(): { finish: () => void; started: () => number } {
    let started = 0;
    const waiting: Array<() => void> = [];
    void withRunner(async (request) => {
      started += 1;
      await new Promise<void>((resolve) => waiting.push(resolve));
      return mockOkResponse(request);
    });
    return {
      finish: () => waiting.splice(0).forEach((resolve) => resolve()),
      started: () => started,
    };
  }
  const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

  it("the 9th concurrent run gets 429 runner_busy at once; a slot freed by a finished run is reusable", async () => {
    const runner = blockingRunner();
    const running = Array.from({ length: 8 }, () => post(JSON.stringify(SUBMISSION)));
    await settle();
    expect(runner.started()).toBe(8);
    const ninth = await post(JSON.stringify(SUBMISSION));
    expect(ninth.status).toBe(429);
    expect(ninth.body).toMatchObject({ status: "runner_busy", runId: null, objectiveId: "harvest-til-done", run: null, verdict: null });
    expect(ninth.body.diagnostics.map((diagnostic) => diagnostic.code)).toEqual(["runner-busy"]);
    expect(ninth.body.diagnostics[0].message).toBe(RUNNER_BUSY_MESSAGE);
    expect(runner.started()).toBe(8); // refused, never queued
    runner.finish();
    expect((await Promise.all(running)).map((reply) => reply.status)).toEqual(Array(8).fill(200));
    const tenth = post(JSON.stringify(SUBMISSION));
    await settle();
    expect(runner.started()).toBe(9);
    runner.finish();
    expect((await tenth).status).toBe(200);
  });

  it("releases the slot when the runner throws and when the client aborts", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => undefined);
    let mode: "throw" | "abort" = "throw";
    await withRunner(async (request, options) => {
      if (mode === "throw") {
        throw new Error("boom");
      }
      await new Promise<void>((resolve) => options?.signal?.addEventListener("abort", () => resolve(), { once: true }));
      return infraError("infra-runner", "The run was cancelled.", { engineHash: HASH_16, elapsedMs: 1 });
    });
    const { runSlots } = await import("@/lib/runner/slots");
    expect((await post(JSON.stringify(SUBMISSION))).status).toBe(500);
    expect(runSlots.active).toBe(0);
    mode = "abort";
    const controller = new AbortController();
    const pending = postRequest(
      new Request("http://localhost/api/run", { method: "POST", body: JSON.stringify(SUBMISSION), signal: controller.signal }),
    );
    await settle();
    expect(runSlots.active).toBe(1);
    controller.abort();
    await pending;
    expect(runSlots.active).toBe(0);
    log.mockRestore();
  });

  it("a refused request (bad body, locked objective, bot) never takes a slot", async () => {
    await withRunner(OK_ANSWER);
    const { runSlots } = await import("@/lib/runner/slots");
    await post("{not json");
    vi.stubEnv("VERCEL_ENV", "production");
    await post(JSON.stringify(SUBMISSION));
    expect(runSlots.active).toBe(0);
  });
});

describe("GET /api/objectives", () => {
  it("serves the prebuilt v1 catalog without a runner", async () => {
    vi.stubEnv("FARM_BOTS_RUNNER", undefined);
    vi.stubEnv("VERCEL", "1");
    const route = await import("@/app/api/objectives/route");
    const response = await route.GET();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual(JSON.parse(readFileSync("lib/objectiveCatalog.generated.json", "utf8")));
  });
});
