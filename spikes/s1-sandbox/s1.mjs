#!/usr/bin/env node
// Spike S1 (M1 step 0): can Vercel Sandbox run one Farm Bots Java job fast and cheaply enough
// on the free Hobby tier?
//
// Pass criteria (locked plan): snapshot <= 2 GB; create p50 <= 1.5 s; end-to-end p50 <= 4.5 s
// and p95 <= 9 s; <= 3 CPU-s per run.
//
// Usage (from the repo root; needs VERCEL_OIDC_TOKEN from `vercel link` / `vercel env pull`):
//   node --env-file=.env.local spikes/s1-sandbox/s1.mjs build [lean|jlink]
//       Builds golden snapshot candidate G: runtime node24 + Amazon Corretto 17 JDK.
//       `lean` also removes the dnf cache before the snapshot (same packages).
//       `jlink` builds a trimmed runtime from the same Corretto build with the full JDK kept in RAM.
//   node --env-file=.env.local spikes/s1-sandbox/s1.mjs measure <snapshotId> [runs]
//       Cold runs of `java -version` from G (vcpus 1, deny-all network, persistent false).
//   node --env-file=.env.local spikes/s1-sandbox/s1.mjs measure <snapshotId> <runs> <jarDir> -- <java args>
//       Uploads every .jar in jarDir to /vercel/sandbox and runs `java <run flags> <java args>`.
//   node --env-file=.env.local spikes/s1-sandbox/s1.mjs boot [snapshotId|bare]
//       Profiles one fresh sandbox: uptime, /proc/stat and top processes before and after 3 s idle.
//   node --env-file=.env.local spikes/s1-sandbox/s1.mjs build-empty
//       Snapshots the unchanged base image (control; expires after 1 day).
//   node --env-file=.env.local spikes/s1-sandbox/s1.mjs cpu <snapshotId|bare> <runs> <label>
//       Boot cost only: create, run `true`, stop; records billed CPU per run.
//
// Measured from this laptop, every SDK call pays a WAN round trip to the sandbox region (iad1),
// so these numbers are an upper bound on what a Vercel Function in the same region will see.
// rttMs (a `true` command timed after each run) estimates that per-call overhead.

import { Sandbox } from "@vercel/sandbox";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const SECOND = 1_000;
const MINUTE = 60 * SECOND;
const DAY = 24 * 60 * MINUTE;
const SPIKE_SNAPSHOT_TTL_MS = 14 * DAY; // spike only; the production golden snapshot is built in M1 step 7
const TAGS = { purpose: "farm-bots-spike-s1" };
const WORKDIR = "/vercel/sandbox";
const RUN_JVM_FLAGS = ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m", "-XX:+ExitOnOutOfMemoryError"];
const CPU_POLL_ATTEMPTS = 5;
const CORRETTO_TARBALL = {
  x86_64: "https://corretto.aws/downloads/latest/amazon-corretto-17-x64-linux-jdk.tar.gz",
  aarch64: "https://corretto.aws/downloads/latest/amazon-corretto-17-aarch64-linux-jdk.tar.gz",
};
const PASS = { snapshotBytes: 2e9, createP50Ms: 1_500, e2eP50Ms: 4_500, e2eP95Ms: 9_000, cpuPerRunMs: 3_000 };

function elapsed(startedAt) {
  return Math.round(performance.now() - startedAt);
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function sh(sandbox, cmd, args = [], opts = {}) {
  const startedAt = performance.now();
  const result = await sandbox.runCommand({ cmd, args, ...opts });
  const [stdout, stderr] = await Promise.all([result.stdout(), result.stderr()]);
  return { exitCode: result.exitCode, stdout: stdout.trim(), stderr: stderr.trim(), ms: elapsed(startedAt) };
}

function percentile(values, p) {
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, index))];
}

function summarize(values) {
  if (values.length === 0) return null;
  return { p50: percentile(values, 50), p95: percentile(values, 95), max: Math.max(...values), n: values.length };
}

