#!/usr/bin/env node
// Spike S3 (M1 step 0): JDI line stepping. Local driver.
//
// Pass (locked plan): 20,000 line steps with locals in <= 3 s p95 on 1 vCPU; 10 golden programs exact.
//
// Usage (from the repo root or this folder):
//   node spikes/s3-jdi/s3.mjs build                 compile src/ into build/s3-spike.jar (JDK 17 pin)
//   node spikes/s3-jdi/s3.mjs golden [--only g05]   record each golden program in both read modes,
//                                                   require identical bytes, compare with expected.txt
//   node spikes/s3-jdi/s3.mjs local [--samples 30] [--warmups 2] [--ns 5000,10000,20000] [--label name] [-- <recorder options>]
//                                                   cold runs, interleaved by N, into results-local.json
//                                                   (with --label: build/results-local-<label>.json, for A/B runs)
//   node spikes/s3-jdi/s3.mjs modes [--samples 5] [--warmups 1] [--ns 20000]
//                                                   read modes lazy/all/frames/none at one N, interleaved,
//                                                   into results-local-modes.json
//   node spikes/s3-jdi/s3.mjs render <recording.json>   print a recording as a trace table
//   node spikes/s3-jdi/s3.mjs report                aggregate results-local.json, results-sandbox-*.json and
//                                                   golden-results.json into results.json
//
// Every JVM gets the plan's run flags, -Xmx384m included (this 8 GB host swaps).

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { renderTable } from "./trace.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const BUILD = join(HERE, "build");
const JAR = join(BUILD, "s3-spike.jar");
const GOLDEN = join(HERE, "golden");
const RUN_FLAGS = ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m", "-XX:+ExitOnOutOfMemoryError"];
const PASS_P95_MS = 3_000;
const ENVELOPE_CAP_BYTES = 2 * 1024 * 1024;

async function javaHome() {
  const pin = join(HERE, "..", "..", "scripts", "java-env.mjs");
  const { resolveJava17 } = await import(pathToFileURL(pin).href);
  return resolveJava17();
}

