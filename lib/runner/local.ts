/*
 * LocalRunner (AGENTS.md §5.2, M1 step 6): runs the engine jar on this machine's JDK 17. Development only:
 * player code is untrusted, so on Vercel it runs only in Vercel Sandbox (runner selection refuses local there).
 *
 * One run: write the request to a fresh temp folder, start `<JDK 17>/bin/java <production flags> -p <jar> -m
 * farmbots/farmbots.cli.Main <mode> <request>`, read fd 1 (at most one envelope's worth) and stderr (only for
 * the marker line), and map the exit with interpretEngineExit. The temp folder is removed whatever happens;
 * once per process, run folders an earlier process left behind more than an hour ago are removed too.
 */
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import {
  INFRA_RUNNER,
  MAX_ENVELOPE_BYTES,
  MAX_REQUEST_BYTES,
  PLAYER_CODE_MARKER,
  type RunOptions,
  type RunRequestV2,
  type RunResponseV2,
  type Runner,
  infraError,
  interpretEngineExit,
  requestBytes,
} from "./contract";

/** The production JVM flags (AGENTS.md §5.2 step 3; tests/api-run.test.ts checks them against the spec). */
export const PRODUCTION_FLAGS: ReadonlyArray<string> = [
  "-XX:+UseSerialGC",
  "-XX:TieredStopAtLevel=1",
  "-Xmx384m",
  "-XX:+ExitOnOutOfMemoryError",
  "-XX:+DisplayVMOutputToStderr",
];
export const ENGINE_MODULE = "farmbots/farmbots.cli.Main";
/** The JDK the engine is built and run with. */
export const REQUIRED_JAVA_MAJOR = 17;
/** Per-run temp folders: `farm-bots-run-<random>`. Test scratch folders (`farm-bots-engine-run-*`) never match. */
export const RUN_FOLDER_PREFIX = "farm-bots-run-";
/** A run folder older than this belongs to a process that died mid-run: the startup sweep removes it. */
export const STALE_RUN_FOLDER_MS = 60 * 60 * 1000;
/** The runner stops a JVM still running this long after its start: run mode's 6 s deadline + grace + JVM start and exit. */
export const RUN_KILL_MS = 12_000;
/** The same for drill mode (3 s deadline). */
export const DRILL_KILL_MS = 6_000;
/** stderr is read only for the marker line, which comes early; past this much the rest is dropped. */
const STDERR_KEEP_BYTES = 64 * 1024;
const PROBE_TIMEOUT_MS = 10_000;

/** The machine is not set up to run the engine: no JDK 17, or no built jar. The run answers infra_error. */
export class LocalRunnerSetupError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LocalRunnerSetupError";
  }
}

/** Where LocalRunner finds its JDK, jar and temp folder; every field has a default (tests point them elsewhere). */
export interface LocalRunnerOptions {
  /** The environment to read JAVA_HOME and LANG from. */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** macOS's `java_home -v 17`, asked only when JAVA_HOME is not a JDK 17. Injectable for tests. */
  readonly findMacJavaHome?: () => string | null;
  /** The engine jar (npm run engine:build): build/farmbots/farmbots.jar under the working folder. */
  readonly jarPath?: string;
  /** The jar's engine-hash.json: beside the jar. */
  readonly hashPath?: string;
  /** Where run folders go: the OS temp folder. */
  readonly tempRoot?: string;
  /** Kill timeouts in milliseconds, per mode. */
  readonly runKillMs?: number;
  readonly drillKillMs?: number;
}

/** The java binary and the engine build one LocalRunner uses. */
interface Setup {
  readonly java: string;
  readonly jar: string;
  readonly engineHash: string;
}

/** `java -version` output's major version: "17.0.21.1" is 17, "1.8.0_392" is 8. */
export function parseJavaMajor(versionOutput: string): number | null {
  const match = /version "(\d+)(?:\.(\d+))?/.exec(versionOutput);
  if (!match) {
    return null;
  }
  const first = Number(match[1]);
  return first === 1 && match[2] !== undefined ? Number(match[2]) : first;
}