function writeResults(name, data) {
  const path = join(HERE, `results-${name}.json`);
  writeFileSync(path, `${JSON.stringify(data, null, 2)}\n`);
  console.log(`wrote ${path}`);
}

async function installCorretto(sandbox, arch) {
  const hasDnf = (await sh(sandbox, "sh", ["-c", "command -v dnf"])).exitCode === 0;
  if (hasDnf) {
    const dnf = await sh(sandbox, "dnf", ["install", "-y", "-q", "java-17-amazon-corretto-devel"], { sudo: true });
    if (dnf.exitCode !== 0) throw new Error(`dnf install failed: ${dnf.stderr.slice(-2000)}`);
    return { method: "dnf java-17-amazon-corretto-devel", ms: dnf.ms };
  }
  const url = CORRETTO_TARBALL[arch];
  if (!url) throw new Error(`No Corretto tarball for arch ${arch}`);
  const script = [
    "set -eu",
    `curl -fsSL -o /tmp/corretto.tgz ${url}`,
    `expected=$(curl -fsSL ${url.replace("/latest/", "/latest_sha256/")})`,
    'echo "$expected  /tmp/corretto.tgz" | sha256sum -c -',
    "mkdir -p /opt/corretto17",
    "tar -xzf /tmp/corretto.tgz -C /opt/corretto17 --strip-components=1",
    "ln -sf /opt/corretto17/bin/java /usr/local/bin/java",
    "ln -sf /opt/corretto17/bin/javac /usr/local/bin/javac",
    "rm -f /tmp/corretto.tgz",
  ].join("\n");
  const tarball = await sh(sandbox, "sh", ["-c", script], { sudo: true });
  if (tarball.exitCode !== 0) throw new Error(`Corretto tarball install failed: ${tarball.stderr.slice(-2000)}`);
  return { method: "corretto.aws latest tarball (sha256 verified)", ms: tarball.ms };
}

const SIZE_PROBE = [
  "du -sh /var/cache/dnf /usr/lib/jvm /usr/lib/jvm/*/jmods /usr/lib/jvm/*/lib/src.zip /opt/farmbots-jre /usr/share/doc /usr/share/man 2>/dev/null",
  "df -h / | tail -1",
  "rpm -qa | wc -l",
].join("; ");

async function sizeProbe(sandbox) {
  return (await sh(sandbox, "sh", ["-c", SIZE_PROBE], { sudo: true })).stdout.split("\n");
}

// variant "lean": same Corretto package, then the dnf cache is removed before the snapshot.
// Same Corretto 17 build, trimmed with jlink. The full JDK lives only in RAM (tmpfs), so only the
// runtime image reaches the disk the snapshot captures. No --compress: compressed jimages cost CPU per run.
// --strip-java-debug-attributes, not --strip-debug: on Linux the latter also strips native symbols via
// objcopy, which the sandbox image does not have. --generate-cds-archive restores the default CDS archive
// (lib/server/classes.jsa) that a plain jlink image lacks; without it the JVM starts slower.
const JLINK_MODULES = "java.se,jdk.compiler,jdk.jdi,jdk.jdwp.agent,jdk.zipfs,jdk.unsupported";
const JLINK_RUNTIME = "/opt/farmbots-jre";

