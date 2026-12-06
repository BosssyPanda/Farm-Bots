import type { JavaRunner } from "./index";
import type { ObjectiveCatalog, RunRequest, RunResponse } from "../types";
import { execFile } from "node:child_process";
import { existsSync, readdirSync, statSync } from "node:fs";
import { mkdtemp, readdir, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { readEngineFiles, readSampleStrategy } from "./engineFiles";
import { precheckStrategyCode } from "./precheck";
import { compileFailure, parseRunnerJson, runtimeFailure } from "./response";
import { encodeFarmState } from "./stateCodec";

const execFileAsync = promisify(execFile);
const RUN_TIMEOUT_MS = 10_000;
const COMPILE_TIMEOUT_MS = 8_000;
const ENGINE_DIR = path.join(process.cwd(), "engine");

// The engine compiles once into a cached classes dir (keyed on engine source
// mtimes). Each run then compiles ONLY the player's Strategy.java against that
// cache and runs — so a warm run is just one small compile + java (sub-second),
// instead of recompiling ~30 engine files every time.
let engineCache: { dir: string; sig: string } | null = null;
let resolvedTools: { javac: string; java: string } | null = null;

export class LocalRunner implements JavaRunner {
  async run(req: RunRequest): Promise<RunResponse> {
    const precheck = precheckStrategyCode(req.code);
    if (!precheck.ok) return compileFailure(precheck.message);

    const tools = resolveJavaTools();
    const engine = await ensureEngineClasses(tools);
    if (!engine.ok) return runtimeFailure(engine.message, false);

    const runDir = await mkdtemp(path.join(tmpdir(), "farm-bots-run-"));
    try {
      await writeFile(path.join(runDir, "Strategy.java"), req.code, "utf8");
      await writeFile(path.join(runDir, "state.txt"), encodeFarmState(req.farmState), "utf8");

      const compile = await runProcess(tools.javac, ["-cp", engine.dir, "-d", runDir, "Strategy.java"], runDir, COMPILE_TIMEOUT_MS);
      if (compile.notFound) return runtimeFailure(NO_JDK_MESSAGE, false);
      if (compile.code !== 0) return compileFailure(beginnerCompileMessage(compile.stderr || compile.stdout));

      // runDir first so the player's Strategy.class shadows the cached stub.
      const cp = `${runDir}${path.delimiter}${engine.dir}`;
      const run = await runProcess(tools.java, ["-cp", cp, "Runner", "--state", "state.txt"], runDir, RUN_TIMEOUT_MS);
      if (run.notFound) return runtimeFailure(NO_JDK_MESSAGE, false);
      if (run.timedOut) {
        return runtimeFailure("Your code kept running without spending ticks. Add a drone action or a condition so the run can finish safely.");
      }
      const parsed = parseRunnerJson(run.stdout);
      if (!parsed.ok) return runtimeFailure(parsed.message);
      return {
        ok: !parsed.value.runtimeError && run.code === 0,
        compiled: true,
        compileErrors: "",
        ...parsed.value,
        runtimeError: parsed.value.runtimeError || (run.stderr ? beginnerRuntimeMessage(run.stderr) : ""),
      };
    } finally {
      await rm(runDir, { recursive: true, force: true });
    }
  }

  async catalog(): Promise<ObjectiveCatalog> {
    const tools = resolveJavaTools();
    const engine = await ensureEngineClasses(tools);
    if (!engine.ok) throw new Error(engine.message);
    const run = await runProcess(tools.java, ["-cp", engine.dir, "Runner", "--catalog"], engine.dir, RUN_TIMEOUT_MS);
    if (run.code !== 0) throw new Error(run.stderr || run.stdout || "Catalog run failed.");
    return JSON.parse(run.stdout.trim()) as ObjectiveCatalog;
  }
}

const NO_JDK_MESSAGE =
  "Java isn't installed or visible to the dev server, so code can't run locally. Install a JDK (e.g. Temurin/Corretto) or set JAVA_HOME, then restart the dev server.";

// Resolve the javac/java binaries: prefer JAVA_HOME, then any installed macOS
// JDK, then fall back to the PATH name (which works if the JDK is on PATH).
function resolveJavaTools(): { javac: string; java: string } {
  if (resolvedTools) return resolvedTools;
  const binDirs: string[] = [];
  if (process.env.JAVA_HOME) binDirs.push(path.join(process.env.JAVA_HOME, "bin"));
  const jvmRoot = "/Library/Java/JavaVirtualMachines";
  try {
    for (const dir of readdirSync(jvmRoot)) binDirs.push(path.join(jvmRoot, dir, "Contents", "Home", "bin"));
  } catch {
    /* not macOS or none installed */
  }
  const find = (bin: string): string => {
    for (const d of binDirs) {
      const p = path.join(d, bin);
      try {
        if (existsSync(p) && statSync(p).isFile()) return p;
      } catch {
        /* ignore */
      }
    }
    return bin; // rely on PATH
  };
  resolvedTools = { javac: find("javac"), java: find("java") };
  return resolvedTools;
}

async function engineSignature(): Promise<string> {
  const names = (await readdir(ENGINE_DIR)).filter((n) => n.endsWith(".java")).sort();
  const parts: string[] = [];
  for (const name of names) {
    const s = await stat(path.join(ENGINE_DIR, name));
    parts.push(`${name}:${s.size}:${Math.round(s.mtimeMs)}`);
  }
  return parts.join("|");
}

async function ensureEngineClasses(tools: { javac: string }): Promise<{ ok: true; dir: string } | { ok: false; message: string }> {
  const sig = await engineSignature();
  if (engineCache && engineCache.sig === sig && existsSync(engineCache.dir)) {
    return { ok: true, dir: engineCache.dir };
  }
  // Compile the engine WITH the sample Strategy so Runner's `new Strategy()`
  // resolves; per-run the player's Strategy.class shadows this stub at runtime.
  const dir = await mkdtemp(path.join(tmpdir(), "farm-bots-engine-"));
  const files = await readEngineFiles(await readSampleStrategy());
  await Promise.all(files.map((f) => writeFile(path.join(dir, f.path), f.content)));
  const javaSrc = files.map((f) => f.path).filter((f) => f.endsWith(".java"));
  const compile = await runProcess(tools.javac, ["-d", dir, ...javaSrc], dir, COMPILE_TIMEOUT_MS);
  if (compile.notFound) return { ok: false, message: NO_JDK_MESSAGE };
  if (compile.code !== 0) return { ok: false, message: `The Java engine failed to compile locally: ${compile.stderr || compile.stdout}` };
  engineCache = { dir, sig };
  return { ok: true, dir };
}

async function runProcess(cmd: string, args: string[], cwd: string, timeout: number) {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { cwd, timeout, maxBuffer: 1024 * 1024 });
    return { code: 0, stdout, stderr, timedOut: false, notFound: false };
  } catch (error) {
    const e = error as { code?: number | string; stdout?: string; stderr?: string; killed?: boolean; signal?: string };
    return {
      code: typeof e.code === "number" ? e.code : 1,
      stdout: e.stdout ?? "",
      stderr: e.stderr ?? "",
      timedOut: e.killed || e.signal === "SIGTERM",
      notFound: e.code === "ENOENT",
    };
  }
}

function beginnerCompileMessage(stderr: string): string {
  return stderr.replace(/Strategy\.java:/g, "Strategy.java line ");
}

function beginnerRuntimeMessage(stderr: string): string {
  return stderr.trim() || "Your code stopped with a runtime error.";
}
