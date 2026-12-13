/*
 * SandboxRunner (AGENTS.md §5.2, M1 step 7): runs the engine jar in a fresh Vercel Sandbox, the only place player
 * code runs in production. One run: create a sandbox from the golden snapshot (1 vCPU, no network, not
 * persistent: bug S9), write farmbots.jar and request.json, start `java <production flags> -p farmbots.jar -m
 * farmbots/farmbots.cli.Main <mode> request.json`, read stdout (at most one envelope's worth) and stderr (only
 * for the marker line), map the exit with interpretEngineExit, then stop the sandbox (deferred past the reply
 * when the host offers `defer`).
 *
 * The SDK sits behind the injected SandboxApi, so tests never touch the network. Bug S4: the SDK reports a
 * killed or lost command as exit 137 or as exit 0 (`exitCode ?? 0`); this runner starts the command detached,
 * kills it itself and answers infra_error with the reason, so a stopped run never reads as exit 0 or as
 * "did not return JSON".
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import {
  INFRA_RUNNER,
  MAX_ENVELOPE_BYTES,
  MAX_REQUEST_BYTES,
  RUNNER_BUSY_MESSAGE,
  type RunOptions,
  type RunRequestV2,
  type RunResponseV2,
  type Runner,
  infraError,
  interpretEngineExit,
  requestBytes,
  runApiResponse,
} from "./contract";
import {
  CANCELLED_BEFORE_START_REASON,
  CANCELLED_REASON,
  ENGINE_MODULE,
  type KillTimeouts,
  PRODUCTION_FLAGS,
  STDERR_KEEP_BYTES,
  hasPlayerCodeMarker,
  killMsFor,
  outputCapReason,
  readEngineHash,
  timeoutReason,
} from "./engine";

/** The sandbox's lifetime limit in milliseconds: the SDK stops it on its own if this runner never does. */
export const SANDBOX_TIMEOUT_MS = 120_000;
/** Where the golden snapshot's id lives, relative to the working folder (written by npm run runner:snapshot). */
export const SNAPSHOT_FILE = path.join("runner", "snapshot.json");
/** The java binary in the golden snapshot (AGENTS.md §5.2). */
export const SANDBOX_JAVA = "/usr/local/bin/java";
/** The file names inside the sandbox, relative to its working folder. */
export const SANDBOX_JAR = "farmbots.jar";
export const SANDBOX_REQUEST = "request.json";

/** The parameters SandboxRunner gives Sandbox.create (the exact names of @vercel/sandbox 2.2.1). */
export interface SandboxCreateParams {
  readonly source: { readonly type: "snapshot"; readonly snapshotId: string };
  readonly resources: { readonly vcpus: number };
  readonly networkPolicy: "deny-all";
  /** Bug S9: SDK v2 sandboxes default to persistent, which leaves a snapshot behind after every run. */
  readonly persistent: false;
  readonly timeout: number;
}

/** One command to start in the sandbox. Output arrives through the callbacks, in order. */
export interface SandboxStartParams {
  readonly cmd: string;
  readonly args: ReadonlyArray<string>;
  readonly env: Readonly<Record<string, string>>;
  /** A backstop the sandbox enforces on its own side; the runner's own kill comes first. */
  readonly timeoutMs: number;
  readonly onStdout: (chunk: string) => void;
  readonly onStderr: (chunk: string) => void;
}

/** A started command. `wait` resolves after the command ended and all its output was delivered. */
export interface SandboxCommand {
  /** exitCode is null when the sandbox reported none: never read as 0 (bug S4). */
  wait(): Promise<{ readonly exitCode: number | null }>;
  /** SIGKILL. */
  kill(): Promise<void>;
}

/** What the sandbox reports about itself once stopped (billing facts; any may be absent). */
export interface SandboxStopInfo {
  readonly activeCpuMs?: number;
  readonly durationMs?: number;
}

/** One sandbox. */
export interface SandboxHandle {
  writeFiles(files: ReadonlyArray<{ readonly path: string; readonly content: Uint8Array | string }>): Promise<void>;
  start(params: SandboxStartParams): Promise<SandboxCommand>;
  stop(): Promise<SandboxStopInfo>;
}

/** The SDK, as far as the runner uses it. */
export interface SandboxApi {
  create(params: SandboxCreateParams): Promise<SandboxHandle>;
}

/** What one run cost, handed to `onRunStats` after the sandbox stopped (the live smoke prints it). */
export interface SandboxRunStats {
  readonly createMs: number;
  readonly activeCpuMs?: number;
  readonly durationMs?: number;
}

/** The runner is not set up to run the engine: no snapshot id, or no built jar. The run answers infra_error. */
export class SandboxRunnerSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "SandboxRunnerSetupError";
  }
}