async function installJlinkRuntime(sandbox, arch) {
  const url = CORRETTO_TARBALL[arch];
  if (!url) throw new Error(`No Corretto tarball for arch ${arch}`);
  const script = [
    "set -eux",
    "mkdir -p /mnt/jdk",
    "mount -t tmpfs -o size=1200m tmpfs /mnt/jdk",
    `curl -fsSL -o /mnt/jdk/jdk.tgz ${url}`,
    `expected=$(curl -fsSL ${url.replace("/latest/", "/latest_sha256/")})`,
    'echo "$expected  /mnt/jdk/jdk.tgz" | sha256sum -c -',
    "mkdir /mnt/jdk/x",
    "tar -xzf /mnt/jdk/jdk.tgz -C /mnt/jdk/x --strip-components=1",
    `/mnt/jdk/x/bin/jlink --add-modules ${JLINK_MODULES} --strip-java-debug-attributes --no-man-pages --no-header-files --generate-cds-archive --output ${JLINK_RUNTIME}`,
    `ln -sf ${JLINK_RUNTIME}/bin/java /usr/local/bin/java`,
    "umount /mnt/jdk",
  ].join("\n");
  const result = await sh(sandbox, "sh", ["-c", script], { sudo: true });
  if (result.exitCode !== 0) {
    throw new Error(`jlink runtime build failed (exit ${result.exitCode}): stdout: ${result.stdout.slice(-1500)} | stderr: ${result.stderr.slice(-1500)}`);
  }
  return { method: `corretto.aws latest tarball in tmpfs, jlink ${JLINK_MODULES}`, ms: result.ms };
}

async function build(variant = "") {
  const startedAt = performance.now();
  const sandbox = await Sandbox.create({ runtime: "node24", resources: { vcpus: 1 }, timeout: 15 * MINUTE, persistent: false, tags: TAGS });
  const facts = { variant: variant || "plain", sandboxName: sandbox.name, createMs: elapsed(startedAt) };
  let snapshotTaken = false;
  try {
    const osRelease = (await sh(sandbox, "cat", ["/etc/os-release"])).stdout;
    facts.os = (osRelease.split("\n").find((line) => line.startsWith("PRETTY_NAME=")) ?? "unknown").replace("PRETTY_NAME=", "");
    facts.arch = (await sh(sandbox, "uname", ["-m"])).stdout;
    facts.install = variant === "jlink" ? await installJlinkRuntime(sandbox, facts.arch) : await installCorretto(sandbox, facts.arch);
    facts.sizesAfterInstall = await sizeProbe(sandbox);
    if (variant === "lean") {
      const clean = await sh(sandbox, "sh", ["-c", "dnf clean all -q && rm -rf /var/cache/dnf/* /tmp/*"], { sudo: true });
      if (clean.exitCode !== 0) throw new Error(`cache cleanup failed: ${clean.stderr.slice(-1000)}`);
      facts.sizesAfterClean = await sizeProbe(sandbox);
      // Deleted files keep their blocks until they are discarded; a block-level snapshot would still carry them.
      const trim = await sh(sandbox, "sh", ["-c", "sync && fstrim -v /"], { sudo: true });
      facts.fstrim = { exitCode: trim.exitCode, output: (trim.stdout || trim.stderr).slice(0, 300) };
    }
    facts.javaVersion = (await sh(sandbox, "java", ["-version"])).stderr.split("\n")[0];
    const modules = (await sh(sandbox, "java", ["--list-modules"])).stdout;
    facts.hasJdkCompiler = /^jdk\.compiler@/m.test(modules);
    facts.hasJdkJdi = /^jdk\.jdi@/m.test(modules);
    if (!facts.hasJdkCompiler || !facts.hasJdkJdi) throw new Error("Installed JDK lacks jdk.compiler or jdk.jdi");
    facts.rootDisk = (await sh(sandbox, "df", ["-h", "/"])).stdout.split("\n").pop();
    const snapshotStartedAt = performance.now();
    const ttlMs = variant ? DAY : SPIKE_SNAPSHOT_TTL_MS; // experiment variants expire after 1 day
    const snapshot = await sandbox.snapshot({ expiration: ttlMs }); // also stops the sandbox
    snapshotTaken = true;
    facts.snapshotMs = elapsed(snapshotStartedAt);
    facts.snapshotId = snapshot.snapshotId;
    facts.snapshotSizeBytes = snapshot.sizeBytes;
    facts.snapshotSizeGB = Number((snapshot.sizeBytes / 1e9).toFixed(3));
    facts.snapshotExpiresInDays = ttlMs / DAY;
    facts.passSnapshotSize = snapshot.sizeBytes <= PASS.snapshotBytes;
    writeResults(variant ? `build-${variant}` : "build", facts);
  } finally {
    if (!snapshotTaken) await sandbox.stop().catch((error) => console.error(`stop failed: ${error.message}`));
  }
}

