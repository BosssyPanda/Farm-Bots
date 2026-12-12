// @vitest-environment node
// The contract v2 run API (app/api/run/route.ts, M1 step 6): it accepts a RunSubmissionV2, mints the runId,
// runs the request on the selected runner and answers one RunResponseV2; every failure is a typed infra_error.
// FARM_BOTS_RUNNER=mock (tests only) stands in for the engine; the route's own checks need no runner.
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MAX_REQUEST_BYTES,
  RUN_ID_PATTERN,
  type RunOptions,
  type RunRequestV2,
  type RunResponseV2,
  type RunSubmissionV2,
  type Runner,
  parseEnvelope,
  toRunRequest,
} from "@/lib/runner/contract";
import { MOCK_ENGINE_HASH, mockOkResponse } from "@/lib/runner/mock";

const SUBMISSION: RunSubmissionV2 = {
  v: 2,
  mode: "run",
  objectiveId: "harvest-til-done",
  wrapper: "strategy-body",
  files: [{ name: "Strategy.java", content: "drone.harvest();\n" }],
  save: null,
};

interface Reply {
  readonly status: number;
  readonly body: RunResponseV2;
}

async function post(body: string, headers: Record<string, string> = {}): Promise<Reply> {
  const { POST } = await import("@/app/api/run/route");
  const response = await POST(new Request("http://localhost/api/run", { method: "POST", headers: { "content-type": "application/json", ...headers }, body }));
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

  it("answers an unexpected runner failure with a typed infra_error (500)", async () => {
    await withRunner(async () => {
      throw new Error("the runner broke");
    });
    expectInfra(await post(JSON.stringify(SUBMISSION)), 500, "infra-runner", /the runner broke/);
  });

  it("the mock's canned answer follows contract v2", () => {
    const request = toRunRequest(SUBMISSION, "run-mock-1");
    expect(parseEnvelope(`${JSON.stringify(mockOkResponse(request))}\n`, request)).toMatchObject({ ok: true });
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