/** Where SandboxRunner finds its snapshot id, jar and SDK; every field has a default (tests point them elsewhere). */
export interface SandboxRunnerOptions extends KillTimeouts {
  /** The SDK facade: the real @vercel/sandbox 2.2.1 by default. */
  readonly api?: SandboxApi;
  /** runner/snapshot.json under the working folder. */
  readonly snapshotPath?: string;
  /** build/farmbots/farmbots.jar under the working folder. */
  readonly jarPath?: string;
  /** engine-hash.json beside the jar. */
  readonly hashPath?: string;
  /** One-line reports of failures that change no response (a failed stop). Default: console.warn. */
  readonly report?: (line: string) => void;
  /** Called after each run's sandbox stopped, with what the run cost. */
  readonly onRunStats?: (stats: SandboxRunStats) => void;
}

interface Setup {
  readonly snapshotId: string;
  readonly jar: Uint8Array;
  readonly engineHash: string;
}

/** A plain one-line reason for an SDK failure: the error's name and message, no stack, long token-like strings removed. */
export function plainReason(error: unknown): string {
  const name = error instanceof Error && error.name ? error.name : "Error";
  const raw = error instanceof Error ? error.message : String(error);
  const message = raw
    .replace(/\s+/g, " ")
    .replace(/Bearer\s+\S+/gi, "Bearer [redacted]")
    .replace(/[A-Za-z0-9_.\-+/=]{32,}/g, "[redacted]")
    .trim()
    .slice(0, 200);
  return message ? `${name}: ${message}` : name;
}

/**
 * Whether Sandbox.create failed because Vercel rate-limited or capped the account: an HTTP 429 from the Sandbox API.
 *
 * Evidence (M1 step 8, @vercel/sandbox 2.2.1, node_modules/@vercel/sandbox/dist/api-client/): every API failure
 * reaches the caller as an `APIError` that holds the `response`. with-retry.js treats 429 as the rate-limit
 * signal: it retries up to 5 times (waiting Retry-After seconds when that is 20 or less) and then throws an
 * APIError whose `response.status` is 429, or, when Retry-After is over 20 s, returns that 429 response to
 * base-client.js, which throws an APIError with message "Status code 429 is not ok". Vercel's REST error
 * reference gives a rate limit as `rate_limited`. Nothing in the SDK, its types or the Sandbox documentation says
 * which status a spent plan quota (Hobby: creation pauses until the 30-day window resets) or a full concurrency cap
 * (Hobby: 10 sandboxes) uses; so only 429 is mapped, to runner_busy, and no error maps to quota_exhausted. Any other
 * failure stays infra_error with its reason, where the HTTP status shows ("Status code 402 is not ok").
 * The check is by shape, not `instanceof`, so the facade's fakes and a second copy of the SDK behave the same.
 */
export function isSandboxRateLimit(error: unknown): boolean {
  if (typeof error !== "object" || error === null) {
    return false;
  }
  const response = (error as { response?: unknown }).response;
  return typeof response === "object" && response !== null && (response as { status?: unknown }).status === 429;
}

/** The Retry-After header of a Sandbox API error's response (at most 64 characters), or null when none was sent. */
export function sandboxRetryAfter(error: unknown): string | null {
  const response = typeof error === "object" && error !== null ? (error as { response?: unknown }).response : undefined;
  const headers = typeof response === "object" && response !== null ? (response as { headers?: unknown }).headers : undefined;
  if (typeof headers !== "object" || headers === null || typeof (headers as { get?: unknown }).get !== "function") {
    return null;
  }
  const value: unknown = (headers as { get(name: string): unknown }).get("retry-after");
  return typeof value === "string" && value.length > 0 ? value.slice(0, 64) : null;
}

/** The real SDK behind the SandboxApi facade. It reads its own credentials from the environment. */
export const vercelSandboxApi: SandboxApi = {
  async create(params) {
    const { Sandbox } = await import("@vercel/sandbox");
    const sandbox = await Sandbox.create({
      source: params.source,
      resources: params.resources,
      networkPolicy: params.networkPolicy,
      persistent: params.persistent,
      timeout: params.timeout,
    });
    return {
      async writeFiles(files) {
        await sandbox.writeFiles(files.map((file) => ({ path: file.path, content: file.content })));
      },
      async start(start) {
        // Detached: the non-detached path maps a missing exit code to 0 (bug S4). Logs are read here, so wait()
        // can hold back until the last chunk has arrived.
        const command = await sandbox.runCommand({
          cmd: start.cmd,
          args: [...start.args],
          env: { ...start.env },
          detached: true,
          timeoutMs: start.timeoutMs,
        });
        const logs = command.logs();
        const pumped = (async () => {
          for await (const log of logs) {
            (log.stream === "stdout" ? start.onStdout : start.onStderr)(log.data);
          }
        })().then(
          () => undefined,
          () => undefined,
        );
        return {
          async wait() {
            const [finished] = await Promise.all([command.wait(), pumped]);
            const code: unknown = finished.exitCode;
            return { exitCode: typeof code === "number" ? code : null };
          },
          async kill() {
            logs.close();
            await command.kill("SIGKILL");
          },
        };
      },
      async stop() {
        await sandbox.stop();
        return { activeCpuMs: sandbox.activeCpuUsageMs, durationMs: sandbox.totalDurationMs };
      },
    };
  },
};

