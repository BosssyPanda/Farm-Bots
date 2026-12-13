// @vitest-environment node
// SandboxRunner (lib/runner/sandbox.ts, M1 step 7) against a fake SandboxApi: no network, no SDK. The fake records
// what the runner asks of the sandbox and plays back an exit, so every status mapping, kill and setup error runs here.
// The live smoke (tests/sandbox/smoke.live.test.ts) is the only place the real SDK is used.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { APIError } from "@vercel/sandbox";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  RUNNER_BUSY_MESSAGE,
  MAX_ENVELOPE_BYTES,
  MAX_REQUEST_BYTES,
  PLAYER_CODE_MARKER,
  type RunRequestV2,
  type RunResponseV2,
} from "@/lib/runner/contract";
import { DRILL_KILL_MS, ENGINE_MODULE, PRODUCTION_FLAGS, RUN_KILL_MS } from "@/lib/runner/engine";
import {
  SANDBOX_JAVA,
  SANDBOX_TIMEOUT_MS,
  type SandboxApi,
  type SandboxCommand,
  type SandboxCreateParams,
  type SandboxHandle,
  SandboxRunner,
  type SandboxRunnerOptions,
  isSandboxRateLimit,
  type SandboxStartParams,
  plainReason,
} from "@/lib/runner/sandbox";
import { NO_OPS } from "./fixtures/runOps";

const root = mkdtempSync(join(tmpdir(), "farm-bots-sandbox-runner-test-"));
afterAll(() => rmSync(root, { recursive: true, force: true }));

const HASH = "0123456789abcdef";
const SNAPSHOT_ID = "snap_test_0001";
const JAR_BYTES = Buffer.from([0x50, 0x4b, 0x03, 0x04, 0xde, 0xad, 0xbe, 0xef]);

function setupFolder(name: string, parts: { snapshot?: string | null; jar?: boolean; hash?: string | null } = {}): { snapshotPath: string; jarPath: string; hashPath: string } {
  const folder = join(root, name);
  mkdirSync(folder, { recursive: true });
  const snapshotPath = join(folder, "snapshot.json");
  const jarPath = join(folder, "farmbots.jar");
  const hashPath = join(folder, "engine-hash.json");
  const snapshot = parts.snapshot === undefined ? JSON.stringify({ snapshotId: SNAPSHOT_ID }) : parts.snapshot;
  if (snapshot !== null) {
    writeFileSync(snapshotPath, snapshot);
  }
  if (parts.jar !== false) {
    writeFileSync(jarPath, JAR_BYTES);
  }
  const hash = parts.hash === undefined ? JSON.stringify({ engineHash: HASH }) : parts.hash;
  if (hash !== null) {
    writeFileSync(hashPath, hash);
  }
  return { snapshotPath, jarPath, hashPath };
}

function request(overrides: Partial<RunRequestV2> = {}): RunRequestV2 {
  return {
    v: 2,
    runId: "run-sbx-1",
    mode: "run",
    objectiveId: "first-sprout",
    wrapper: "strategy-body",
    files: [{ name: "Strategy.java", content: "drone.moveEast();\n" }],
    save: null,
    ...overrides,
  };
}

const FREE_START = { width: 12, height: 8, x: 0, y: 0, d: {}, shelf: null, ledger: null };

function envelope(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    v: 2,
    runId: "run-sbx-1",
    objectiveId: "first-sprout",
    status: "ok",
    diagnostics: [],
    run: {
      start: FREE_START,
      frames: [
        { t: 1, a: "move", x: 1, y: 0, d: {}, w: {} },
        { t: 1, a: "end", x: 1, y: 0, d: {}, w: {}, shelf: null },
      ],
      frameCount: 2,
      framesTruncated: false,
      ticks: 1,
      ops: NO_OPS,
      tickLimit: 5000,
      stdout: "",
      stdoutTruncated: false,
      runtimeError: null,
      watchNamesDropped: 0,
      call: null,
    },
    verdict: null,
    meta: { engineHash: HASH, elapsedMs: 412, frameBytes: 120 },
    ...overrides,
  };
}

const okLine = `${JSON.stringify(envelope())}\n`;
const infraLine = `${JSON.stringify(
  envelope({
    runId: null,
    objectiveId: null,
    status: "infra_error",
    run: null,
    diagnostics: [{ code: "infra-engine", file: null, line: 0, col: 0, endLine: 0, endCol: 0, message: "the engine failed" }],
    meta: { engineHash: HASH, elapsedMs: 3, frameBytes: 0 },
  }),
)}\n`;