/** macOS only: the home `/usr/libexec/java_home -v 17` names, or null. */
export function macJavaHome17(): string | null {
  if (process.platform !== "darwin") {
    return null;
  }
  try {
    const home = execFileSync("/usr/libexec/java_home", ["-v", String(REQUIRED_JAVA_MAJOR)], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
      timeout: PROBE_TIMEOUT_MS,
    }).trim();
    return home || null;
  } catch {
    return null;
  }
}

/** Why the home is not a usable JDK 17 (no java binary, another version, a JRE), or null when it is one. */
function jdkProblem(home: string): string | null {
  const java = path.join(home, "bin", "java");
  if (!existsSync(java)) {
    return "no java binary";
  }
  // `java -version` writes its version to stderr.
  const probe = spawnSync(java, ["-version"], { encoding: "utf8", timeout: PROBE_TIMEOUT_MS, env: childEnv({ PATH: "/usr/bin:/bin" }) });
  const major = parseJavaMajor(`${probe.stderr ?? ""}${probe.stdout ?? ""}`);
  if (major === null) {
    return "java -version named no version";
  }
  if (major !== REQUIRED_JAVA_MAJOR) {
    return `Java ${major}`;
  }
  if (!existsSync(path.join(home, "bin", "javac"))) {
    return "a JRE without javac: the engine compiles player code in-process and needs a JDK";
  }
  return null;
}

/**
 * The one JDK home every run uses (bug S3): JAVA_HOME when it is a JDK 17, else, on macOS, the home
 * `java_home -v 17` names when that is a JDK 17 (the order scripts/java-env.mjs pins builds with). A JDK, not a
 * JRE: the engine compiles player code in-process (jdk.compiler), so the home must have bin/javac. Anything
 * else throws LocalRunnerSetupError naming what was tried. Only `<home>/bin/java` is ever started for a run.
 */
export function resolveJdk17(
  env: Readonly<Record<string, string | undefined>> = process.env,
  findMacJavaHome: () => string | null = macJavaHome17,
): string {
  const tried: string[] = [];
  if (env.JAVA_HOME) {
    const problem = jdkProblem(env.JAVA_HOME);
    if (problem === null) {
      return env.JAVA_HOME;
    }
    tried.push(`JAVA_HOME=${env.JAVA_HOME} (${problem})`);
  }
  const macHome = findMacJavaHome();
  if (macHome !== null) {
    const problem = jdkProblem(macHome);
    if (problem === null) {
      return macHome;
    }
    tried.push(`java_home -v 17 named ${macHome} (${problem})`);
  } else {
    tried.push("java_home -v 17 (no JDK 17 found)");
  }
  throw new LocalRunnerSetupError(
    `LocalRunner needs a JDK ${REQUIRED_JAVA_MAJOR} (Amazon Corretto 17). Tried: ${tried.join("; ")}. Install Corretto 17 or point JAVA_HOME at a JDK 17.`,
  );
}

/** The engine build's 16-character hash, from engine-hash.json. */
function readEngineHash(hashPath: string): string {
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(hashPath, "utf8"));
  } catch {
    throw new LocalRunnerSetupError(`The engine is not built: ${hashPath} is missing or unreadable. Run npm run engine:build.`);
  }
  const hash = (parsed as { engineHash?: unknown }).engineHash;
  if (typeof hash !== "string" || !/^[0-9a-f]{16}$/.test(hash)) {
    throw new LocalRunnerSetupError(`${hashPath} holds no engineHash. Run npm run engine:build.`);
  }
  return hash;
}

const sweptRoots = new Set<string>();

/**
 * Removes the run folders an earlier process left in tempRoot more than STALE_RUN_FOLDER_MS ago (a process
 * killed mid-run never reached its finally). Never a folder of another prefix, and never a fresh one, which a
 * concurrent run may own. Failures are ignored: the sweep is housekeeping. Returns the names it removed.
 */
