#!/usr/bin/env node
// Runs the engine's Java tests (M1 step 2): builds farmbots.jar, compiles engine/test/** and the content
// tool (engine/tools/**, M1 step 5a) against it with test-only --add-exports, runs
// farmbots.test.AllTests and exits 1 on any FAIL.
//
// Usage: npm run engine:test [-- --coverage | -- --only TestClass[,TestClass...]]
// --coverage runs the tests under the JaCoCo agent (scripts/lib/jacoco.mjs, blueprint D6), writes
// build/farmbots/jacoco.csv and the HTML report in coverage/engine/, prints line coverage per
// package and exits 1 when any engine package is below 80%.
// --only runs just the named test classes of AllTests (M1 step 5a fix round 1), so a session can iterate
// without the timing-bound classes; it cannot go with --coverage, which needs every class.
//
// The --add-exports flags exist only here and in the content tool: the tests live in the unnamed module
// and need the engine's internal packages. The test JVM also gets --add-opens for every engine package,
// so EngineRulesTests can read private static fields when it checks for mutable static state. Exports,
// opens and coverage cover every package of engine/src (enginePackages), so a new package needs no list
// here. Production runs the jar with none of these flags, and tests/engine/engine-run.test.mjs checks the
// real jar that way. The tests read the real content (farmbots.content.root) and the plan content:verify
// would write for it with 2 seeds (farmbots.content.plan).

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { CONTENT_PASS, loadContent } from "./content/lib.mjs";
import { buildPlan, writePlan } from "./content/tool.mjs";
import { API_PACKAGE, JAVAC_HEAP, buildEngine, enginePackages } from "./engine-build.mjs";
import { JavaToolchainError, pinnedEnv, resolveJava17 } from "./java-env.mjs";
import { ensureJacoco } from "./lib/jacoco.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const TEST_MAIN = "farmbots.test.AllTests";
/** Every package of the farmbots module (engine/src), sorted. */
export const ENGINE_PACKAGES = enginePackages(ROOT);
// The module exports farmbots.api itself.
export const TEST_EXPORTS = ENGINE_PACKAGES.filter((pkg) => pkg !== API_PACKAGE);
// Opened to the test JVM only (javac has no --add-opens).
export const TEST_OPENS = ENGINE_PACKAGES;
export const COVERAGE_PACKAGES = ENGINE_PACKAGES;
export const COVERAGE_TARGET = 0.8;
/** The real content's plan for the tests: every program of every objective, on 2 seeds, 1 of them for the JVM check. */
export const TEST_PLAN_SEEDS = { seeds: 2, otherSeeds: 2, jvmSeeds: 1 };
// The sandbox's run flags (AGENTS.md §5.2) without -XX:+ExitOnOutOfMemoryError, so that the
// in-process memory_limit test can observe the error instead of the JVM exiting.
const TEST_JVM_FLAGS = ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m"];
const MAX_TOOL_OUTPUT_BYTES = 64 * 1024 * 1024;
const CSV_LINE_MISSED = "LINE_MISSED";
const CSV_LINE_COVERED = "LINE_COVERED";
/** AllTests' option for a subset of test classes (engine/test/farmbots/test/AllTests.java). */
const ONLY = "--only";
const TEST_CLASSES = /^[A-Z]\w*(,[A-Z]\w*)*$/;
const USAGE = "usage: engine-test.mjs [--coverage | --only TestClass[,TestClass...]]";

/** The script's options: --coverage, and --only with test class names joined by commas. Throws for anything else. */
export function parseEngineTestArgs(argv) {
  let coverage = false;
  let only = [];
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--coverage") {
      coverage = true;
    } else if (arg === ONLY) {
      const value = argv[++i];
      if (value === undefined || !TEST_CLASSES.test(value)) {
        throw new Error(`${ONLY} needs test class names joined by commas, such as ${ONLY} BudgetTests,GateTests`);
      }
      only = [...only, ...value.split(",")];
    } else {
      throw new Error(`unknown argument ${arg}`);
    }
  }
  if (coverage && only.length > 0) throw new Error(`--coverage needs every test class, so it cannot go with ${ONLY}`);
  return { coverage, only };
}