/** What a fake command does once started: write output, then end (or never end). */
interface Script {
  stdout?: ReadonlyArray<string>;
  stderr?: ReadonlyArray<string>;
  /** A number ends the command with it; null ends it with no exit code; "hang" never ends until killed. */
  exit: number | null | "hang";
  /** Make wait() reject with this. */
  waitError?: Error;
}

interface Fake {
  readonly api: SandboxApi;
  readonly created: SandboxCreateParams[];
  readonly files: Array<{ path: string; content: Uint8Array | string }>;
  readonly started: SandboxStartParams[];
  readonly killed: number[];
  readonly stops: number[];
  /** Overrides: make a step reject. */
  failCreate?: Error;
  failWrite?: Error;
  failStart?: Error;
  failStop?: Error;
  /** Resolves when the command has started (for abort tests). */
  readonly commandStarted: Promise<void>;
}

function fakeApi(script: Script): Fake {
  let signalStarted: () => void = () => undefined;
  const fake: Fake = {
    created: [],
    files: [],
    started: [],
    killed: [],
    stops: [],
    commandStarted: new Promise<void>((resolve) => {
      signalStarted = resolve;
    }),
    api: {
      async create(params) {
        if (fake.failCreate) {
          throw fake.failCreate;
        }
        fake.created.push(params);
        const handle: SandboxHandle = {
          async writeFiles(files) {
            if (fake.failWrite) {
              throw fake.failWrite;
            }
            fake.files.push(...files);
          },
          async start(params) {
            if (fake.failStart) {
              throw fake.failStart;
            }
            fake.started.push(params);
            let endCommand: (code: number | null) => void = () => undefined;
            const ended = new Promise<number | null>((resolve) => {
              endCommand = resolve;
            });
            const command: SandboxCommand = {
              async wait() {
                if (script.waitError) {
                  throw script.waitError;
                }
                return { exitCode: await ended };
              },
              async kill() {
                fake.killed.push(1);
                endCommand(137);
              },
            };
            queueMicrotask(() => {
              script.stdout?.forEach((chunk) => params.onStdout(chunk));
              script.stderr?.forEach((chunk) => params.onStderr(chunk));
              if (script.exit !== "hang") {
                endCommand(script.exit);
              }
              signalStarted();
            });
            return command;
          },
          async stop() {
            fake.stops.push(1);
            if (fake.failStop) {
              throw fake.failStop;
            }
            return { activeCpuMs: 1200, durationMs: 2500 };
          },
        };
        return handle;
      },
    },
  };
  return fake;
}

function runner(fake: Fake, setupName: string, extra: Partial<SandboxRunnerOptions> = {}): SandboxRunner {
  return new SandboxRunner({ api: fake.api, ...setupFolder(setupName), report: () => undefined, ...extra });
}

function diagnostic(response: RunResponseV2): { code: string; message: string } {
  return response.diagnostics[0];
}