// Uploads every .jar and .java file in jarDir (a .java file runs through the source launcher).
function readJars(jarDir) {
  if (!jarDir) return [];
  const jars = readdirSync(jarDir)
    .filter((name) => name.endsWith(".jar") || name.endsWith(".java"))
    .map((name) => ({ path: `${WORKDIR}/${name}`, content: readFileSync(join(jarDir, name)) }));
  if (jars.length === 0) throw new Error(`No .jar or .java files in ${jarDir}`);
  return jars;
}

async function stopAndReadCpu(sandbox) {
  const startedAt = performance.now();
  const stopped = await sandbox.stop();
  const stopMs = elapsed(startedAt);
  if (typeof stopped.activeCpuDurationMs === "number") {
    return { stopMs, cpuMs: stopped.activeCpuDurationMs, cpuSource: "stop", networkTransfer: stopped.networkTransfer ?? null };
  }
  for (let attempt = 1; attempt <= CPU_POLL_ATTEMPTS; attempt += 1) {
    await wait(SECOND);
    try {
      const fresh = await Sandbox.get({ name: sandbox.name, resume: false });
      if (typeof fresh.activeCpuUsageMs === "number") {
        return { stopMs, cpuMs: fresh.activeCpuUsageMs, cpuSource: `get#${attempt}`, networkTransfer: fresh.networkTransfer ?? null };
      }
    } catch (error) {
      return { stopMs, cpuMs: null, cpuSource: `get failed: ${error.message}`, networkTransfer: null };
    }
  }
  return { stopMs, cpuMs: null, cpuSource: "not reported", networkTransfer: null };
}

function freshSandbox(snapshotId, timeoutMs) {
  return Sandbox.create({
    source: { type: "snapshot", snapshotId },
    resources: { vcpus: 1 },
    networkPolicy: "deny-all",
    persistent: false,
    timeout: timeoutMs,
    tags: TAGS,
  });
}

async function measureOnce(snapshotId, jars, javaArgs) {
  const startedAt = performance.now();
  const sandbox = await freshSandbox(snapshotId, 2 * MINUTE);
  const run = { createMs: elapsed(startedAt) };
  try {
    const writeStartedAt = performance.now();
    if (jars.length > 0) await sandbox.writeFiles(jars);
    run.writeMs = elapsed(writeStartedAt);
    const args = jars.length > 0 ? [...RUN_JVM_FLAGS, ...javaArgs] : ["-version"];
    const result = await sh(sandbox, "java", args, { cwd: WORKDIR });
    run.execMs = result.ms;
    run.e2eMs = elapsed(startedAt);
    run.exitCode = result.exitCode;
    run.output = (result.stdout || result.stderr).split("\n").slice(-3).join(" | ").slice(0, 400);
    run.rttMs = (await sh(sandbox, "true")).ms;
  } finally {
    Object.assign(run, await stopAndReadCpu(sandbox).catch((error) => ({ cpuMs: null, cpuSource: `stop failed: ${error.message}` })));
  }
  return run;
}

async function checkNetworkDenied(snapshotId) {
  const sandbox = await freshSandbox(snapshotId, MINUTE);
  try {
    const probe = await sh(sandbox, "curl", ["-sS", "--max-time", "5", "-o", "/dev/null", "https://example.com"]);
    const curlMissing = probe.exitCode === 127;
    return { blocked: curlMissing ? null : probe.exitCode !== 0, curlExitCode: probe.exitCode, detail: probe.stderr.slice(0, 200) };
  } catch (error) {
    return { blocked: null, detail: `probe failed: ${error.message}` };
  } finally {
    await sandbox.stop().catch(() => {});
  }
}