/** Line counters per package from a JaCoCo CSV report: { pkg: { missed, covered, ratio } }. */
export function lineCoverage(csv) {
  const [header, ...rows] = csv.trim().split(/\r?\n/);
  const columns = header.split(",");
  const pkg = columns.indexOf("PACKAGE");
  const missed = columns.indexOf(CSV_LINE_MISSED);
  const covered = columns.indexOf(CSV_LINE_COVERED);
  if (pkg < 0 || missed < 0 || covered < 0) {
    throw new Error(`engine-test: not a JaCoCo CSV report (needs PACKAGE, ${CSV_LINE_MISSED} and ${CSV_LINE_COVERED})`);
  }
  const totals = {};
  for (const row of rows) {
    const cells = row.split(",");
    const entry = (totals[cells[pkg]] ??= { missed: 0, covered: 0 });
    entry.missed += Number(cells[missed]);
    entry.covered += Number(cells[covered]);
  }
  for (const entry of Object.values(totals)) entry.ratio = entry.covered / (entry.missed + entry.covered);
  return totals;
}

/** One message per package below the target or without data; an empty list means the target is met. */
export function checkCoverage(coverage, packages = COVERAGE_PACKAGES, target = COVERAGE_TARGET) {
  const failures = [];
  for (const name of packages) {
    const entry = coverage[name];
    if (!entry) failures.push(`${name}: no coverage data`);
    else if (entry.ratio < target) {
      failures.push(`${name}: ${(entry.ratio * 100).toFixed(1)}% of lines covered, below ${Math.round(target * 100)}%`);
    }
  }
  return failures;
}

/** Reads AllTests' PASS/FAIL lines. A run passes only with exit 0, no FAIL line and at least one PASS line. */
export function summarizeRun({ status, stdout }) {
  const lines = stdout.split("\n");
  const passed = lines.filter((line) => line.startsWith("PASS ")).length;
  const failed = lines.filter((line) => line.startsWith("FAIL ")).length;
  return { passed, failed, ok: status === 0 && failed === 0 && passed > 0 };
}

function javaSources(dir) {
  const files = [];
  const walk = (current) => {
    for (const entry of readdirSync(current, { withFileTypes: true })) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.isFile() && entry.name.endsWith(".java")) files.push(full);
    }
  };
  walk(dir);
  return files.sort();
}

function run(command, args, env) {
  const result = spawnSync(command, args, { env, encoding: "utf8", maxBuffer: MAX_TOOL_OUTPUT_BYTES });
  if (result.error) throw new Error(`engine-test: ${command} failed to start: ${result.error.message}`);
  return result;
}

function moduleFlags(jar) {
  const exports = TEST_EXPORTS.flatMap((pkg) => ["--add-exports", `farmbots/${pkg}=ALL-UNNAMED`]);
  return ["--module-path", jar, "--add-modules", "farmbots", ...exports];
}

function openFlags() {
  return TEST_OPENS.flatMap((pkg) => ["--add-opens", `farmbots/${pkg}=ALL-UNNAMED`]);
}

function report(lines, stdio) {
  if (stdio === "inherit" && lines) process.stdout.write(lines);
}

/**
 * Builds the engine into outDir, compiles the tests under testRoot into outDir/test-classes and runs
 * them: every test class, or only those named in `only`. Returns { exitCode, summary, coverage, error }
 * and never throws for a failing build or test. stdio "inherit" echoes the test output; "pipe" keeps it
 * quiet (the output is in `output`).
 */
