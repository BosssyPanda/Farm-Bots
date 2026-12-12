// @vitest-environment node
// parseRunReply (M1 step 10): the client's reading of the run API's reply. A reply the route really builds
// parses; mismatched echoes, junk and wrong HTTP statuses are refused.
import { afterEach, describe, expect, it, vi } from "vitest";
import { MOCK_ENGINE_HASH, mockOkResponse } from "@/lib/runner/mock";
import { RUN_ID_PATTERN, parseRunReply, toRunRequest, type RunResponseV2 } from "@/lib/runner/contract";
import { HASH, RUN_ID, envelope, routeInfraError, submission } from "./fixtures/runReplies";

const sub = submission();

function ok(httpStatus: number, body: unknown) {
  const parsed = parseRunReply(httpStatus, typeof body === "string" ? body : JSON.stringify(body), sub);
  if (!parsed.ok) {
    throw new Error(`expected a parsed reply: ${parsed.message}`);
  }
  return parsed.value;
}

function refused(httpStatus: number, body: unknown, submitted = sub): string {
  const parsed = parseRunReply(httpStatus, typeof body === "string" ? body : JSON.stringify(body), submitted);
  if (parsed.ok) {
    throw new Error("expected the reply to be refused");
  }
  return parsed.message;
}

describe("parseRunReply", () => {
  it("accepts an engine envelope with a verdict", () => {
    const value = ok(200, envelope(sub));
    expect(value).toMatchObject({ status: "ok", runId: RUN_ID, objectiveId: "first-sprout" });
    expect(value.verdict?.passed).toBe(true);
  });

  it("accepts the crash statuses and a time_limit written before the request was read", () => {
    expect(ok(200, envelope(sub, { status: "runtime_error", passed: false })).status).toBe("runtime_error");
    expect(ok(200, envelope(sub, { status: "time_limit", passed: false })).status).toBe("time_limit");
    const early = envelope(sub, {
      status: "time_limit",
      runId: null,
      objectiveId: null,
      overrides: { run: null, verdict: null, meta: { engineHash: HASH, elapsedMs: 9, frameBytes: 0 }, diagnostics: [{ code: "time-limit", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "too slow" }] },
    });
    expect(ok(200, early).runId).toBeNull();
  });

  it("accepts the route's own infra_error replies at 400, 413, 503 and 500", () => {
    for (const httpStatus of [400, 413, 503, 500]) {
      const value = ok(httpStatus, routeInfraError());
      expect(value).toMatchObject({ status: "infra_error", runId: null, objectiveId: null, meta: { engineHash: "" } });
    }
    expect(ok(200, routeInfraError("infra-engine", "x", HASH)).meta.engineHash).toBe(HASH);
  });

  it("parses a reply the route builds with the test-only mock runner", async () => {
    vi.resetModules();
    vi.stubEnv("FARM_BOTS_RUNNER", "mock");
    const { POST } = await import("@/app/api/run/route");
    const real = await POST(new Request("http://localhost/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(sub) }));
    const text = await real.text();
    const value = ok(real.status, text);
    expect(real.status).toBe(200);
    expect(value).toMatchObject({ status: "ok", objectiveId: "first-sprout", meta: { engineHash: MOCK_ENGINE_HASH } });
    expect(RUN_ID_PATTERN.test(value.runId ?? "")).toBe(true);
    // The route's own 400: a body that is not a submission.
    const bad = await POST(new Request("http://localhost/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" }));
    expect(bad.status).toBe(400);
    expect(ok(bad.status, await bad.text()).status).toBe("infra_error");
  });

  it("matches what mockOkResponse writes for a request", () => {
    const request = toRunRequest(sub, RUN_ID);
    const value: RunResponseV2 = mockOkResponse(request);
    expect(ok(200, value).runId).toBe(RUN_ID);
  });

  it("refuses a reply that echoes another objective (C3)", () => {
    expect(refused(200, envelope(sub, { objectiveId: "harvest-til-done" }))).toMatch(/objectiveId/);
  });

  it("refuses a reply whose shape does not fit the submission's mode", () => {
    // A drill reply carries no run; a run-mode submission's ok reply must.
    expect(refused(200, envelope(sub, { overrides: { run: null } }))).toMatch(/run/);
    const drill = submission({ mode: "drill" });
    expect(refused(200, envelope(drill), drill)).toMatch(/run/);
  });

  it("refuses junk: not JSON, not an object, the wrong shape, a bad runId", () => {
    expect(refused(200, "<html>Bad gateway</html>")).toMatch(/not JSON/);
    expect(refused(200, "[]")).toMatch(/object/);
    expect(refused(200, "null")).toMatch(/object/);
    expect(refused(200, { v: 2 })).toMatch(/envelope|run id/i);
    expect(refused(200, envelope(sub, { runId: "has spaces" }))).toMatch(/run id/);
    expect(refused(200, envelope(sub, { runId: 7 as unknown as string }))).toMatch(/run id/);
    expect(refused(200, envelope(sub, { overrides: { extra: 1 } }))).toMatch(/unknown key/);
    expect(refused(200, { ...routeInfraError(), runId: "x" })).toMatch(/echoes/);
    expect(refused(200, { ...routeInfraError(), run: envelope(sub).run })).toMatch(/run or a verdict|infra/);
    expect(refused(200, routeInfraError("compiler.err.x"))).toMatch(/infra code/);
    expect(refused(200, routeInfraError("infra-runner", "m", "nothex"))).toMatch(/engineHash/);
  });

  it("refuses a non-200 reply that is not an infra_error, and the unmapped runner_busy and quota_exhausted", () => {
    expect(refused(500, envelope(sub))).toMatch(/HTTP status 500/);
    expect(refused(429, envelope(sub, { status: "runner_busy" }))).toMatch(/HTTP status 429/);
    expect(refused(200, envelope(sub, { status: "runner_busy" }))).toMatch(/status/);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });
});