beforeEach(() => {
  vi.useRealTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("SandboxRunner: what it asks of the sandbox", () => {
  it("creates from the snapshot with 1 vCPU, deny-all, persistent false (bug S9) and a 120 s timeout", async () => {
    const fake = fakeApi({ stdout: [okLine], exit: 0 });
    await runner(fake, "create").run(request());
    expect(fake.created).toEqual([
      {
        source: { type: "snapshot", snapshotId: SNAPSHOT_ID },
        resources: { vcpus: 1 },
        networkPolicy: "deny-all",
        persistent: false,
        timeout: 120_000,
      },
    ]);
    expect(fake.created[0].persistent).toBe(false);
    expect(SANDBOX_TIMEOUT_MS).toBe(120_000);
  });

  it("writes the jar's bytes and the request JSON", async () => {
    const fake = fakeApi({ stdout: [okLine], exit: 0 });
    const req = request();
    await runner(fake, "files").run(req);
    expect(fake.files.map((file) => file.path)).toEqual(["farmbots.jar", "request.json"]);
    expect(Buffer.from(fake.files[0].content as Uint8Array).equals(JAR_BYTES)).toBe(true);
    expect(JSON.parse(String(fake.files[1].content))).toEqual(req);
  });

  it("runs java with the production flags, the module, the mode and the request path", async () => {
    const fake = fakeApi({ stdout: [okLine], exit: 0 });
    await runner(fake, "command").run(request());
    await runner(fake, "command-drill").run(request({ mode: "drill" }));
    expect(fake.started[0]).toMatchObject({
      cmd: SANDBOX_JAVA,
      args: [...PRODUCTION_FLAGS, "-p", "farmbots.jar", "-m", ENGINE_MODULE, "run", "request.json"],
      env: { PATH: "/usr/local/bin:/usr/bin:/bin", TMPDIR: "/tmp" },
    });
    expect(SANDBOX_JAVA).toBe("/usr/local/bin/java");
    expect(fake.started[1].args.slice(-2)).toEqual(["drill", "request.json"]);
    // The environment is the two variables above: no token or option variable is passed on.
    expect(Object.keys(fake.started[0].env).sort()).toEqual(["PATH", "TMPDIR"]);
  });
});

describe("SandboxRunner: exit mapping", () => {
  it("passes an ok envelope through, with the runner's engineHash from engine-hash.json", async () => {
    const fake = fakeApi({ stdout: [okLine.slice(0, 40), okLine.slice(40)], exit: 0 });
    const response = await runner(fake, "ok").run(request());
    expect(response).toMatchObject({ v: 2, status: "ok", runId: "run-sbx-1", objectiveId: "first-sprout", diagnostics: [] });
    expect(response.meta.engineHash).toBe(HASH);
  });

  it("takes meta.engineHash from engine-hash.json for the responses the runner builds", async () => {
    const fake = fakeApi({ exit: 2 });
    const hashFolder = setupFolder("hash-other", { hash: JSON.stringify({ engineHash: "fedcba9876543210" }) });
    const response = await new SandboxRunner({ api: fake.api, ...hashFolder, report: () => undefined }).run(request());
    expect(response.status).toBe("infra_error");
    expect(response.meta.engineHash).toBe("fedcba9876543210");
  });

  it("exit 2 with the engine's infra envelope gives infra_error; exit 2 without one gives infra-runner", async () => {
    const engine = await runner(fakeApi({ stdout: [infraLine], exit: 2 }), "exit2a").run(request());
    expect(engine.status).toBe("infra_error");
    expect(diagnostic(engine).code).toBe("infra-engine");
    const bare = await runner(fakeApi({ exit: 2 }), "exit2b").run(request());
    expect(bare.status).toBe("infra_error");
    expect(diagnostic(bare).code).toBe("infra-runner");
  });

  it("exit 3 after the marker line gives memory_limit; without it, compile_error", async () => {
    const after = await runner(fakeApi({ stderr: [`some noise\n${PLAYER_CODE_MARKER}\n`], exit: 3 }), "exit3a").run(request());
    expect(after.status).toBe("memory_limit");
    const before = await runner(fakeApi({ stderr: ["java.lang.OutOfMemoryError: Java heap space\n"], exit: 3 }), "exit3b").run(request());
    expect(before.status).toBe("compile_error");
    expect(diagnostic(before).code).toBe("compiler.crash");
  });

  it("never shows stderr text to the player", async () => {
    const response = await runner(fakeApi({ stderr: ["SECRET-STDERR-TEXT\n"], exit: 1 }), "stderr").run(request());
    expect(response.status).toBe("infra_error");
    expect(JSON.stringify(response)).not.toContain("SECRET-STDERR-TEXT");
  });

  it("a command with no exit code is infra_error, never exit 0 (bug S4)", async () => {
    const response = await runner(fakeApi({ stdout: [okLine], exit: null }), "nocode").run(request());
    expect(response.status).toBe("infra_error");
    expect(diagnostic(response).message).toMatch(/no exit code/);
  });
});

describe("SandboxRunner: kills", () => {
  it("kills at the run deadline (12 s) and says why", async () => {
    vi.useFakeTimers();
    const fake = fakeApi({ exit: "hang" });
    const pending = runner(fake, "kill-run").run(request());
    await vi.advanceTimersByTimeAsync(RUN_KILL_MS - 1);
    expect(fake.killed).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(2);
    const response = await pending;
    expect(fake.killed).toHaveLength(1);
    expect(response.status).toBe("infra_error");
    expect(diagnostic(response).code).toBe("infra-runner");
    expect(diagnostic(response).message).toMatch(/still running after 12 s/);
    expect(diagnostic(response).message).not.toMatch(/JSON/);
    expect(fake.stops).toHaveLength(1);
  });

  it("kills a drill at 6 s", async () => {
    vi.useFakeTimers();
    const fake = fakeApi({ exit: "hang" });
    const pending = runner(fake, "kill-drill").run(request({ mode: "drill" }));
    await vi.advanceTimersByTimeAsync(DRILL_KILL_MS + 1);
    const response = await pending;
    expect(fake.killed).toHaveLength(1);
    expect(diagnostic(response).message).toMatch(/still running after 6 s/);
  });

  it("a command killed by the sandbox's own backstop (exit 137) is infra_error, not exit 0", async () => {
    const response = await runner(fakeApi({ exit: 137 }), "backstop").run(request());
    expect(response.status).toBe("infra_error");
    expect(diagnostic(response).message).toMatch(/exited with code 137/);
  });

  it("kills when the signal aborts and says the run was cancelled", async () => {
    const fake = fakeApi({ exit: "hang" });
    const controller = new AbortController();
    const pending = runner(fake, "kill-abort").run(request(), { signal: controller.signal });
    await fake.commandStarted;
    controller.abort();
    const response = await pending;
    expect(fake.killed).toHaveLength(1);
    expect(response.status).toBe("infra_error");
    expect(diagnostic(response).message).toBe("The run was cancelled.");
    expect(fake.stops).toHaveLength(1);
  });

  it("a run aborted before it starts never creates a sandbox", async () => {
    const fake = fakeApi({ exit: 0 });
    const controller = new AbortController();
    controller.abort();
    const response = await runner(fake, "abort-early").run(request(), { signal: controller.signal });
    expect(fake.created).toHaveLength(0);
    expect(diagnostic(response).message).toMatch(/cancelled before the engine started/);
  });

  it("kills when stdout passes the envelope cap", async () => {
    const fake = fakeApi({ stdout: ["x".repeat(MAX_ENVELOPE_BYTES), "yy"], exit: 0 });
    const response = await runner(fake, "kill-cap").run(request());
    expect(fake.killed).toHaveLength(1);
    expect(response.status).toBe("infra_error");
    expect(diagnostic(response).message).toMatch(new RegExp(`more than ${MAX_ENVELOPE_BYTES} bytes`));
  });
});

describe("SandboxRunner: failures answer infra_error and never throw", () => {
  it("a create rejection", async () => {
    const fake = fakeApi({ exit: 0 });
    fake.failCreate = new Error("rate limited");
    const response = await runner(fake, "fail-create").run(request());
    expect(response.status).toBe("infra_error");
    expect(diagnostic(response)).toMatchObject({ code: "infra-runner" });
    expect(diagnostic(response).message).toMatch(/could not be created.*rate limited/);
    expect(fake.stops).toHaveLength(0);
  });

  it("M1 step 8: a 429 from Sandbox.create (the SDK's APIError after its retries) is runner_busy, built by the shared builder", async () => {
    const rateLimited = [
      new APIError(new Response(null, { status: 429, statusText: "Too Many Requests", headers: { "retry-after": "30" } }), { message: "Status code 429 is not ok", json: {} }),
      new APIError(new Response(null, { status: 429, statusText: "Too Many Requests" })),
      Object.assign(new Error("another copy of the SDK"), { response: { status: 429 } }),
    ];
    for (const error of rateLimited) {
      const fake = fakeApi({ exit: 0 });
      fake.failCreate = error;
      const response = await runner(fake, "rate-limited").run(request());
      expect(response).toMatchObject({ status: "runner_busy", runId: null, objectiveId: "first-sprout", run: null, verdict: null });
      expect(response.diagnostics).toHaveLength(1);
      expect(response.diagnostics[0]).toMatchObject({ code: "runner-busy", message: RUNNER_BUSY_MESSAGE });
      expect(response.meta).toMatchObject({ engineHash: "", frameBytes: 0 });
      expect(fake.stops).toHaveLength(0);
    }
  });

  it("M1 step 8: each sandbox 429 is logged in one line with the Retry-After Vercel sent, so a spent quota would show in the logs", async () => {
    const cases: Array<[unknown, string]> = [
      [new APIError(new Response(null, { status: 429, headers: { "retry-after": "3600" } }), { message: "Status code 429 is not ok" }), "Retry-After: 3600"],
      [Object.assign(new Error("another copy of the SDK"), { response: { status: 429 } }), "Retry-After: none"],
    ];
    for (const [error, retryAfter] of cases) {
      const lines: string[] = [];
      const fake = fakeApi({ exit: 0 });
      fake.failCreate = error as Error;
      const response = await runner(fake, "rate-limited-log", { report: (line: string) => lines.push(line) }).run(request());
      expect(response.status).toBe("runner_busy");
      expect(lines).toEqual([`farm-bots: Sandbox.create was rate-limited (HTTP 429, ${retryAfter}); answered runner_busy.`]);
    }
  });

  it("M1 step 8: nothing else is mapped to busy or quota: other API failures stay infra_error with the HTTP status in the reason", async () => {
    const others = [
      new APIError(new Response(null, { status: 402 }), { message: "Status code 402 is not ok", json: { error: { code: "payment_required" } } }),
      new APIError(new Response(null, { status: 403 }), { message: "Status code 403 is not ok" }),
      new APIError(new Response(null, { status: 500 }), { message: "Status code 500 is not ok" }),
      new Error("getaddrinfo ENOTFOUND"),
      "a string",
    ];
    for (const error of others) {
      const fake = fakeApi({ exit: 0 });
      fake.failCreate = error as Error;
      const response = await runner(fake, "other-failure").run(request());
      expect(response.status).toBe("infra_error");
      expect(diagnostic(response).code).toBe("infra-runner");
      expect(diagnostic(response).message).toMatch(/could not be created/);
    }
    const fake = fakeApi({ exit: 0 });
    fake.failCreate = new APIError(new Response(null, { status: 402 }), { message: "Status code 402 is not ok" });
    expect(diagnostic(await runner(fake, "payment").run(request())).message).toMatch(/Status code 402 is not ok/);
    expect(isSandboxRateLimit({ response: { status: 503 } })).toBe(false);
    expect(isSandboxRateLimit({ status: 429 })).toBe(false);
    expect(isSandboxRateLimit(undefined)).toBe(false);
    expect(isSandboxRateLimit(null)).toBe(false);
  });

  it("a write rejection, and the sandbox is still stopped", async () => {
    const fake = fakeApi({ exit: 0 });
    fake.failWrite = new Error("disk full");
    const response = await runner(fake, "fail-write").run(request());
    expect(response.status).toBe("infra_error");
    expect(diagnostic(response).message).toMatch(/written into the sandbox.*disk full/);
    expect(fake.stops).toHaveLength(1);
  });

  it("a command start rejection, and a wait rejection", async () => {
    const start = fakeApi({ exit: 0 });
    start.failStart = new Error("no such command");
    const startResponse = await runner(start, "fail-start").run(request());
    expect(diagnostic(startResponse).message).toMatch(/could not be started.*no such command/);
    expect(start.stops).toHaveLength(1);
    const wait = fakeApi({ exit: 0, waitError: new Error("stream reset") });
    const waitResponse = await runner(wait, "fail-wait").run(request());
    expect(diagnostic(waitResponse).message).toMatch(/lost the engine's command.*stream reset/);
  });

  it("an error message never carries a stack or a token", async () => {
    const fake = fakeApi({ exit: 0 });
    const error = new Error(`401 Bearer abc.def-ghi_jkl and token ${"A".repeat(60)}`);
    error.stack = "Error: boom\n    at secret (/srv/app/file.js:1:1)";
    fake.failCreate = error;
    const text = JSON.stringify(await runner(fake, "redact").run(request()));
    expect(text).not.toContain("/srv/app");
    expect(text).not.toContain("abc.def-ghi_jkl");
    expect(text).not.toContain("A".repeat(40));
    expect(plainReason("plain string")).toBe("Error: plain string");
  });

  it("refuses debug mode and an over-size request without creating a sandbox", async () => {
    const fake = fakeApi({ exit: 0 });
    const debug = await runner(fake, "refuse-debug").run(request({ mode: "debug" }));
    expect(diagnostic(debug).message).toMatch(/Debug runs arrive in M2/);
    const big = await runner(fake, "refuse-big").run(request({ files: [{ name: "Strategy.java", content: "x".repeat(MAX_REQUEST_BYTES) }] }));
    expect(diagnostic(big).message).toMatch(/over the 262144-byte limit/);
    expect(fake.created).toHaveLength(0);
  });
});

describe("SandboxRunner: setup errors answer infra_error with a plain reason", () => {
  const cases: Array<[string, Parameters<typeof setupFolder>[1], RegExp]> = [
    ["no snapshot.json", { snapshot: null }, /snapshot is not set up.*runner:snapshot/],
    ["bad JSON in snapshot.json", { snapshot: "{not json" }, /not valid JSON/],
    ["no snapshotId in snapshot.json", { snapshot: "{}" }, /holds no snapshotId/],
    ["no jar", { jar: false }, /engine is not built.*engine:build/],
    ["no engine-hash.json", { hash: null }, /engine is not built/],
    ["a bad engine-hash.json", { hash: JSON.stringify({ engineHash: "xyz" }) }, /holds no engineHash/],
  ];
  it.each(cases)("%s", async (name, parts, message) => {
    const fake = fakeApi({ stdout: [okLine], exit: 0 });
    const folder = setupFolder(`setup-${name.replace(/\W+/g, "-")}`, parts);
    const response = await new SandboxRunner({ api: fake.api, ...folder, report: () => undefined }).run(request());
    expect(response.status).toBe("infra_error");
    expect(diagnostic(response)).toMatchObject({ code: "infra-runner" });
    expect(diagnostic(response).message).toMatch(message);
    expect(response.meta.engineHash).toBe("");
    expect(fake.created).toHaveLength(0);
  });

  it("a fixed setup is picked up without a restart, and a good one is read once", async () => {
    const fake = fakeApi({ stdout: [okLine], exit: 0 });
    const folder = setupFolder("setup-retry", { snapshot: null });
    const sandbox = new SandboxRunner({ api: fake.api, ...folder, report: () => undefined });
    expect((await sandbox.run(request())).status).toBe("infra_error");
    writeFileSync(folder.snapshotPath, JSON.stringify({ snapshotId: SNAPSHOT_ID }));
    expect((await sandbox.run(request())).status).toBe("ok");
    rmSync(folder.jarPath);
    expect((await sandbox.run(request())).status).toBe("ok");
  });
});

describe("SandboxRunner: stopping the sandbox", () => {
  it("hands the stop to defer when given, so the reply does not wait for it", async () => {
    const fake = fakeApi({ stdout: [okLine], exit: 0 });
    const deferred: Array<() => Promise<void>> = [];
    const response = await runner(fake, "defer").run(request(), { defer: (task) => deferred.push(task) });
    expect(response.status).toBe("ok");
    expect(deferred).toHaveLength(1);
    expect(fake.stops).toHaveLength(0);
    await deferred[0]();
    expect(fake.stops).toHaveLength(1);
  });

  it("awaits the stop before returning when there is no defer", async () => {
    const fake = fakeApi({ stdout: [okLine], exit: 0 });
    const stats: Array<{ createMs: number; activeCpuMs?: number; durationMs?: number }> = [];
    const response = await runner(fake, "no-defer", { onRunStats: (value) => stats.push(value) }).run(request());
    expect(response.status).toBe("ok");
    expect(fake.stops).toHaveLength(1);
    expect(stats).toHaveLength(1);
    expect(stats[0]).toMatchObject({ activeCpuMs: 1200, durationMs: 2500 });
  });

  it("a failing stop is reported in one short line and never changes the response", async () => {
    const reports: string[] = [];
    const failing = fakeApi({ stdout: [okLine], exit: 0 });
    failing.failStop = new Error(`token ${"B".repeat(60)} rejected`);
    const withFail = await runner(failing, "stop-fail", { report: (line) => reports.push(line) }).run(request());
    const clean = await runner(fakeApi({ stdout: [okLine], exit: 0 }), "stop-clean").run(request());
    expect(withFail).toEqual(clean);
    expect(reports).toHaveLength(1);
    expect(reports[0]).not.toContain("\n");
    expect(reports[0]).not.toContain("B".repeat(40));
    expect(reports[0]).toMatch(/sandbox stop failed/);

    const deferredReports: string[] = [];
    const deferredFake = fakeApi({ stdout: [okLine], exit: 0 });
    deferredFake.failStop = new Error("nope");
    const tasks: Array<() => Promise<void>> = [];
    await runner(deferredFake, "stop-fail-defer", { report: (line) => deferredReports.push(line) }).run(request(), { defer: (task) => tasks.push(task) });
    await expect(tasks[0]()).resolves.toBeUndefined();
    expect(deferredReports).toHaveLength(1);
  });
});