export async function engineTest({
  root = ROOT,
  testRoot = join(root, "engine", "test"),
  toolsRoot = join(root, "engine", "tools"),
  outDir = join(root, "build", "farmbots"),
  htmlDir = join(root, "coverage", "engine"),
  coverage = false,
  only = [],
  stdio = "inherit",
  env = process.env,
} = {}) {
  try {
    if (coverage && only.length > 0) throw new Error(`engine-test: --coverage needs every test class, so it cannot go with ${ONLY}`);
    const javaHome = resolveJava17({ env });
    const toolEnv = pinnedEnv(javaHome, env);
    const { jar } = buildEngine({ root, outDir, env });
    const sources = existsSync(testRoot) ? javaSources(testRoot) : [];
    if (sources.length === 0) throw new Error(`engine-test: no .java test sources under ${testRoot}`);
    const tools = existsSync(toolsRoot) ? javaSources(toolsRoot) : [];

    const testClasses = join(outDir, "test-classes");
    rmSync(testClasses, { recursive: true, force: true });
    mkdirSync(testClasses, { recursive: true });
    const compile = run(
      join(javaHome, "bin", "javac"),
      [JAVAC_HEAP, "--release", "17", "-encoding", "UTF-8", "-Xlint:all", "-Werror", "-proc:none", "-d", testClasses, ...moduleFlags(jar), ...sources, ...tools],
      toolEnv,
    );
    if (compile.status !== 0) {
      throw new Error(`engine-test: javac failed on the tests (exit ${compile.status})\n${compile.stdout}${compile.stderr}`);
    }

    let agent;
    let cli;
    const exec = join(outDir, "jacoco.exec");
    if (coverage) {
      ({ agent, cli } = await ensureJacoco({ root }));
      rmSync(exec, { force: true });
    }
    const agentFlags = coverage ? [`-javaagent:${agent}=destfile=${exec},append=false`] : [];
    // buildEngine ran content:gen, so the content loads without errors here.
    const plan = join(outDir, "content-plan.json");
    writePlan(plan, buildPlan(loadContent(root).objectives, TEST_PLAN_SEEDS, CONTENT_PASS));
    // farmbots.test.root tells the tests where their data lives (the Gate corpus under farmbots/corpus);
    // farmbots.content.root and farmbots.content.plan point at the real content and its plan.
    const dataFlags = [`-Dfarmbots.test.root=${testRoot}`, `-Dfarmbots.content.root=${join(root, "content")}`, `-Dfarmbots.content.plan=${plan}`];
    const selection = only.length > 0 ? [ONLY, only.join(",")] : [];
    const tests = run(
      join(javaHome, "bin", "java"),
      [...TEST_JVM_FLAGS, ...agentFlags, ...moduleFlags(jar), ...openFlags(), ...dataFlags, "-cp", testClasses, TEST_MAIN, ...selection],
      toolEnv,
    );
    const output = `${tests.stdout}${tests.stderr}`;
    report(output, stdio);
    const summary = summarizeRun({ status: tests.status, stdout: tests.stdout });
    const result = { exitCode: summary.ok ? 0 : 1, summary, output };
    const subset = only.length > 0 ? `; only ${only.join(", ")}` : "";
    report(`engine-test: ${summary.passed} passed, ${summary.failed} failed (java exit ${tests.status}${subset})\n`, stdio);
    if (!coverage) return result;

    const csv = join(outDir, "jacoco.csv");
    const reportRun = run(
      join(javaHome, "bin", "java"),
      ["-jar", cli, "report", exec, "--classfiles", join(outDir, "classes"), "--sourcefiles", join(root, "engine", "src"), "--csv", csv, "--html", htmlDir],
      toolEnv,
    );
    if (reportRun.status !== 0) throw new Error(`engine-test: JaCoCo report failed\n${reportRun.stdout}${reportRun.stderr}`);
    result.coverage = lineCoverage(readFileSync(csv, "utf8"));
    const width = Math.max(...Object.keys(result.coverage).map((name) => name.length));
    const rows = Object.entries(result.coverage)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, entry]) => `  ${name.padEnd(width)} ${(entry.ratio * 100).toFixed(1).padStart(5)}%  (${entry.covered}/${entry.covered + entry.missed} lines)`);
    report(`engine-test: line coverage (target ${COVERAGE_TARGET * 100}% on ${COVERAGE_PACKAGES.join(", ")})\n${rows.join("\n")}\n`, stdio);
    const failures = checkCoverage(result.coverage);
    if (failures.length > 0) {
      result.exitCode = 1;
      result.error = `engine-test: coverage below target:\n  ${failures.join("\n  ")}`;
    }
    return result;
  } catch (error) {
    const message = error instanceof JavaToolchainError ? `engine-test: ${error.message}` : error.message;
    return { exitCode: 1, summary: null, error: message };
  }
}

async function main(argv) {
  let options;
  try {
    options = parseEngineTestArgs(argv);
  } catch (error) {
    console.error(`engine-test: ${error.message}; ${USAGE}`);
    process.exit(1);
  }
  const result = await engineTest(options);
  if (result.error) console.error(result.error);
  process.exit(result.exitCode);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