function runOrThrow(cmd, args) {
  const result = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.error) throw new Error(`could not start ${cmd}: ${result.error.message}`);
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(" ")} exited ${result.status}\n${result.stdout}${result.stderr}`);
  return result;
}

function build(home) {
  const classes = join(BUILD, "classes");
  rmSync(classes, { recursive: true, force: true });
  mkdirSync(classes, { recursive: true });
  const sources = readdirSync(join(HERE, "src", "s3spike")).map((name) => join(HERE, "src", "s3spike", name));
  runOrThrow(join(home, "bin", "javac"), ["--release", "17", "-Xlint:all", "-Werror", "-d", classes, ...sources]);
  runOrThrow(join(home, "bin", "jar"), ["--create", "--file", JAR, "--main-class", "s3spike.Recorder", "-C", classes, "."]);
  console.log(`built ${relative(process.cwd(), JAR)}`);
}

function epochNanos() {
  return BigInt(Math.round((performance.timeOrigin + performance.now()) * 1e6));
}

/** One recorder JVM; resolves with its summary line and the spawn-to-exit wall time. */
function record(home, args) {
  return new Promise((resolve, reject) => {
    const stdout = [];
    const stderr = [];
    let exitedAt = 0n;
    const t0 = epochNanos();
    const startedAt = process.hrtime.bigint();
    const child = spawn(join(home, "bin", "java"), [...RUN_FLAGS, `-Ds3.t0=${t0}`, "-cp", JAR, "s3spike.Recorder", ...args], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("error", reject);
    child.on("exit", () => {
      exitedAt = process.hrtime.bigint();
    });
    child.on("close", (code) => {
      const lines = Buffer.concat(stdout).toString().trim().split("\n");
      let summary;
      try {
        summary = JSON.parse(lines.at(-1));
      } catch {
        reject(new Error(`recorder ${args.join(" ")} exited ${code} without a summary: ${Buffer.concat(stderr).toString()}`));
        return;
      }
      resolve({ code, summary, spawnToExitMs: Number(exitedAt - startedAt) / 1e6, stderr: Buffer.concat(stderr).toString() });
    });
  });
}

function expectedRows(file) {
  return readFileSync(file, "utf8")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line && !line.startsWith("#"));
}

async function golden(home, only) {
  const dir = join(BUILD, "golden");
  mkdirSync(dir, { recursive: true });
  const programs = readdirSync(GOLDEN).filter((name) => !only || name.startsWith(only)).sort();
  const results = [];
  for (const program of programs) {
    const recordings = {};
    for (const reads of ["lazy", "all"]) {
      const out = join(dir, `${program}.${reads}.json`);
      const { code, summary, stderr } = await record(home, ["golden", join(GOLDEN, program), "--out", out, "--reads", reads]);
      if (code !== 0 || !summary.ok) throw new Error(`${program} (${reads}) failed: ${JSON.stringify(summary)} ${stderr}`);
      recordings[reads] = readFileSync(out);
    }
    const identicalModes = recordings.lazy.equals(recordings.all);
    const actual = renderTable(JSON.parse(recordings.lazy.toString("utf8")));
    writeFileSync(join(dir, `${program}.actual.txt`), `${actual.join("\n")}\n`);
    const expected = expectedRows(join(GOLDEN, program, "expected.txt"));
    const firstDifference = expected.findIndex((row, i) => row !== actual[i]);
    const exact = expected.length === actual.length && firstDifference === -1;
    const at = firstDifference === -1 ? Math.min(expected.length, actual.length) : firstDifference;
    const steps = actual.filter((row) => /^\d/.test(row)).length;
    results.push({
      program,
      exact,
      identicalModes,
      steps,
      recordingBytes: recordings.lazy.length,
      ...(exact ? {} : { firstDifferenceRow: at + 1, expected: expected[at] ?? "(none)", actual: actual[at] ?? "(none)" }),
    });
    console.log(`${program}: ${exact ? "EXACT" : "MISMATCH"} (${steps} steps, modes ${identicalModes ? "identical" : "DIFFER"})`);
    if (!exact) console.log(`  row ${at + 1}\n  expected: ${expected[at] ?? "(none)"}\n  actual:   ${actual[at] ?? "(none)"}`);
  }
  const passed = results.filter((result) => result.exact && result.identicalModes).length;
  writeFileSync(join(HERE, only ? `golden-results-${only}.json` : "golden-results.json"), `${JSON.stringify({ measuredAt: new Date().toISOString(), passed, total: results.length, results }, null, 2)}\n`);
  console.log(`golden: ${passed}/${results.length} exact with identical read modes`);
  return passed === results.length;
}

function percentile(sorted, p) {
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

function summarize(values) {
  const sorted = values.filter((value) => typeof value === "number").sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const round = (value) => Math.round(value * 10) / 10;
  const mean = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
  return { n: sorted.length, min: round(sorted[0]), p50: round(percentile(sorted, 50)), p95: round(percentile(sorted, 95)), max: round(sorted.at(-1)), mean: round(mean) };
}

function swapUsage() {
  try {
    return spawnSync("/usr/sbin/sysctl", ["-n", "vm.swapusage"], { encoding: "utf8" }).stdout.trim();
  } catch {
    return "unknown";
  }
}

async function local(home, { samples, warmups, ns, label, recorderArgs }) {
  const dir = join(BUILD, "rec");
  mkdirSync(dir, { recursive: true });
  const host = { cpu: os.cpus()[0]?.model, cpus: os.cpus().length, memoryGiB: Math.round(os.totalmem() / 2 ** 30), loadAtStart: os.loadavg(), swapAtStart: swapUsage() };
  const runOne = (n) => record(home, ["workload", String(n), "--out", join(dir, `local-${n}.json`), ...recorderArgs]);
  for (let w = 0; w < warmups; w += 1) for (const n of ns) await runOne(n);
  const runs = Object.fromEntries(ns.map((n) => [n, []]));
  for (let round = 1; round <= samples; round += 1) {
    for (const n of ns) {
      const load1m = Math.round(os.loadavg()[0] * 10) / 10;
      try {
        const { code, summary, spawnToExitMs } = await runOne(n);
        // A run the watchdog or cap ended is still a sample of how long the player waits; it is counted and flagged.
        runs[n].push({ ...summary, failed: code !== 0 || !summary.ok, spawnToExitMs: Math.round(spawnToExitMs * 10) / 10, load1m });
      } catch (error) {
        runs[n].push({ failed: true, error: error.message.slice(0, 300), load1m });
      }
    }
    process.stdout.write(`\r  round ${round}/${samples}`);
  }
  process.stdout.write("\n");
  const byN = Object.fromEntries(
    ns.map((n) => {
      const list = runs[n];
      const metric = (name) => summarize(list.map((run) => run[name]));
      const a = metric("a");
      return [n, {
        aProcessMs: a,
        bSteppingMs: metric("b"),
        spawnToExitMs: metric("spawnToExitMs"),
        phasesMs: { jvm: metric("jvm"), compile: metric("compile"), launch: metric("launch"), toFirst: metric("toFirst"), stops: metric("stops"), exitWait: metric("exitWait"), write: metric("write") },
        loopMs: { inWait: metric("inWait"), inStep: metric("inStep"), inResume: metric("inResume") },
        recorderCpuMs: metric("cpuRec"),
        recordingBytes: { raw: [...new Set(list.map((run) => run.raw))], gzip: [...new Set(list.map((run) => run.gz))], underEnvelopeCap: list.every((run) => run.raw <= ENVELOPE_CAP_BYTES) },
        sha256Prefixes: [...new Set(list.map((run) => run.sha))],
        reads: list[0] && { mode: list[0].reads, frames: list[0].rFrames, localCalls: list[0].rLocals, localSlots: list[0].rSlots, arrays: list[0].rArrays, objects: list[0].rObjects },
        failedRuns: list.filter((run) => run.failed).map((run) => ({ end: run.end ?? null, steps: run.steps ?? null, a: run.a ?? null, load1m: run.load1m, error: run.error ?? null })),
        p95WithinBudget: a ? a.p95 <= PASS_P95_MS : null,
      }];
    }),
  );
  const results = {
    spike: "S3 local",
    measuredAt: new Date().toISOString(),
    host: { ...host, loadAtEnd: os.loadavg(), swapAtEnd: swapUsage() },
    method: { samples, warmupsDiscarded: warmups, order: `interleaved ${ns.join(",")} per round`, percentile: "nearest rank", recorderFlags: RUN_FLAGS, recorderArgs },
    byN,
    runs,
  };
  const file = label ? join(BUILD, `results-local-${label}.json`) : join(HERE, "results-local.json"); // labelled runs are scratch A/B
  writeFileSync(file, `${JSON.stringify(results, null, 2)}\n`);
  for (const n of ns) {
    const { aProcessMs: a, bSteppingMs: b } = byN[n];
    console.log(`N=${n}: a p50 ${a.p50} p95 ${a.p95} ms | b p50 ${b.p50} p95 ${b.p95} ms | raw ${byN[n].recordingBytes.raw.join("/")} B`);
  }
  console.log(`wrote ${relative(process.cwd(), file)}`);
}

// Read modes at one N, interleaved per round: lazy (default), all (naive baseline), frames (stack depth only,
// no values) and none (no reads at all: the JDI stepping floor). lazy and all must give identical bytes.
const READ_MODES = { lazy: [], all: ["--reads", "all"], frames: ["--reads", "frames"], none: ["--reads", "none"] };

async function modes(home, { samples, warmups, ns }) {
  const n = ns.at(-1);
  const dir = join(BUILD, "rec");
  mkdirSync(dir, { recursive: true });
  const runOne = (mode) => record(home, ["workload", String(n), "--out", join(dir, `modes-${mode}-${n}.json`), ...READ_MODES[mode]]);
  for (let w = 0; w < warmups; w += 1) for (const mode of Object.keys(READ_MODES)) await runOne(mode);
  const runs = Object.fromEntries(Object.keys(READ_MODES).map((mode) => [mode, []]));
  for (let round = 1; round <= samples; round += 1) {
    for (const mode of Object.keys(READ_MODES)) {
      const load1m = Math.round(os.loadavg()[0] * 10) / 10;
      const { code, summary } = await runOne(mode);
      runs[mode].push({ ...summary, failed: code !== 0 || !summary.ok, load1m });
    }
  }
  const byMode = Object.fromEntries(Object.entries(runs).map(([mode, list]) => {
    const metric = (name) => summarize(list.map((run) => run[name]));
    return [mode, {
      aProcessMs: metric("a"),
      bSteppingMs: metric("b"),
      loopMs: { inWait: metric("inWait"), inStep: metric("inStep"), inResume: metric("inResume") },
      recorderCpuMs: metric("cpuRec"),
      reads: list[0] && { frames: list[0].rFrames, localCalls: list[0].rLocals, localSlots: list[0].rSlots, arrays: list[0].rArrays, objects: list[0].rObjects },
      sha256Prefixes: [...new Set(list.map((run) => run.sha))],
      failed: list.filter((run) => run.failed).length,
    }];
  }));
  const host = { cpu: os.cpus()[0]?.model, cpus: os.cpus().length, loadAtEnd: os.loadavg(), swapAtEnd: swapUsage() };
  const results = { spike: "S3 local read modes", measuredAt: new Date().toISOString(), n, host, method: { samples, warmupsDiscarded: warmups, order: `interleaved ${Object.keys(READ_MODES).join(",")} per round` }, byMode, runs };
  writeFileSync(join(HERE, "results-local-modes.json"), `${JSON.stringify(results, null, 2)}\n`);
  for (const [mode, stats] of Object.entries(byMode)) console.log(`${mode}: a p50 ${stats.aProcessMs?.p50} | b p50 ${stats.bSteppingMs?.p50} ms | sha ${stats.sha256Prefixes.join("/")}`);
}

function parseArgs(argv) {
  const dash = argv.indexOf("--");
  const own = dash === -1 ? argv : argv.slice(0, dash);
  const options = { command: own[0], rest: [], samples: 30, warmups: 2, ns: [5000, 10000, 20000], only: null, label: "", recorderArgs: dash === -1 ? [] : argv.slice(dash + 1) };
  for (let i = 1; i < own.length; i += 1) {
    if (own[i] === "--samples") options.samples = Number(own[++i]);
    else if (own[i] === "--warmups") options.warmups = Number(own[++i]);
    else if (own[i] === "--ns") options.ns = own[++i].split(",").map(Number);
    else if (own[i] === "--only") options.only = own[++i];
    else if (own[i] === "--label") options.label = own[++i];
    else options.rest.push(own[i]);
  }
  return options;
}

const SNAPSHOTS = {
  snap_v3HCVLzivQQYhP3ShamWpyMyG0HM: "G",
  snap_fpBhez3LAXp9OVkDfs6ZML0jmA1d: "jlink-cds",
};

function readJson(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}

function without(object, key) {
  const copy = { ...object };
  delete copy[key];
  return copy;
}

/** One row per sandbox recording; jar v1 (calibration) waited for VMDisconnect, v2 disposes at VMDeath. */
function sandboxRows() {
  const rows = [];
  const files = readdirSync(HERE).filter((name) => /^results-sandbox-.+\.json$/.test(name) && name !== "results-sandbox-spend.json");
  for (const file of files.sort()) {
    const data = readJson(join(HERE, file));
    for (const box of data.sandboxes) {
      const facts = box.calibration?.facts ?? [];
      const host = (box.host?.[0] ?? facts.find((line) => line.startsWith("model name"))?.split(":")[1] ?? "unknown").trim();
      for (const recording of box.recordings) {
        rows.push({ label: data.label, snapshot: SNAPSHOTS[data.snapshotId] ?? data.snapshotId, jar: data.label.startsWith("cal-") ? "v1" : "v2", sandbox: box.name, host, ...recording });
      }
    }
  }
  return rows;
}

function groupStats(rows) {
  const metric = (pick) => summarize(rows.map(pick));
  const hosts = {};
  for (const row of rows) hosts[row.host] = (hosts[row.host] ?? 0) + 1;
  return {
    aProcessMs: metric((row) => row.summary?.a),
    bSteppingMs: metric((row) => row.summary?.b),
    execMs: metric((row) => row.execMs),
    endToEndMs: metric((row) => row.e2eMs),
    exitWaitMs: metric((row) => row.summary?.exitWait),
    compileMs: metric((row) => row.summary?.compile),
    processCpuMs: metric((row) => (row.summary ? row.summary.cpuRec + row.summary.cpuDbg : undefined)),
    recordingBytes: { raw: [...new Set(rows.map((row) => row.summary?.raw))], gzip: [...new Set(rows.map((row) => row.summary?.gz))] },
    sha256Prefixes: [...new Set(rows.map((row) => row.summary?.sha))],
    allOk: rows.every((row) => row.exitCode === 0 && row.summary?.ok),
    hosts,
  };
}

function billedBySandboxKind() {
  const kinds = {};
  for (const file of readdirSync(HERE).filter((name) => /^results-sandbox-.+\.json$/.test(name) && name !== "results-sandbox-spend.json")) {
    const data = readJson(join(HERE, file));
    kinds[data.label] = { snapshot: SNAPSHOTS[data.snapshotId], plan: data.plan, calibration: data.label.startsWith("cal-"), billedCpuMs: summarize(data.sandboxes.map((box) => box.cpuMs)), sandboxes: data.sandboxes.length };
  }
  return kinds;
}

function report() {
  const rows = sandboxRows();
  const sandbox = {};
  for (const snapshot of Object.values(SNAPSHOTS)) {
    sandbox[snapshot] = {};
    for (const n of [5000, 10000, 20000]) {
      const pick = (jar, cold) => rows.filter((row) => row.snapshot === snapshot && row.n === n && row.jar === jar && row.cold === cold);
      sandbox[snapshot][n] = {
        main: { cold: groupStats(pick("v2", true)), warm: groupStats(pick("v2", false)) },
        calibration: { cold: groupStats(pick("v1", true)), warm: groupStats(pick("v1", false)) },
      };
    }
  }
  const primary = (snapshot, n) => {
    const { cold, warm } = sandbox[snapshot][n].main;
    return cold.aProcessMs ? { condition: "cold", ...cold.aProcessMs } : warm.aProcessMs && { condition: "warm", ...warm.aProcessMs };
  };
  const golden = readJson(join(HERE, "golden-results.json"));
  const sandboxGolden = readdirSync(HERE)
    .filter((name) => /^results-sandbox-cal-.+\.json$/.test(name))
    .map((name) => readJson(join(HERE, name)))
    .flatMap((data) => data.sandboxes.filter((box) => box.calibration).map((box) => ({ snapshot: SNAPSHOTS[data.snapshotId], jar: "v1", exact: box.calibration.golden.exact, total: box.calibration.golden.total, crossCheck: box.calibration.crossCheck })));
  const verdictBySnapshot = Object.fromEntries(Object.keys(sandbox).map((snapshot) => {
    const at20k = primary(snapshot, 20000);
    const passing = [5000, 10000, 20000].filter((n) => primary(snapshot, n)?.p95 <= PASS_P95_MS);
    return [snapshot, { p95At20kMs: at20k?.p95 ?? null, pass20k: at20k ? at20k.p95 <= PASS_P95_MS : null, largestPassingN: passing.at(-1) ?? null }];
  }));
  const goldenExact = golden.passed === golden.total && sandboxGolden.every((entry) => entry.exact === entry.total);
  const results = {
    spike: "S3 JDI line stepping",
    generatedAt: new Date().toISOString(),
    passRule: "(a) p95 <= 3000 ms at N = 20,000 on 1 vCPU on each snapshot, and 10/10 golden programs exact",
    verdict: Object.values(verdictBySnapshot).every((entry) => entry.pass20k) && goldenExact ? "pass" : "fail",
    verdictBySnapshot,
    golden: { local: { passed: golden.passed, total: golden.total, measuredAt: golden.measuredAt }, sandbox: sandboxGolden },
    local: existsSync(join(HERE, "results-local.json")) ? without(readJson(join(HERE, "results-local.json")), "runs") : null,
    localReadModes: existsSync(join(HERE, "results-local-modes.json")) ? without(readJson(join(HERE, "results-local-modes.json")), "runs") : null,
    sandbox,
    billedCpuBySandboxKind: billedBySandboxKind(),
    spend: existsSync(join(HERE, "results-sandbox-spend.json")) ? without(readJson(join(HERE, "results-sandbox-spend.json")), "sandboxes") : null,
  };
  writeFileSync(join(HERE, "results.json"), `${JSON.stringify(results, null, 2)}\n`);
  console.log(JSON.stringify({ verdict: results.verdict, verdictBySnapshot, goldenExact }, null, 2));
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.command === "report") {
    report();
    return;
  }
  const home = await javaHome();
  if (options.command === "build") build(home);
  else if (options.command === "golden") {
    if (!existsSync(JAR)) build(home);
    if (!(await golden(home, options.only))) process.exitCode = 1;
  } else if (options.command === "local") await local(home, options);
  else if (options.command === "modes") await modes(home, options);
  else if (options.command === "render") console.log(renderTable(JSON.parse(readFileSync(options.rest[0], "utf8"))).join("\n"));
  else {
    console.error("usage: s3.mjs build | golden [--only gNN] | local [--samples N] [--warmups N] [--ns a,b,c] [--label x] [-- recorder args] | modes [--samples N] [--ns n] | render <file> | report");
    process.exitCode = 2;
  }
}

main().catch((error) => {
  console.error(`s3 failed: ${error.message}`);
  process.exit(1);
});