async function measure(snapshotId, runs, jarDir, javaArgs) {
  if (!snapshotId) throw new Error("measure needs a snapshot id (run `build` first)");
  if (!Number.isInteger(runs) || runs < 1 || runs > 30) throw new Error("runs must be an integer from 1 to 30");
  if (jarDir && javaArgs.length === 0) throw new Error("with a jarDir, give the java arguments after --");
  const jars = readJars(jarDir);
  const network = await checkNetworkDenied(snapshotId);
  console.log(`deny-all network check: ${JSON.stringify(network)}`);
  const results = [];
  for (let i = 0; i < runs; i += 1) {
    const run = await measureOnce(snapshotId, jars, javaArgs);
    console.log(`run ${i + 1}/${runs}: create ${run.createMs} ms, e2e ${run.e2eMs} ms, rtt ${run.rttMs} ms, exit ${run.exitCode}, cpu ${run.cpuMs} ms (${run.cpuSource})`);
    results.push(run);
  }
  const ok = results.filter((run) => run.exitCode === 0);
  const cpu = ok.map((run) => run.cpuMs).filter((value) => typeof value === "number");
  const summary = {
    snapshotId,
    probe: jars.length > 0 ? `java ${[...RUN_JVM_FLAGS, ...javaArgs].join(" ")}` : "java -version",
    uploadedJars: jars.map((jar) => ({ path: jar.path, bytes: jar.content.length })),
    networkDenyAll: network,
    succeeded: `${ok.length}/${runs}`,
    createMs: summarize(ok.map((run) => run.createMs)),
    e2eMs: summarize(ok.map((run) => run.e2eMs)),
    execMs: summarize(ok.map((run) => run.execMs)),
    rttMs: summarize(ok.map((run) => run.rttMs)),
    cpuMs: summarize(cpu),
  };
  summary.pass = {
    allRunsSucceeded: ok.length === runs,
    createP50: summary.createMs ? summary.createMs.p50 <= PASS.createP50Ms : false,
    e2eP50: summary.e2eMs ? summary.e2eMs.p50 <= PASS.e2eP50Ms : false,
    e2eP95: summary.e2eMs ? summary.e2eMs.p95 <= PASS.e2eP95Ms : false,
    cpuPerRun: summary.cpuMs ? summary.cpuMs.max <= PASS.cpuPerRunMs : null,
    networkBlocked: network.blocked,
  };
  const label = jars.length > 0 ? `measure-${basename(jarDir)}-${snapshotId.slice(-6)}` : "measure-java-version";
  writeResults(label, { measuredAt: new Date().toISOString(), summary, runs: results });
}

// Where does a fresh sandbox spend CPU before and while it idles? /proc/stat is in USER_HZ (1/100 s).
const BOOT_PROBE = [
  "cat /proc/uptime",
  "head -1 /proc/stat",
  "cat /proc/1/comm",
  "nproc",
  "ps -eo pid,etimes,time,args --sort=-time | head -12",
  "sleep 3",
  "cat /proc/uptime",
  "head -1 /proc/stat",
  "ps -eo pid,etimes,time,args --sort=-time | head -12",
].join("; echo ---; ");

function bareSandbox(timeoutMs) {
  return Sandbox.create({ runtime: "node24", resources: { vcpus: 1 }, networkPolicy: "deny-all", persistent: false, timeout: timeoutMs, tags: TAGS });
}

function sandboxFrom(source, timeoutMs) {
  return source === "bare" ? bareSandbox(timeoutMs) : freshSandbox(source, timeoutMs);
}