export async function sweepStaleRunFolders(tempRoot: string, now: number = Date.now()): Promise<string[]> {
  const removed: string[] = [];
  let names: string[];
  try {
    names = await readdir(tempRoot);
  } catch {
    return removed;
  }
  for (const name of names) {
    if (!name.startsWith(RUN_FOLDER_PREFIX)) {
      continue;
    }
    const folder = path.join(tempRoot, name);
    try {
      const info = await stat(folder);
      if (info.isDirectory() && now - info.mtimeMs > STALE_RUN_FOLDER_MS) {
        await rm(folder, { recursive: true, force: true });
        removed.push(name);
      }
    } catch {
      // Gone already, or not ours to read: leave it.
    }
  }
  return removed;
}

/**
 * The engine's environment, built from nothing: a PATH, the run folder as TMPDIR, and LANG when the server has
 * one. No JVM options (JAVA_TOOL_OPTIONS, _JAVA_OPTIONS, JDK_JAVA_OPTIONS change the JVM and print to stderr,
 * bug C8), no CLASSPATH and no secrets reach the JVM that runs player code.
 */
function engineEnv(runFolder: string, env: Readonly<Record<string, string | undefined>>): NodeJS.ProcessEnv {
  const engine: Record<string, string> = { PATH: "/usr/bin:/bin", TMPDIR: runFolder };
  if (env.LANG) {
    engine.LANG = env.LANG;
  }
  return childEnv(engine);
}

/**
 * A child process's complete environment. The cast is needed only because Next.js's types make NODE_ENV a
 * required key of NodeJS.ProcessEnv; a JVM has no use for it, so it is left out on purpose.
 */
function childEnv(variables: Record<string, string>): NodeJS.ProcessEnv {
  return variables as unknown as NodeJS.ProcessEnv;
}

/** Runs requests through the engine jar on this machine's JDK 17. Development only. */
export class LocalRunner implements Runner {
  readonly kind = "local" as const;
  private readonly options: LocalRunnerOptions;
  /** The JDK 17 home, once found: probing it starts a JVM, so it happens once per runner. */
  private javaHome: string | null = null;

  constructor(options: LocalRunnerOptions = {}) {
    this.options = options;
  }

  async run(request: RunRequestV2, options: RunOptions = {}): Promise<RunResponseV2> {
    const started = performance.now();
    const elapsed = (): number => Math.round(performance.now() - started);
    let setup: Setup;
    try {
      setup = this.resolveSetup();
    } catch (error) {
      if (error instanceof LocalRunnerSetupError) {
        // Bug C2: a missing JDK or jar is an infrastructure failure, never a compile error.
        return infraError(INFRA_RUNNER, error.message, { engineHash: "", elapsedMs: elapsed() });
      }
      throw error;
    }
    if (request.mode === "debug") {
      return infraError(INFRA_RUNNER, "Debug runs arrive in M2 step 5: the engine has no debug mode yet.", { engineHash: setup.engineHash, elapsedMs: elapsed() });
    }
    if (requestBytes(request) > MAX_REQUEST_BYTES) {
      return infraError(INFRA_RUNNER, `The request is over the ${MAX_REQUEST_BYTES}-byte limit.`, { engineHash: setup.engineHash, elapsedMs: elapsed() });
    }
    const tempRoot = this.options.tempRoot ?? tmpdir();
    if (!sweptRoots.has(tempRoot)) {
      sweptRoots.add(tempRoot);
      await sweepStaleRunFolders(tempRoot);
    }
    const folder = await mkdtemp(path.join(tempRoot, RUN_FOLDER_PREFIX));
    try {
      const requestPath = path.join(folder, "request.json");
      await writeFile(requestPath, JSON.stringify(request), "utf8");
      const killMs = request.mode === "drill" ? (this.options.drillKillMs ?? DRILL_KILL_MS) : (this.options.runKillMs ?? RUN_KILL_MS);
      const env = engineEnv(folder, this.options.env ?? process.env);
      const exit = await runJvm(setup, [request.mode, requestPath], folder, env, killMs, options.signal);
      const context = { request, engineHash: setup.engineHash, elapsedMs: elapsed() };
      if (exit.stopped !== null) {
        // Bug S2: a stopped engine reports why, never an empty message.
        return infraError(INFRA_RUNNER, exit.stopped, context);
      }
      return interpretEngineExit(exit, context);
    } finally {
      // Bug C13: no run leaves its folder behind.
      await rm(folder, { recursive: true, force: true });
    }
  }

