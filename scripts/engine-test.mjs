#!/usr/bin/env node
// Runs the engine's Java tests (M1 step 2): builds farmbots.jar, compiles engine/test/** against it
// with test-only --add-exports, runs farmbots.test.AllTests and exits 1 on any FAIL.
//
// Usage: npm run engine:test [-- --coverage]
// --coverage runs the tests under the JaCoCo agent (scripts/lib/jacoco.mjs, blueprint D6), writes
// build/farmbots/jacoco.csv and the HTML report in coverage/engine/, prints line coverage per
// package and exits 1 when farmbots.core, farmbots.verify, farmbots.cli or farmbots.harness is below 80%.
//
// The --add-exports flags exist only here: the tests live in the unnamed module and need the
// engine's internal packages. The test JVM also gets --add-opens for every engine package, so
// EngineRulesTests can read private static fields when it checks for mutable static state.
// Production runs the jar with none of these flags, and tests/engine/engine-run.test.mjs checks the
// real jar that way.

import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildEngine } from "./engine-build.mjs";
import { JavaToolchainError, pinnedEnv, resolveJava17 } from "./java-env.mjs";
import { ensureJacoco } from "./lib/jacoco.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const TEST_MAIN = "farmbots.test.AllTests";
export const TEST_EXPORTS = ["farmbots.core", "farmbots.verify", "farmbots.cli", "farmbots.harness"];
// Opened to the test JVM only (javac has no --add-opens).
export const TEST_OPENS = ["farmbots.api", "farmbots.core", "farmbots.verify", "farmbots.cli", "farmbots.harness"];
export const COVERAGE_PACKAGES = ["farmbots.core", "farmbots.verify", "farmbots.cli", "farmbots.harness"];
export const COVERAGE_TARGET = 0.8;
// The sandbox's run flags (AGENTS.md §5.2) without -XX:+ExitOnOutOfMemoryError, so that the
// in-process memory_limit test can observe the error instead of the JVM exiting.
const TEST_JVM_FLAGS = ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m"];
const MAX_TOOL_OUTPUT_BYTES = 64 * 1024 * 1024;
const CSV_LINE_MISSED = "LINE_MISSED";
const CSV_LINE_COVERED = "LINE_COVERED";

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
 * them. Returns { exitCode, summary, coverage, error } and never throws for a failing build or test.
 * stdio "inherit" echoes the test output; "pipe" keeps it quiet (the output is in `output`).
 */
export async function engineTest({
  root = ROOT,
  testRoot = join(root, "engine", "test"),
  outDir = join(root, "build", "farmbots"),
  htmlDir = join(root, "coverage", "engine"),
  coverage = false,
  stdio = "inherit",
  env = process.env,
} = {}) {
  try {
    const javaHome = resolveJava17({ env });
    const toolEnv = pinnedEnv(javaHome, env);
    const { jar } = buildEngine({ root, outDir, env });
    const sources = existsSync(testRoot) ? javaSources(testRoot) : [];
    if (sources.length === 0) throw new Error(`engine-test: no .java test sources under ${testRoot}`);

    const testClasses = join(outDir, "test-classes");
    rmSync(testClasses, { recursive: true, force: true });
    mkdirSync(testClasses, { recursive: true });
    const compile = run(
      join(javaHome, "bin", "javac"),
      ["--release", "17", "-encoding", "UTF-8", "-Xlint:all", "-Werror", "-proc:none", "-d", testClasses, ...moduleFlags(jar), ...sources],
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
    const tests = run(
      join(javaHome, "bin", "java"),
      // farmbots.test.root tells the tests where their data lives (the Gate corpus under farmbots/corpus).
      [...TEST_JVM_FLAGS, ...agentFlags, ...moduleFlags(jar), ...openFlags(), `-Dfarmbots.test.root=${testRoot}`, "-cp", testClasses, TEST_MAIN],
      toolEnv,
    );
    const output = `${tests.stdout}${tests.stderr}`;
    report(output, stdio);
    const summary = summarizeRun({ status: tests.status, stdout: tests.stdout });
    const result = { exitCode: summary.ok ? 0 : 1, summary, output };
    report(`engine-test: ${summary.passed} passed, ${summary.failed} failed (java exit ${tests.status})\n`, stdio);
    if (!coverage) return result;

    const csv = join(outDir, "jacoco.csv");
    const reportRun = run(
      join(javaHome, "bin", "java"),
      ["-jar", cli, "report", exec, "--classfiles", join(outDir, "classes"), "--sourcefiles", join(root, "engine", "src"), "--csv", csv, "--html", htmlDir],
      toolEnv,
    );
    if (reportRun.status !== 0) throw new Error(`engine-test: JaCoCo report failed\n${reportRun.stdout}${reportRun.stderr}`);
    result.coverage = lineCoverage(readFileSync(csv, "utf8"));
    const rows = Object.entries(result.coverage)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, entry]) => `  ${name.padEnd(18)} ${(entry.ratio * 100).toFixed(1).padStart(5)}%  (${entry.covered}/${entry.covered + entry.missed} lines)`);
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
  const unknown = argv.filter((arg) => arg !== "--coverage");
  if (unknown.length > 0) {
    console.error(`engine-test: unknown argument ${unknown[0]}; usage: engine-test.mjs [--coverage]`);
    process.exit(1);
  }
  const result = await engineTest({ coverage: argv.includes("--coverage") });
  if (result.error) console.error(result.error);
  process.exit(result.exitCode);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await main(process.argv.slice(2));
}