// Control for the CPU question: a snapshot of the unchanged base image (no JDK). Expires after 1 day.
async function buildEmpty() {
  const sandbox = await bareSandbox(5 * MINUTE);
  let snapshotTaken = false;
  try {
    await sh(sandbox, "true");
    const snapshot = await sandbox.snapshot({ expiration: DAY });
    snapshotTaken = true;
    writeResults("build-empty", { snapshotId: snapshot.snapshotId, snapshotSizeBytes: snapshot.sizeBytes });
  } finally {
    if (!snapshotTaken) await sandbox.stop().catch((error) => console.error(`stop failed: ${error.message}`));
  }
}

// Boot cost only: create, run `true`, stop. Compares billed CPU across boot sources.
async function cpuBaseline(source, runs, label) {
  if (!Number.isInteger(runs) || runs < 1 || runs > 30) throw new Error("runs must be an integer from 1 to 30");
  const results = [];
  for (let i = 0; i < runs; i += 1) {
    const startedAt = performance.now();
    const sandbox = await sandboxFrom(source, MINUTE);
    const run = { createMs: elapsed(startedAt) };
    try {
      run.trueMs = (await sh(sandbox, "true")).ms;
    } finally {
      Object.assign(run, await stopAndReadCpu(sandbox).catch((error) => ({ cpuMs: null, cpuSource: `stop failed: ${error.message}` })));
    }
    console.log(`${label} ${i + 1}/${runs}: create ${run.createMs} ms, cpu ${run.cpuMs} ms (${run.cpuSource})`);
    results.push(run);
  }
  const cpu = results.map((run) => run.cpuMs).filter((value) => typeof value === "number");
  writeResults(`cpu-${label}`, {
    source,
    measuredAt: new Date().toISOString(),
    summary: { createMs: summarize(results.map((run) => run.createMs)), cpuMs: summarize(cpu) },
    runs: results,
  });
}

async function bootProfile(source) {
  const startedAt = performance.now();
  const sandbox = await sandboxFrom(source, MINUTE);
  const profile = { source, createMs: elapsed(startedAt) };
  try {
    const probe = await sh(sandbox, "sh", ["-c", BOOT_PROBE]);
    profile.probeMs = probe.ms;
    profile.probe = probe.stdout.split("\n");
  } finally {
    Object.assign(profile, await stopAndReadCpu(sandbox).catch((error) => ({ cpuMs: null, cpuSource: `stop failed: ${error.message}` })));
  }
  writeResults(`boot-${source === "bare" ? "bare" : "snapshot"}`, profile);
}

function parseArgs(argv) {
  const dash = argv.indexOf("--");
  const positional = dash === -1 ? argv : argv.slice(0, dash);
  const javaArgs = dash === -1 ? [] : argv.slice(dash + 1);
  const [mode, snapshotId, runs, jarDir] = positional;
  return { mode, snapshotId, runs: Number(runs ?? 10), jarDir, javaArgs };
}

const { mode, snapshotId, runs, jarDir, javaArgs } = parseArgs(process.argv.slice(2));
if (!process.env.VERCEL_OIDC_TOKEN) {
  console.error("VERCEL_OIDC_TOKEN missing: run from the repo root with --env-file=.env.local (refresh with `vercel env pull`).");
  process.exit(1);
}
try {
  if (mode === "build") await build(["lean", "jlink"].includes(snapshotId) ? snapshotId : "");
  else if (mode === "measure") await measure(snapshotId, runs, jarDir, javaArgs);
  else if (mode === "boot") await bootProfile(snapshotId ?? "bare");
  else if (mode === "build-empty") await buildEmpty();
  else if (mode === "cpu") await cpuBaseline(snapshotId ?? "bare", runs, jarDir ?? "run");
  else {
    console.error("usage: s1.mjs build | build-empty | measure <snapshotId> [runs] [jarDir -- <java args>] | boot [snapshotId|bare] | cpu <snapshotId|bare> <runs> <label>");
    process.exit(2);
  }
} catch (error) {
  console.error(`s1 failed: ${error.message}`);
  process.exit(1);
}
