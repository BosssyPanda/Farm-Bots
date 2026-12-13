// @vitest-environment node
// parseRunReply (M1 step 10): the client's reading of the run API's reply. A reply the route really builds
// parses; mismatched echoes, junk and wrong HTTP statuses are refused.
import { afterEach, describe, expect, it, vi } from "vitest";
import { MOCK_ENGINE_HASH, mockOkResponse } from "@/lib/runner/mock";
import { RUN_ID_PATTERN, RUN_API_HTTP_STATUS, parseRunReply, runApiResponse, toRunRequest, type RunApiStatus, type RunResponseV2 } from "@/lib/runner/contract";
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
    // A step drill's ok reply carries the case 0 replay and a verdict, as a run-mode reply does.
    expect(refused(200, envelope(sub, { overrides: { run: null } }))).toMatch(/run/);
    const drill = submission({ mode: "drill", objectiveId: "B2.3.1/tweak" });
    expect(refused(200, envelope(drill, { overrides: { run: null } }), drill)).toMatch(/run/);
    expect(refused(200, envelope(drill, { overrides: { verdict: null } }), drill)).toMatch(/verdict/);
    expect(parseRunReply(200, JSON.stringify(envelope(drill)), drill).ok).toBe(true);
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

  it("refuses a non-200 reply that is not an infra_error, and an engine envelope that says it is a run API status", () => {
    expect(refused(500, envelope(sub))).toMatch(/HTTP status 500/);
    // An engine envelope is never runner_busy: it lacks the run API's shape.
    expect(refused(429, envelope(sub, { status: "runner_busy" }))).toMatch(/reply's/);
    expect(refused(200, envelope(sub, { status: "runner_busy" }))).toMatch(/HTTP status 200, not 429/);
  });

  describe("objective_locked, runner_busy and quota_exhausted (M1 step 8)", () => {
    const statuses: ReadonlyArray<RunApiStatus> = ["objective_locked", "runner_busy", "quota_exhausted"];
    const body = (status: RunApiStatus, objectiveId = sub.objectiveId) => runApiResponse(status, objectiveId, "A plain message.", 7);

    it("the builder makes the stable shape: runId null, the objectiveId echoed, no run, no verdict, one diagnostic, engineHash empty", () => {
      for (const status of statuses) {
        expect(body(status)).toEqual({
          v: 2,
          runId: null,
          objectiveId: sub.objectiveId,
          status,
          diagnostics: [{ code: status.replace("_", "-"), file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "A plain message." }],
          run: null,
          verdict: null,
          meta: { engineHash: "", elapsedMs: 7, frameBytes: 0 },
        });
      }
    });

    it("accepts each with exactly its HTTP status: 409 for objective_locked, 429 for the other two", () => {
      expect(RUN_API_HTTP_STATUS).toEqual({ objective_locked: 409, runner_busy: 429, quota_exhausted: 429 });
      for (const status of statuses) {
        expect(ok(RUN_API_HTTP_STATUS[status], body(status))).toMatchObject({ status, runId: null, objectiveId: sub.objectiveId });
      }
    });

    it("refuses each with any other HTTP status, so a route bug shows", () => {
      for (const status of statuses) {
        for (const httpStatus of [200, 400, 403, 409, 429, 500, 503].filter((value) => value !== RUN_API_HTTP_STATUS[status])) {
          expect(refused(httpStatus, body(status))).toMatch(new RegExp(`${status} with HTTP status ${httpStatus}, not ${RUN_API_HTTP_STATUS[status]}`));
        }
      }
    });

    it("refuses a reply for another objective, with a runId, with a run or verdict, with the wrong code, or with a hash", () => {
      const locked = body("objective_locked");
      expect(refused(409, body("objective_locked", "other-objective"))).toMatch(/objectiveId/);
      expect(refused(409, { ...locked, objectiveId: null })).toMatch(/objectiveId/);
      expect(refused(409, { ...locked, runId: "run-1" })).toMatch(/runId/);
      expect(refused(409, { ...locked, run: envelope(sub).run })).toMatch(/run or a verdict/);
      expect(refused(409, { ...locked, verdict: envelope(sub).verdict })).toMatch(/run or a verdict/);
      expect(refused(409, { ...locked, diagnostics: [{ ...locked.diagnostics[0], code: "runner-busy" }] })).toMatch(/objective-locked/);
      expect(refused(409, { ...locked, diagnostics: [] })).toMatch(/diagnostics/);
      expect(refused(409, { ...locked, diagnostics: [locked.diagnostics[0], locked.diagnostics[0]] })).toMatch(/diagnostics/);
      expect(refused(409, { ...locked, meta: { ...locked.meta, engineHash: HASH } })).toMatch(/engineHash/);
      expect(refused(409, { ...locked, meta: { ...locked.meta, frameBytes: 5 } })).toMatch(/frameBytes/);
      expect(refused(409, { ...locked, extra: 1 })).toMatch(/reply's/);
    });

    it("the engine never writes them: parseEnvelope still refuses all three", async () => {
      const { parseEnvelope, toRunRequest: toRequest } = await import("@/lib/runner/contract");
      const request = toRequest(sub, RUN_ID);
      for (const status of statuses) {
        const line = `${JSON.stringify({ ...envelope(sub), status })}\n`;
        expect(parseEnvelope(line, request).ok).toBe(false);
      }
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });
});