/** Runs requests through the engine jar in Vercel Sandbox. */
export class SandboxRunner implements Runner {
  readonly kind = "sandbox" as const;
  private readonly options: SandboxRunnerOptions;
  /** Read once, on the first run that finds everything: a setup error is retried, so a fix needs no restart. */
  private setup: Setup | null = null;

  constructor(options: SandboxRunnerOptions = {}) {
    this.options = options;
  }

  async run(request: RunRequestV2, options: RunOptions = {}): Promise<RunResponseV2> {
    const started = performance.now();
    const elapsed = (): number => Math.round(performance.now() - started);
    let setup: Setup;
    try {
      setup = this.resolveSetup();
    } catch (error) {
      if (error instanceof SandboxRunnerSetupError) {
        return infraError(INFRA_RUNNER, error.message, { engineHash: "", elapsedMs: elapsed() });
      }
      throw error;
    }
    const failure = (message: string): RunResponseV2 => infraError(INFRA_RUNNER, message, { engineHash: setup.engineHash, elapsedMs: elapsed() });
    if (request.mode === "debug") {
      return failure("Debug runs arrive in M2 step 5: the engine has no debug mode yet.");
    }
    if (requestBytes(request) > MAX_REQUEST_BYTES) {
      return failure(`The request is over the ${MAX_REQUEST_BYTES}-byte limit.`);
    }
    if (options.signal?.aborted) {
      return failure(CANCELLED_BEFORE_START_REASON);
    }

    const api = this.options.api ?? vercelSandboxApi;
    const createStarted = performance.now();
    let handle: SandboxHandle;
    try {
      handle = await api.create({
        source: { type: "snapshot", snapshotId: setup.snapshotId },
        resources: { vcpus: 1 },
        networkPolicy: "deny-all",
        persistent: false,
        timeout: SANDBOX_TIMEOUT_MS,
      });
    } catch (error) {
      if (isSandboxRateLimit(error)) {
        // The run never started: the player runs again (isSandboxRateLimit holds the evidence for this mapping).
        // One line per refusal with the Retry-After Vercel sent: a burst clears in seconds, while a spent plan quota
        // (its error is not identified yet) would keep answering 429, so the logs tell the two apart.
        this.reportLine(`farm-bots: Sandbox.create was rate-limited (HTTP 429, Retry-After: ${sandboxRetryAfter(error) ?? "none"}); answered runner_busy.`);
        return runApiResponse("runner_busy", request.objectiveId, RUNNER_BUSY_MESSAGE, elapsed());
      }
      return failure(`The sandbox could not be created (${plainReason(error)}).`);
    }
    const createMs = Math.round(performance.now() - createStarted);
    try {
      return await this.runIn(handle, request, setup, options, failure, elapsed);
    } finally {
      await this.stopSandbox(handle, createMs, options);
    }
  }

  /** One line for the server log: the `report` option, else console.warn. */
  private reportLine(line: string): void {
    (this.options.report ?? ((text: string): void => console.warn(text)))(line);
  }

  /** Stops the sandbox: handed to `defer` when the host has one, else awaited here. Never throws. */
  private async stopSandbox(handle: SandboxHandle, createMs: number, options: RunOptions): Promise<void> {
    const task = async (): Promise<void> => {
      try {
        const info = await handle.stop();
        this.options.onRunStats?.({ createMs, activeCpuMs: info.activeCpuMs, durationMs: info.durationMs });
      } catch (error) {
        // The reply is already decided: a stop that fails only gets one line, and the SDK's own timeout reaps the sandbox.
        this.reportLine(`farm-bots: the sandbox stop failed (${plainReason(error)}).`);
      }
    };
    if (options.defer) {
      options.defer(task);
    } else {
      await task();
    }
  }

