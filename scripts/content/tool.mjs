// The content tool's Node half (M1 step 5a), shared by content:lint and content:verify: it builds the engine,
// compiles engine/tools/ (farmbots.tools.ContentTool, never part of the jar) against the jar, writes a plan
// from the loaded content and runs the tool in a JVM, reading the JSON lines it prints (one record per line:
// see engine/tools/farmbots/tools/ToolReport.java).

import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { JAVAC_HEAP, addExports, buildEngine } from "../engine-build.mjs";
import { pinnedEnv, resolveJava17 } from "../java-env.mjs";
import { ENGINE_RELEASE, listJavaSources } from "../lib/engine-hash.mjs";
import { contentPass } from "./lib.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const TOOL_MAIN = "farmbots.tools.ContentTool";
// The sandbox's run flags (AGENTS.md §5.2) without -XX:+ExitOnOutOfMemoryError, as engine:test runs the
// engine: a program that runs out of memory is then judged (memory_limit) instead of ending the tool.
export const TOOL_JVM_FLAGS = ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m"];
// javac -Xlint:all can print a lot; spawnSync's 1 MB default would cut it off with ENOBUFS.
const MAX_JAVAC_OUTPUT_BYTES = 64 * 1024 * 1024;

/** The objectives the options select, in curriculum order: all of them, or those named by --objective or on an --island. */
export function selectObjectives(content, { objectives = [], islands = [] } = {}) {
  const known = new Set(content.objectives.map((objective) => objective.id));
  const islandIds = new Set(content.islands.map((island) => island.id));
  const unknown = [
    ...objectives.filter((id) => !known.has(id)).map((id) => `no objective ${id}`),
    ...islands.filter((id) => !islandIds.has(id)).map((id) => `no island ${id}`),
  ];
  if (unknown.length > 0) throw new Error(unknown.join("; "));
  if (objectives.length === 0 && islands.length === 0) return content.objectives;
  return content.objectives.filter((objective) => objectives.includes(objective.id) || islands.includes(objective.island));
}

function program(name, role, expect, files) {
  return { name, role, expect, files: files.map((file) => ({ name: file.name, content: file.content })) };
}

/** One objective's part of the plan: its solution, starter, variants and fakes, each with what it must do. */
export function objectivePlan(objective) {
  const { spec } = objective;
  const fakeFiles = new Map(objective.fakes.map((fake) => [fake.name, fake.files]));
  return {
    id: objective.id,
    wrapper: spec.wrapper,
    programs: [
      program("solution", "solution", "pass", objective.solution),
      program("starter", "starter", spec.starter.fails, objective.starter),
      ...objective.variants.map((variant) => program(`variants/${variant.name}`, "variant", "pass", variant.files)),
      ...spec.fakes.map((fake) => program(`fakes/${fake.name}`, "fake", fake.fails, fakeFiles.get(fake.name) ?? [])),
    ],
  };
}

/**
 * One step's part of the plan: the program the player first sees (given), its variants and its fakes, each as the
 * whole program a player would submit (markers stripped). The reference is not in the plan: the engine's StepIndex
 * holds it, and the tool judges the engine's own copy.
 */
export function stepPlan(step) {
  const files = (list) => list.map((file) => ({ name: file.name, content: file.text }));
  // step.json's fakes[].fails (matches-goal, compile, too-long or gate) says how the fake must fail; absent: any way.
  const failsOf = new Map((step.spec.fakes ?? []).map((fake) => [fake.name, fake.fails ?? null]));
  return {
    id: step.id,
    programs: [
      { name: "given", role: "given", files: files(step.scaffold.files) },
      ...step.variants.map((variant) => ({ name: `variants/${variant.name}`, role: "variant", files: files(variant.files) })),
      ...step.fakes.map((fake) => ({ name: `fakes/${fake.name}`, role: "fake", files: files(fake.files), fails: failsOf.get(fake.name) ?? null })),
    ],
  };
}

/** The tool's plan for these objectives (and lesson steps) in a content pass (see engine/tools/farmbots/tools/Plan.java). */
export function buildPlan(objectives, { seeds, otherSeeds, jvmSeeds }, pass, steps = []) {
  return { pass: contentPass(pass), seeds, otherSeeds, jvmSeeds, objectives: objectives.map(objectivePlan), steps: steps.map(stepPlan) };
}

export function writePlan(file, plan) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, `${JSON.stringify(plan)}\n`);
}

/** The tool's stdout as records, one JSON object per line; a line that is not one throws (the tool prints nothing else). */
export function parseRecord(line) {
  let record;
  try {
    record = JSON.parse(line);
  } catch {
    throw new Error(`content tool: not a JSON line: ${line.slice(0, 200)}`);
  }
  if (record === null || typeof record !== "object" || typeof record.kind !== "string") {
    throw new Error(`content tool: a line without a kind: ${line.slice(0, 200)}`);
  }
  return record;
}

