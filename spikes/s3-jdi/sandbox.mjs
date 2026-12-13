#!/usr/bin/env node
// Spike S3 (M1 step 0): JDI line stepping in Vercel Sandbox. Same sandbox settings as S1:
// a fresh microVM per sandbox from a snapshot, 1 vCPU, deny-all network, persistent: false.
//
// Usage (from the repo root; needs VERCEL_OIDC_TOKEN via --env-file=.env.local):
//   node --env-file=.env.local spikes/s3-jdi/sandbox.mjs check <snapshotId>...
//       Snapshot status and expiry. Creates nothing.
//   node --env-file=.env.local spikes/s3-jdi/sandbox.mjs run <snapshotId> <label> <sandboxes> <plan> [--calibrate] [--estimate-cpu-ms N] [-- <recorder options>]
//       <sandboxes> fresh sandboxes; in each, the recordings in <plan> (e.g. "20000" or "20000,10000,5000") run
//       one after another. Only the first recording in a sandbox is cold. --calibrate adds, in the last sandbox
//       and after the timed recordings: environment facts, the 10 golden programs (recordings brought back and
//       compared with expected.txt), and the first recording brought back and compared with the local one.
//       Writes results-sandbox-<label>.json (appends when it exists).
//   node --env-file=.env.local spikes/s3-jdi/sandbox.mjs spend
//       Creations and billed CPU from the Sandbox API for every sandbox tagged purpose=farm-bots-spike-s3.
//
// Budget guard: sandbox-ledger.json records every sandbox this script creates. A run refuses to create a
// sandbox when that would pass 90 creations or when the ledger's billed CPU plus --estimate-cpu-ms would pass
// 300 CPU-s.

import { Sandbox, Snapshot } from "@vercel/sandbox";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderTable } from "./trace.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const BUILD = join(HERE, "build");
const JAR = join(BUILD, "s3-spike.jar");
const GOLDEN = join(HERE, "golden");
const LEDGER = join(HERE, "sandbox-ledger.json");
const STOP_FILE = join(HERE, "build", "STOP"); // lets a running batch end between sandboxes
const TAGS = { purpose: "farm-bots-spike-s3" };
const WORKDIR = "/vercel/sandbox";
const RUN_JVM_FLAGS = ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m", "-XX:+ExitOnOutOfMemoryError"];
const MAX_CREATIONS = 90;
const MAX_CPU_MS = 300_000;
const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const CPU_POLL_ATTEMPTS = 5;
const STDERR_TAIL = 600;
const WORST_CASE_MARGIN = 1.1;