  /** The JDK (found once) and the engine build (read every run, so a rebuilt jar's engineHash is current). */
  private resolveSetup(): Setup {
    if (this.javaHome === null) {
      this.javaHome = resolveJdk17(this.options.env ?? process.env, this.options.findMacJavaHome ?? macJavaHome17);
    }
    const jar = this.options.jarPath ?? path.join(process.cwd(), "build", "farmbots", "farmbots.jar");
    if (!existsSync(jar)) {
      throw new LocalRunnerSetupError(`The engine is not built: ${jar} is missing. Run npm run engine:build.`);
    }
    const engineHash = readEngineHash(this.options.hashPath ?? path.join(path.dirname(jar), "engine-hash.json"));
    return { java: path.join(this.javaHome, "bin", "java"), jar, engineHash };
  }
}

/** How the JVM ended, plus why the runner stopped it, if it did. */
interface JvmExit {
  readonly code: number | null;
  readonly signal: string | null;
  readonly stdout: string;
  readonly markerSeen: boolean;
  /** Why the runner killed the JVM or could not start it (a timeout, a cancel, too much output), or null. */
  readonly stopped: string | null;
}

/** Starts the engine and collects its exit, stopping it on the kill timeout, a cancel or an oversized fd 1. */
function runJvm(
  setup: Setup,
  commandArgs: ReadonlyArray<string>,
  folder: string,
  env: NodeJS.ProcessEnv,
  killMs: number,
  signal: AbortSignal | undefined,
): Promise<JvmExit> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve({ code: null, signal: null, stdout: "", markerSeen: false, stopped: "The run was cancelled before the engine started." });
      return;
    }
    const child = spawn(setup.java, [...PRODUCTION_FLAGS, "-p", setup.jar, "-m", ENGINE_MODULE, ...commandArgs], {
      cwd: folder,
      env,
      stdio: ["ignore", "pipe", "pipe"],
    });
    const out: Buffer[] = [];
    let outBytes = 0;
    const err: Buffer[] = [];
    let errBytes = 0;
    let stopped: string | null = null;
    let settled = false;
    const stop = (reason: string): void => {
      if (stopped === null) {
        stopped = reason;
        child.kill("SIGKILL");
      }
    };
    const timer = setTimeout(() => stop(`The engine was still running after ${killMs / 1000} s, so the runner stopped it.`), killMs);
    const onAbort = (): void => stop("The run was cancelled.");
    signal?.addEventListener("abort", onAbort, { once: true });
    child.stdout.on("data", (chunk: Buffer) => {
      outBytes += chunk.length;
      if (outBytes > MAX_ENVELOPE_BYTES + 1) {
        stop(`The engine wrote more than ${MAX_ENVELOPE_BYTES} bytes, so the runner stopped it.`);
        return;
      }
      out.push(chunk);
    });
    child.stderr.on("data", (chunk: Buffer) => {
      if (errBytes < STDERR_KEEP_BYTES) {
        err.push(chunk);
        errBytes += chunk.length;
      }
    });
    const finish = (code: number | null, exitSignal: string | null): void => {
      if (settled) {
        return;
      }
      settled = true;
      clearTimeout(timer);
      signal?.removeEventListener("abort", onAbort);
      const stderr = Buffer.concat(err).toString("utf8");
      resolve({
        code,
        signal: exitSignal,
        stdout: Buffer.concat(out).toString("utf8"),
        // The marker is the one stderr fact the runner reads (AGENTS.md §5.2); the rest of stderr decides nothing.
        markerSeen: stderr.split("\n").some((line) => line === PLAYER_CODE_MARKER),
        stopped,
      });
    };
    child.on("error", (error: NodeJS.ErrnoException) => {
      if (stopped === null) {
        stopped = `The engine could not start (${error.code ?? error.message}).`;
      }
      finish(null, null);
    });
    child.on("close", (code, exitSignal) => finish(code, exitSignal));
  });
}