/** "first-sprout fakes/two-tiles: message": a problem record as the scripts print it. */
export function renderProblem(record) {
  return `${record.objective}${record.program === null ? "" : ` ${record.program}`}: ${record.message}`;
}

/**
 * Builds the engine (which runs content:gen) and compiles engine/tools/ against the jar into
 * build/content-tool/classes. Returns what runTool needs. Throws when the JDK, the build or javac fails.
 */
export function prepareTool({ root = ROOT, env = process.env } = {}) {
  const started = performance.now();
  const javaHome = resolveJava17({ env });
  const toolEnv = pinnedEnv(javaHome, env);
  const built = buildEngine({ root, env });
  const classes = join(root, "build", "content-tool", "classes");
  rmSync(classes, { recursive: true, force: true });
  mkdirSync(classes, { recursive: true });
  const toolsRoot = join(root, "engine", "tools");
  const sources = listJavaSources(toolsRoot).map((file) => join(toolsRoot, file));
  const compile = spawnSync(
    join(javaHome, "bin", "javac"),
    [JAVAC_HEAP, "--release", ENGINE_RELEASE, "-encoding", "UTF-8", "-Xlint:all", "-Werror", "-proc:none", "-d", classes, ...moduleFlags(root, built.jar), ...sources],
    { env: toolEnv, encoding: "utf8", maxBuffer: MAX_JAVAC_OUTPUT_BYTES },
  );
  if (compile.error) throw new Error(`content tool: javac failed to start: ${compile.error.message}`);
  if (compile.status !== 0) throw new Error(`content tool: javac failed on engine/tools (exit ${compile.status})\n${compile.stdout}${compile.stderr}`);
  return { root, javaHome, toolEnv, jar: built.jar, engineHash: built.engineHash, classes, millis: Math.round(performance.now() - started) };
}

/** The module flags the tool needs: the jar on the module path and every internal engine package exported to it. */
export function moduleFlags(root, jar) {
  return ["--module-path", jar, "--add-modules", "farmbots", ...addExports(root)];
}

/**
 * Runs the tool in a fresh JVM on a plan file. Each record goes to onRecord as it arrives. Resolves to
 * {code, signal, records, stderr, millis}; jvmArgs go before the class path (another host locale, say).
 */
export function runTool(tool, mode, planFile, { jvmArgs = [], onRecord = () => {} } = {}) {
  const started = performance.now();
  const child = spawn(
    join(tool.javaHome, "bin", "java"),
    [...TOOL_JVM_FLAGS, ...jvmArgs, ...moduleFlags(tool.root, tool.jar), "-cp", tool.classes, TOOL_MAIN, mode, planFile],
    { env: tool.toolEnv, stdio: ["ignore", "pipe", "pipe"] },
  );
  const records = [];
  let stderr = "";
  let lineError;
  child.stderr.setEncoding("utf8");
  child.stderr.on("data", (chunk) => {
    stderr += chunk;
  });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity });
  lines.on("line", (line) => {
    if (line.length === 0 || lineError) return;
    try {
      const record = parseRecord(line);
      records.push(record);
      onRecord(record);
    } catch (error) {
      lineError = error;
    }
  });
  return new Promise((resolvePromise, reject) => {
    child.on("error", (error) => reject(new Error(`content tool: java failed to start: ${error.message}`)));
    child.on("close", (code, signal) => {
      if (lineError) reject(lineError);
      else resolvePromise({ code, signal, records, stderr, millis: Math.round(performance.now() - started) });
    });
  });
}

/** A run that did not reach the tool's end: why, for the error message ("exit 2: <stderr>"). */
export function toolFailure(result) {
  if (result.code === 0 && result.records.some((record) => record.kind === "done")) return null;
  const how = result.signal ? `killed by ${result.signal}` : `exit ${result.code}`;
  return `the content tool ended early (${how})${result.stderr.trim() ? `: ${result.stderr.trim()}` : ""}`;
}

/** Reads repeatable --objective and --island options and the given numeric options; unknown arguments throw. */
export function parseArgs(argv, numeric = {}) {
  const options = { objectives: [], islands: [], ...numeric };
  for (let i = 0; i < argv.length; i++) {
    const flag = argv[i];
    const value = argv[i + 1];
    if ((flag === "--objective" || flag === "--island") && value !== undefined) {
      options[flag === "--objective" ? "objectives" : "islands"].push(value);
      i++;
    } else if (flag.startsWith("--") && Object.hasOwn(numeric, toKey(flag)) && /^\d+$/.test(value ?? "")) {
      options[toKey(flag)] = Number(value);
      i++;
    } else {
      throw new Error(`unknown or incomplete argument ${flag}`);
    }
  }
  return options;
}

/** "--other-seeds" -> "otherSeeds". */
function toKey(flag) {
  return flag.slice(2).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase());
}