function elapsed(startedAt) {
  return Math.round(performance.now() - startedAt);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function readLedger() {
  return existsSync(LEDGER) ? JSON.parse(readFileSync(LEDGER, "utf8")) : { sandboxes: [] };
}

function writeLedger(ledger) {
  writeFileSync(LEDGER, `${JSON.stringify(ledger, null, 2)}\n`);
}

function ledgerTotals(ledger) {
  return {
    creations: ledger.sandboxes.length,
    cpuMs: ledger.sandboxes.reduce((sum, entry) => sum + (entry.cpuMs ?? 0), 0),
    unknownCpu: ledger.sandboxes.filter((entry) => typeof entry.cpuMs !== "number").length,
  };
}

function planOf(label) {
  const file = join(HERE, `results-sandbox-${label}.json`);
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")).plan.join(",") : null;
}

// Hosts differ in speed (one sandbox's billed CPU varied 1.6x for the same plan), so the next sandbox is
// assumed to cost the larger of the given estimate and the worst seen for the same plan, plus 10 %.
function guardBudget(estimateCpuMs, plan) {
  if (existsSync(STOP_FILE)) throw new Error(`${STOP_FILE} exists: no new sandboxes`);
  const ledger = readLedger();
  const totals = ledgerTotals(ledger);
  if (totals.unknownCpu > 0) throw new Error(`ledger has ${totals.unknownCpu} sandbox(es) without billed CPU; run "spend" and fix the ledger first`);
  if (totals.creations + 1 > MAX_CREATIONS) throw new Error(`budget: ${totals.creations} creations used, limit ${MAX_CREATIONS}`);
  const seen = ledger.sandboxes.filter((entry) => typeof entry.cpuMs === "number" && planOf(entry.label) === plan.join(",")).map((entry) => entry.cpuMs);
  const need = Math.max(estimateCpuMs, seen.length > 0 ? Math.max(...seen) * WORST_CASE_MARGIN : 0);
  if (totals.cpuMs + need > MAX_CPU_MS) {
    throw new Error(`budget: ${(totals.cpuMs / 1000).toFixed(1)} CPU-s used + ${(need / 1000).toFixed(1)} needed > ${MAX_CPU_MS / 1000} CPU-s`);
  }
  return totals;
}

async function sh(sandbox, script, opts = {}) {
  const startedAt = performance.now();
  const result = await sandbox.runCommand({ cmd: "sh", args: ["-c", script], ...opts });
  const [stdout, stderr] = await Promise.all([result.stdout(), result.stderr()]);
  return { exitCode: result.exitCode, stdout: stdout.trim(), stderr: stderr.trim(), ms: elapsed(startedAt) };
}

async function stopAndReadCpu(sandbox) {
  const startedAt = performance.now();
  const stopped = await sandbox.stop();
  const stopMs = elapsed(startedAt);
  if (typeof stopped?.activeCpuDurationMs === "number") return { stopMs, cpuMs: stopped.activeCpuDurationMs, cpuSource: "stop" };
  for (let attempt = 1; attempt <= CPU_POLL_ATTEMPTS; attempt += 1) {
    await wait(SECOND);
    const fresh = await Sandbox.get({ name: sandbox.name, resume: false });
    if (typeof fresh.activeCpuUsageMs === "number") return { stopMs, cpuMs: fresh.activeCpuUsageMs, cpuSource: `get#${attempt}` };
  }
  return { stopMs, cpuMs: null, cpuSource: "not reported" };
}

function quote(arg) {
  return `'${arg.replaceAll("'", "'\\''")}'`;
}

function recordingPath(index, n) {
  return `/tmp/rec-${index}-${n}.json`;
}

// T0 is taken by the shell right before exec, so (a) covers the recorder JVM's start-up too.
function recorderScript(n, index, recorderArgs) {
  const options = recorderArgs.map(quote).join(" ");
  return `T0=$(date +%s%N); exec java ${RUN_JVM_FLAGS.join(" ")} -Ds3.t0=$T0 -cp ${WORKDIR}/s3-spike.jar s3spike.Recorder workload ${n} --out ${recordingPath(index, n)} ${options}`;
}

function goldenFiles() {
  const files = [];
  for (const program of readdirSync(GOLDEN).sort()) {
    for (const name of readdirSync(join(GOLDEN, program)).filter((file) => file.endsWith(".java"))) {
      files.push({ path: `${WORKDIR}/golden/${program}/${name}`, content: readFileSync(join(GOLDEN, program, name)) });
    }
  }
  return files;
}

const GOLDEN_SCRIPT = [
  `for dir in ${WORKDIR}/golden/*/; do`,
  '  id=$(basename "$dir")',
  `  java ${RUN_JVM_FLAGS.join(" ")} -cp ${WORKDIR}/s3-spike.jar s3spike.Recorder golden "$dir" --out "/tmp/$id.json" > "/tmp/$id.summary" || exit 1`,
  '  printf "@@REC %s " "$id"; tr -d "\\n" < "/tmp/$id.json"; printf "\\n"',
  "done",
].join("\n");

// Run after the timed recordings; also serves as the round-trip probe for a trivial command.
const HOST_SCRIPT = "grep -m1 'model name' /proc/cpuinfo | cut -d: -f2; grep -m1 'cpu MHz' /proc/cpuinfo | cut -d: -f2";

const FACTS_SCRIPT = [
  "java -version 2>&1",
  "readlink -f $(command -v java)",
  "uname -srm",
  "nproc",
  "grep -m1 'model name' /proc/cpuinfo",
  "grep MemTotal /proc/meminfo",
  "cat /proc/loadavg",
].join("; ");

function expectedRows(file) {
  return readFileSync(file, "utf8")
    .split("\n")
    .map((row) => row.trimEnd())
    .filter((row) => row && !row.startsWith("#"));
}

function sameRows(a, b) {
  return a.length === b.length && a.every((row, i) => row === b[i]);
}

function compareGolden(stdout) {
  const results = [];
  for (const line of stdout.split("\n").filter((row) => row.startsWith("@@REC "))) {
    const [, id, ...rest] = line.split(" ");
    const text = rest.join(" ").trim();
    const actual = renderTable(JSON.parse(text));
    const exact = sameRows(expectedRows(join(GOLDEN, id, "expected.txt")), actual);
    const local = join(BUILD, "golden", `${id}.lazy.json`);
    const sameBytesAsLocal = existsSync(local) ? readFileSync(local, "utf8").trim() === text : null;
    results.push({ program: id, exact, sameBytesAsLocal, steps: actual.filter((row) => /^\d/.test(row)).length, bytes: Buffer.byteLength(text) });
  }
  return results;
}

/** Brings the first recording back and compares it with the local recording of the same N (bytes and trace table). */
async function crossCheck(sandbox, label, n) {
  const buffer = await sandbox.readFileToBuffer({ path: recordingPath(0, n) });
  if (!buffer) return { n, error: "recording not found" };
  const dir = join(BUILD, "sandbox");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${label}-${n}.json`), buffer);
  const local = join(BUILD, "rec", `local-${n}.json`);
  if (!existsSync(local)) return { n, bytes: buffer.length, local: null };
  const localText = readFileSync(local, "utf8");
  const remoteText = buffer.toString("utf8");
  return {
    n,
    bytes: buffer.length,
    local: local.slice(HERE.length + 1),
    sameBytes: localText === remoteText,
    sameTable: sameRows(renderTable(JSON.parse(localText)), renderTable(JSON.parse(remoteText))),
  };
}

function parseSummary(stdout) {
  try {
    return JSON.parse(stdout.split("\n").at(-1));
  } catch {
    return null;
  }
}

async function calibrate(sandbox, label, firstN) {
  const facts = await sh(sandbox, FACTS_SCRIPT);
  const golden = await sh(sandbox, GOLDEN_SCRIPT, { cwd: WORKDIR });
  const results = compareGolden(golden.stdout);
  const exact = results.filter((result) => result.exact).length;
  console.log(`  golden in sandbox: ${exact}/${results.length} exact, ${results.filter((result) => result.sameBytesAsLocal).length} byte-identical to local`);
  const check = await crossCheck(sandbox, label, firstN);
  console.log(`  N=${firstN} recording vs local: ${JSON.stringify(check)}`);
  return {
    facts: facts.stdout.split("\n"),
    golden: { exitCode: golden.exitCode, ms: golden.ms, stderr: golden.stderr.slice(-STDERR_TAIL), exact, total: results.length, results },
    crossCheck: check,
  };
}

async function oneSandbox(snapshotId, label, plan, recorderArgs, withCalibration, estimateCpuMs) {
  guardBudget(estimateCpuMs, plan);
  const files = [{ path: `${WORKDIR}/s3-spike.jar`, content: readFileSync(JAR) }, ...(withCalibration ? goldenFiles() : [])];
  const startedAt = performance.now();
  const sandbox = await Sandbox.create({
    source: { type: "snapshot", snapshotId },
    resources: { vcpus: 1 },
    networkPolicy: "deny-all",
    persistent: false,
    timeout: 5 * MINUTE,
    tags: TAGS,
  });
  const box = { name: sandbox.name, createMs: elapsed(startedAt), recordings: [] };
  const ledger = readLedger();
  ledger.sandboxes.push({ name: sandbox.name, snapshotId, label, createdAt: new Date().toISOString(), cpuMs: null });
  writeLedger(ledger);
  try {
    const writeStartedAt = performance.now();
    await sandbox.writeFiles(files);
    box.writeMs = elapsed(writeStartedAt);
    for (const [index, n] of plan.entries()) {
      const result = await sh(sandbox, recorderScript(n, index, recorderArgs), { cwd: WORKDIR });
      const summary = parseSummary(result.stdout);
      const recording = { n, cold: index === 0, execMs: result.ms, exitCode: result.exitCode, summary, stderr: result.stderr.slice(-STDERR_TAIL) };
      if (index === 0) recording.e2eMs = elapsed(startedAt);
      box.recordings.push(recording);
      console.log(`  ${sandbox.name} N=${n}${index === 0 ? " (cold)" : ""}: exit ${result.exitCode}, a ${summary?.a} ms, b ${summary?.b} ms, exec ${result.ms} ms`);
    }
    if (withCalibration) box.calibration = await calibrate(sandbox, label, plan[0]);
    const host = await sh(sandbox, HOST_SCRIPT);
    box.rttMs = host.ms;
    box.host = host.stdout.split("\n");
  } finally {
    Object.assign(box, await stopAndReadCpu(sandbox).catch((error) => ({ cpuMs: null, cpuSource: `stop failed: ${error.message}` })));
    const after = readLedger();
    const entry = after.sandboxes.find((item) => item.name === sandbox.name);
    entry.cpuMs = box.cpuMs;
    entry.cpuSource = box.cpuSource;
    writeLedger(after);
    console.log(`  ${sandbox.name}: billed CPU ${box.cpuMs} ms (${box.cpuSource}); ledger ${JSON.stringify(ledgerTotals(after))}`);
  }
  return box;
}

async function run(snapshotId, label, count, plan, recorderArgs, withCalibration, estimateCpuMs) {
  const file = join(HERE, `results-sandbox-${label}.json`);
  const results = existsSync(file)
    ? JSON.parse(readFileSync(file, "utf8"))
    : { label, snapshotId, plan, recorderArgs, runJvmFlags: RUN_JVM_FLAGS, startedAt: new Date().toISOString(), sandboxes: [] };
  if (results.snapshotId !== snapshotId || results.plan.join(",") !== plan.join(",")) throw new Error(`${file} holds a different snapshot or plan`);
  for (let i = 0; i < count; i += 1) {
    const box = await oneSandbox(snapshotId, label, plan, recorderArgs, withCalibration && i === count - 1, estimateCpuMs);
    results.sandboxes.push(box);
    results.updatedAt = new Date().toISOString();
    writeFileSync(file, `${JSON.stringify(results, null, 2)}\n`);
  }
  console.log(`wrote ${file}`);
}

async function check(snapshotIds) {
  for (const snapshotId of snapshotIds) {
    try {
      const snapshot = await Snapshot.get({ snapshotId });
      console.log(`${snapshotId}: ${snapshot.status}, ${(snapshot.sizeBytes / 1e9).toFixed(3)} GB, expires ${snapshot.expiresAt?.toISOString() ?? "never"}`);
    } catch (error) {
      console.log(`${snapshotId}: not available (${error.message})`);
    }
  }
}

async function spend() {
  const sandboxes = await (await Sandbox.list({ tags: TAGS })).toArray();
  const cpuMs = sandboxes.reduce((sum, item) => sum + (item.totalActiveCpuDurationMs ?? 0), 0);
  const missing = sandboxes.filter((item) => typeof item.totalActiveCpuDurationMs !== "number").map((item) => item.name);
  const summary = {
    tag: TAGS,
    creations: sandboxes.length,
    billedCpuMs: cpuMs,
    billedCpuSeconds: Math.round(cpuMs / 100) / 10,
    withoutCpu: missing,
    checkedAt: new Date().toISOString(),
    ledger: ledgerTotals(readLedger()),
  };
  console.log(JSON.stringify(summary, null, 2));
  const rows = sandboxes.map((item) => ({ name: item.name, createdAt: item.createdAt, status: item.status, totalActiveCpuDurationMs: item.totalActiveCpuDurationMs ?? null }));
  writeFileSync(join(HERE, "results-sandbox-spend.json"), `${JSON.stringify({ ...summary, sandboxes: rows }, null, 2)}\n`);
}

function parseArgs(argv) {
  const dash = argv.indexOf("--");
  const own = dash === -1 ? argv : argv.slice(0, dash);
  const recorderArgs = dash === -1 ? [] : argv.slice(dash + 1);
  const flags = { calibrate: false, estimateCpuMs: 15_000 };
  const positional = [];
  for (let i = 0; i < own.length; i += 1) {
    if (own[i] === "--calibrate") flags.calibrate = true;
    else if (own[i] === "--estimate-cpu-ms") flags.estimateCpuMs = Number(own[++i]);
    else positional.push(own[i]);
  }
  return { positional, recorderArgs, ...flags };
}

const options = parseArgs(process.argv.slice(2));
const [mode, ...rest] = options.positional;
if (!process.env.VERCEL_OIDC_TOKEN) {
  console.error("VERCEL_OIDC_TOKEN missing: run from the repo root with --env-file=.env.local.");
  process.exit(1);
}
try {
  if (mode === "check") await check(rest);
  else if (mode === "spend") await spend();
  else if (mode === "run") {
    const [snapshotId, label, count, planText] = rest;
    const plan = (planText ?? "").split(",").filter(Boolean).map(Number);
    if (!snapshotId || !label || !Number.isInteger(Number(count)) || plan.length === 0 || plan.some((n) => !Number.isInteger(n))) {
      throw new Error("run needs <snapshotId> <label> <sandboxes> <plan>");
    }
    if (!existsSync(JAR)) throw new Error("build the jar first: node spikes/s3-jdi/s3.mjs build");
    await run(snapshotId, label, Number(count), plan, options.recorderArgs, options.calibrate, options.estimateCpuMs);
  } else {
    console.error("usage: sandbox.mjs check <snapshotId>... | run <snapshotId> <label> <sandboxes> <plan> [--calibrate] [--estimate-cpu-ms N] [-- recorder args] | spend");
    process.exit(2);
  }
} catch (error) {
  console.error(`sandbox failed: ${error.message}`);
  process.exit(1);
}