  private async runIn(
    handle: SandboxHandle,
    request: RunRequestV2,
    setup: Setup,
    options: RunOptions,
    failure: (message: string) => RunResponseV2,
    elapsed: () => number,
  ): Promise<RunResponseV2> {
    try {
      await handle.writeFiles([
        { path: SANDBOX_JAR, content: setup.jar },
        { path: SANDBOX_REQUEST, content: JSON.stringify(request) },
      ]);
    } catch (error) {
      return failure(`The engine could not be written into the sandbox (${plainReason(error)}).`);
    }
    const killMs = killMsFor(request.mode, this.options);
    const out: string[] = [];
    let outBytes = 0;
    const err: string[] = [];
    let errBytes = 0;
    let stopped: string | null = null;
    let release: () => void = () => undefined;
    const killed = new Promise<void>((resolve) => {
      release = resolve;
    });
    let command: SandboxCommand | null = null;
    const stop = (reason: string): void => {
      if (stopped !== null) {
        return;
      }
      stopped = reason;
      release();
      // The run is answered now; the kill is best effort, and stopping the sandbox ends the process anyway.
      command?.kill().catch(() => undefined);
    };
    const timer = setTimeout(() => stop(timeoutReason(killMs)), killMs);
    const onAbort = (): void => stop(CANCELLED_REASON);
    options.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      try {
        command = await handle.start({
          cmd: SANDBOX_JAVA,
          args: [...PRODUCTION_FLAGS, "-p", SANDBOX_JAR, "-m", ENGINE_MODULE, request.mode, SANDBOX_REQUEST],
          env: { PATH: "/usr/local/bin:/usr/bin:/bin", TMPDIR: "/tmp" },
          timeoutMs: killMs + 3_000,
          onStdout: (chunk) => {
            if (stopped !== null) {
              return;
            }
            outBytes += Buffer.byteLength(chunk);
            if (outBytes > MAX_ENVELOPE_BYTES + 1) {
              stop(outputCapReason());
              return;
            }
            out.push(chunk);
          },
          onStderr: (chunk) => {
            if (errBytes < STDERR_KEEP_BYTES) {
              err.push(chunk);
              errBytes += Buffer.byteLength(chunk);
            }
          },
        });
      } catch (error) {
        return failure(`The engine could not be started in the sandbox (${plainReason(error)}).`);
      }
      if (stopped !== null) {
        // A kill that fired while the command was starting had nothing to kill yet.
        command.kill().catch(() => undefined);
      }
      let waited: { readonly exitCode: number | null } | Error | undefined;
      const finished = command.wait().then(
        (result) => {
          waited = result;
        },
        (error: unknown) => {
          waited = error instanceof Error ? error : new Error(String(error));
        },
      );
      await Promise.race([finished, killed]);
      if (stopped !== null) {
        // Bug S4: a killed run says why, never "did not return JSON" and never exit 0.
        return failure(stopped);
      }
      if (waited instanceof Error) {
        return failure(`The sandbox lost the engine's command (${plainReason(waited)}).`);
      }
      if (waited === undefined || waited.exitCode === null) {
        return failure("The sandbox reported no exit code for the engine.");
      }
      return interpretEngineExit(
        {
          code: waited.exitCode,
          signal: null,
          stdout: out.join(""),
          // The marker is the one stderr fact the runner reads (AGENTS.md §5.2); the rest of stderr decides nothing.
          markerSeen: hasPlayerCodeMarker(err.join("")),
        },
        { request, engineHash: setup.engineHash, elapsedMs: elapsed() },
      );
    } finally {
      clearTimeout(timer);
      options.signal?.removeEventListener("abort", onAbort);
    }
  }

  /** The snapshot id, the jar's bytes and the engine hash, read once. */
  private resolveSetup(): Setup {
    if (this.setup !== null) {
      return this.setup;
    }
    const snapshotPath = this.options.snapshotPath ?? path.join(process.cwd(), SNAPSHOT_FILE);
    let snapshot: unknown;
    try {
      snapshot = JSON.parse(readFileSync(snapshotPath, "utf8"));
    } catch {
      throw new SandboxRunnerSetupError(`The sandbox snapshot is not set up: ${snapshotPath} is missing or not valid JSON. Run npm run runner:snapshot.`);
    }
    const snapshotId = (snapshot as { snapshotId?: unknown } | null)?.snapshotId;
    if (typeof snapshotId !== "string" || snapshotId === "") {
      throw new SandboxRunnerSetupError(`${snapshotPath} holds no snapshotId. Run npm run runner:snapshot.`);
    }
    const jarPath = this.options.jarPath ?? path.join(process.cwd(), "build", "farmbots", "farmbots.jar");
    let jar: Uint8Array;
    try {
      jar = readFileSync(jarPath);
    } catch {
      throw new SandboxRunnerSetupError(`The engine is not built: ${jarPath} is missing. Run npm run engine:build.`);
    }
    const engineHash = readEngineHash(this.options.hashPath ?? path.join(path.dirname(jarPath), "engine-hash.json"), (message) => new SandboxRunnerSetupError(message));
    this.setup = { snapshotId, jar, engineHash };
    return this.setup;
  }
}
