#!/usr/bin/env node
// Spike S2 (M1 step 0): is in-process javac + the symbol-resolved Gate fast enough cold?
//
// Pass (locked plan): cold p95 <= 1.5 s on 1 vCPU for one whole JVM process doing compile + gate +
// define + a trivial run. Fail fallback: an AppCDS archive baked into snapshot G.
//
// Usage:
//   node spikes/s2-compile-gate/run.mjs [--samples N] [--prebuilt]
//
//   1. build stub/farmbots.jar, dist/farmbots.jar and dist/s2-spike.jar (skipped with --prebuilt)
//   2. run the Gate corpus, which must pass 100%
//   3. record the archives: build/s2.jsa (dynamic, configuration C) and build/s2-jdk.jsa (static,
//      JDK classes only, configuration D)
//   4. one class-load census per configuration, then 2 discarded warm-ups and N cold samples per
//      configuration, interleaved A,B,C,D so drift on a busy host hits every configuration alike
//   5. one warm reference per configuration, and a probe of both archives after the engine jar's
//      mtime changes (the plan uploads farmbots.jar on every run)
//   6. write results.json and print the summary
//
// D is not in the brief. It exists because CDS validates every jar an archive recorded: a dynamic
// archive (C) records the engine jar and is rejected whole once that jar is re-uploaded, while a
// static archive built from a class list without app jars records none and stays valid.
//
// Java: the repo's JDK 17 pin (scripts/java-env.mjs) when present, else $JAVA_HOME, else `java` on PATH.

import { spawn, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import os from "node:os";
import { dirname, join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const BUILD = join(HERE, "build");
const DIST = join(HERE, "dist");
const STUB_JAR = join(HERE, "stub", "farmbots.jar");
const ARCHIVE = join(BUILD, "s2.jsa");
const CLASS_LIST = join(BUILD, "s2.classlist");
const JDK_CLASS_LIST = join(BUILD, "s2-jdk.classlist");
const JDK_ARCHIVE = join(BUILD, "s2-jdk.jsa");
const APP_CLASS_ENTRY = /^(@lambda-proxy )?(s2spike|farmbots)\//; // class-list lines owned by the app jars
const RESULTS = join(HERE, "results.json");
const PASS_P95_MS = 1_500;
const WARMUPS_PER_CONFIG = 2;
const DEFAULT_SAMPLES = 30;
const JAR_TOUCH_MS = 60_000;
const HOST_HEAP_CAP = "-Xmx384m"; // 8 GB host under heavy swap: every JVM is capped, A included
const LAUNCH = ["-p", DIST, "-m", "s2spike"];
const LEAN = ["-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", HOST_HEAP_CAP, "-XX:ActiveProcessorCount=1", "-Xshare:auto"];
const CONFIGS = [
  { id: "A", label: "JVM defaults (G1, tiered C1+C2, all CPUs, default CDS) plus -Xmx384m", flags: [HOST_HEAP_CAP] },
  { id: "B", label: "SerialGC, C1 only, 1 active CPU, default CDS", flags: LEAN },
  { id: "C", label: "B plus the dynamic AppCDS archive", flags: [...LEAN, `-XX:SharedArchiveFile=${ARCHIVE}`] },
  { id: "D", label: "B plus a static AppCDS archive of JDK classes only (not in the brief)", flags: [...LEAN, `-XX:SharedArchiveFile=${JDK_ARCHIVE}`] },
];
const PHASES = ["setup", "parse", "analyze", "gate", "generate", "defineRun"];

function parseArgs(argv) {
  const options = { samples: DEFAULT_SAMPLES, prebuilt: false };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === "--prebuilt") options.prebuilt = true;
    else if (argv[i] === "--samples") options.samples = Number(argv[++i]);
    else throw new Error(`unknown argument "${argv[i]}" (usage: run.mjs [--samples N] [--prebuilt])`);
  }
  if (!Number.isInteger(options.samples) || options.samples < 1) throw new Error("--samples needs a positive integer");
  return options;
}

async function resolveJavaHome() {
  const pin = join(HERE, "..", "..", "scripts", "java-env.mjs");
  if (existsSync(pin)) {
    const { resolveJava17, JavaToolchainError } = await import(pathToFileURL(pin).href);
    try {
      return resolveJava17();
    } catch (error) {
      if (!(error instanceof JavaToolchainError)) throw error;
    }
  }
  return process.env.JAVA_HOME ?? null;
}

function jdkTools(home) {
  const tool = (name) => (home ? join(home, "bin", name) : name);
  return { java: tool("java"), javac: tool("javac"), jar: tool("jar") };
}

function run(cmd, args) {
  const result = spawnSync(cmd, args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (result.error) throw new Error(`could not start ${cmd}: ${result.error.message}`);
  return result;
}

function runOrThrow(cmd, args) {
  const result = run(cmd, args);
  if (result.status !== 0) throw new Error(`${cmd} ${args.join(" ")} exited ${result.status}\n${result.stdout}${result.stderr}`);
  return result;
}

function javaVersion(java) {
  const lines = run(java, ["-version"]).stderr.trim().split("\n");
  if (!/version "17[."]/.test(lines[0])) throw new Error(`S2 measures JDK 17, found: ${lines[0]}`);
  return lines;
}

function javaSources(dir) {
  return readdirSync(dir, { recursive: true })
    .filter((name) => name.endsWith(".java"))
    .map((name) => join(dir, name));
}

function build(jdk) {
  rmSync(BUILD, { recursive: true, force: true });
  rmSync(DIST, { recursive: true, force: true });
  mkdirSync(DIST, { recursive: true });
  const stubClasses = join(BUILD, "classes", "farmbots");
  const spikeClasses = join(BUILD, "classes", "s2spike");
  runOrThrow(jdk.javac, ["-Xlint:all", "-Werror", "-d", stubClasses, ...javaSources(join(HERE, "stub", "src"))]);
  runOrThrow(jdk.jar, ["--create", "--file", STUB_JAR, "-C", stubClasses, "."]);
  runOrThrow(jdk.javac, ["-Xlint:all", "-Werror", "--module-path", STUB_JAR, "-d", spikeClasses, ...javaSources(join(HERE, "src"))]);
  runOrThrow(jdk.jar, ["--create", "--file", join(DIST, "s2-spike.jar"), "--main-class", "s2spike.S2Spike", "-C", spikeClasses, "."]);
  copyFileSync(STUB_JAR, join(DIST, "farmbots.jar"));
}

function jsonLines(stdout) {
  return stdout
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line));
}

function runCorpus(java) {
  const result = run(java, [HOST_HEAP_CAP, ...LAUNCH, "corpus"]);
  const humanLines = result.stdout.split("\n").filter((line) => line && !line.startsWith("{"));
  console.log(humanLines.join("\n"));
  const summary = jsonLines(result.stdout).find((line) => line.mode === "corpus");
  if (result.status !== 0 || !summary) throw new Error(`corpus did not pass (exit ${result.status})\n${result.stderr}`);
  return summary;
}

function trainArchive(java) {
  rmSync(ARCHIVE, { force: true });
  const result = runOrThrow(java, [...LEAN, `-XX:ArchiveClassesAtExit=${ARCHIVE}`, ...LAUNCH, "train"]);
  if (!existsSync(ARCHIVE)) throw new Error(`no archive was written\n${result.stdout}${result.stderr}`);
  const jvmNotes = `${result.stdout}\n${result.stderr}`.split("\n").filter((line) => line.startsWith("["));
  return { path: relative(HERE, ARCHIVE), megabytes: round(statSync(ARCHIVE).size / 2 ** 20), workload: "corpus + 1 measure", jvmNotes };
}

/** Static archive of every JDK class the same workload loads; no app jar is recorded, so none is validated. */
function trainJdkArchive(java) {
  rmSync(CLASS_LIST, { force: true });
  rmSync(JDK_ARCHIVE, { force: true });
  runOrThrow(java, [...LEAN, `-XX:DumpLoadedClassList=${CLASS_LIST}`, ...LAUNCH, "train"]);
  const entries = readFileSync(CLASS_LIST, "utf8").split("\n");
  const jdkEntries = entries.filter((line) => !APP_CLASS_ENTRY.test(line));
  writeFileSync(JDK_CLASS_LIST, jdkEntries.join("\n"));
  const dump = runOrThrow(java, ["-Xshare:dump", `-XX:SharedClassListFile=${JDK_CLASS_LIST}`, `-XX:SharedArchiveFile=${JDK_ARCHIVE}`, "-XX:+UseSerialGC", HOST_HEAP_CAP]);
  const warnings = `${dump.stdout}\n${dump.stderr}`.split("\n").filter((line) => /warning|Preload/i.test(line));
  return {
    path: relative(HERE, JDK_ARCHIVE),
    megabytes: round(statSync(JDK_ARCHIVE).size / 2 ** 20),
    classListEntries: jdkEntries.filter((line) => line && !line.startsWith("#")).length,
    appEntriesDropped: entries.length - jdkEntries.length,
    dumpWarnings: warnings,
  };
}

function sourceBucket(source) {
  if (source === "shared objects file (top)") return "dynamicArchive";
  if (source.startsWith("shared objects file")) return "staticArchive"; // the JDK default, or D's
  if (source.startsWith("jrt:/")) return "runtimeImage";
  if (source.includes(".jar")) return "appJars";
  return "definedAtRuntime"; // lambda proxies, LambdaForms, the player's own classes
}

function classLoadCensus(java, flags, label) {
  const log = join(BUILD, `class-load-${label}.log`);
  rmSync(log, { force: true });
  runOrThrow(java, [...flags, `-Xlog:class+load=info:file=${log}`, ...LAUNCH, "measure"]);
  const census = { total: 0, dynamicArchive: 0, staticArchive: 0, runtimeImage: 0, appJars: 0, definedAtRuntime: 0 };
  for (const line of readFileSync(log, "utf8").split("\n")) {
    const match = / source: (.+)$/.exec(line);
    if (!match) continue;
    census.total += 1;
    census[sourceBucket(match[1])] += 1;
  }
  return census;
}

/** One JVM from spawn to exit; resolves with the wall time and the JSON lines it printed. */
function spawnJvm(java, config, args) {
  return new Promise((resolve, reject) => {
    const stdout = [];
    const stderr = [];
    let exitedAt = 0n;
    const spawnEpochMs = Date.now();
    const startedAt = process.hrtime.bigint();
    const child = spawn(java, [...config.flags, ...LAUNCH, ...args], { stdio: ["ignore", "pipe", "pipe"] });
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    child.on("error", reject);
    child.on("exit", () => {
      exitedAt = process.hrtime.bigint();
    });
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`configuration ${config.id} exited ${code}: ${Buffer.concat(stderr).toString()}`));
        return;
      }
      resolve({ totalMs: Number(exitedAt - startedAt) / 1e6, spawnEpochMs, lines: jsonLines(Buffer.concat(stdout).toString()) });
    });
  });
}

async function coldSample(java, config) {
  const { totalMs, spawnEpochMs, lines } = await spawnJvm(java, config, ["measure"]);
  const cold = lines.find((line) => line.iteration === 1);
  const inMainMs = PHASES.reduce((sum, phase) => sum + cold.phasesMs[phase], 0);
  const spawnToMainMs = cold.mainEpochMs - spawnEpochMs;
  return {
    totalMs,
    spawnToMainMs,
    ...cold.phasesMs,
    tailMs: totalMs - spawnToMainMs - inMainMs,
    jvmStartToMainMs: cold.jvmStartToMainMs,
    mxbeanMs: cold.mxbeanMs,
    cpuMs: cold.cpuMs,
    playerOutput: cold.playerOutput,
  };
}

async function warmReference(java, config) {
  const { lines } = await spawnJvm(java, config, ["measure", "2"]);
  const warm = lines.find((line) => line.iteration === 2);
  return { ...warm.phasesMs, inMainMs: round(PHASES.reduce((sum, phase) => sum + warm.phasesMs[phase], 0)) };
}

/** Do the archives survive the engine jar getting a new mtime, as a per-run upload gives it? */
function archivesAfterJarTouch(java) {
  const jar = join(DIST, "farmbots.jar");
  const { atime, mtime } = statSync(jar);
  utimesSync(jar, atime, new Date(mtime.getTime() + JAR_TOUCH_MS));
  try {
    return Object.fromEntries(CONFIGS.filter((config) => ["C", "D"].includes(config.id)).map((config) => [config.id, archiveProbe(java, config)]));
  } finally {
    utimesSync(jar, atime, mtime);
  }
}

function archiveProbe(java, config) {
  const cdsLog = join(BUILD, `cds-${config.id}-after-jar-touch.log`);
  rmSync(cdsLog, { force: true });
  const census = classLoadCensus(java, [...config.flags, `-Xlog:cds=info:file=${cdsLog}`], `${config.id}-after-jar-touch`);
  const rejection = readFileSync(cdsLog, "utf8")
    .split("\n")
    .find((line) => /not the one used|mismatch/i.test(line));
  return { census, rejection: rejection ? rejection.replace(/^(\[[^\]]*\])+\s*/, "").replaceAll(`${HERE}/`, "") : null };
}

function round(value) {
  return Math.round(value * 10) / 10;
}

/** Nearest-rank percentile, the same method spike S1 uses. */
function percentile(sorted, p) {
  return sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)];
}

function summarize(values) {
  const sorted = values.filter((value) => typeof value === "number").sort((a, b) => a - b);
  if (sorted.length === 0) return null;
  const mean = sorted.reduce((sum, value) => sum + value, 0) / sorted.length;
  return { n: sorted.length, min: round(sorted[0]), p50: round(percentile(sorted, 50)), p95: round(percentile(sorted, 95)), max: round(sorted.at(-1)), mean: round(mean) };
}

/** Context only: a host that cannot report swap still gets measured. */
function swapUsage() {
  try {
    if (process.platform === "darwin") return run("/usr/sbin/sysctl", ["-n", "vm.swapusage"]).stdout.trim();
    const meminfo = readFileSync("/proc/meminfo", "utf8");
    return meminfo.split("\n").filter((line) => /^Swap(Total|Free):/.test(line)).join("; ");
  } catch {
    return "unknown";
  }
}

function machine() {
  return {
    os: `${os.type()} ${os.release()}`,
    arch: os.arch(),
    cpuModel: os.cpus()[0]?.model ?? "unknown",
    logicalCpus: os.cpus().length,
    memoryGiB: round(os.totalmem() / 2 ** 30),
    freeMemoryMiBAtStart: Math.round(os.freemem() / 2 ** 20),
    loadAverage1mAtStart: round(os.loadavg()[0]),
    swapAtStart: swapUsage(),
  };
}

function relativeFlags(flags) {
  return flags.map((flag) => flag.replaceAll(`${HERE}/`, ""));
}

function configurationResult(config, samples, census, warm) {
  const metric = (name) => summarize(samples.map((sample) => sample[name]));
  const coldTotalMs = metric("totalMs");
  return {
    label: config.label,
    jvmFlags: relativeFlags(config.flags),
    coldTotalMs,
    p95WithinBudget: coldTotalMs.p95 <= PASS_P95_MS,
    phasesMs: Object.fromEntries(["spawnToMainMs", ...PHASES, "tailMs"].map((name) => [name.replace(/Ms$/, ""), metric(name)])),
    cpuMs: metric("cpuMs"),
    jvmStartToMainMs: metric("jvmStartToMainMs"),
    mxbeanMs: metric("mxbeanMs"),
    warmSecondCompileMs: warm,
    classLoad: census,
    playerOutput: [...new Set(samples.map((sample) => sample.playerOutput))],
    coldTotalsMs: samples.map((sample) => round(sample.totalMs)),
  };
}

function printSummary(results) {
  console.log("\ncold total, spawn to exit (ms)");
  console.log("cfg   p50     p95     max     mean    cpu p50  verdict (p95 <= 1500)");
  for (const [id, config] of Object.entries(results.configurations)) {
    const { p50, p95, max, mean } = config.coldTotalMs;
    const cells = [p50, p95, max, mean, config.cpuMs?.p50 ?? "n/a"].map((value) => String(value).padEnd(8));
    console.log(`${id}     ${cells.join("")} ${config.p95WithinBudget ? "PASS" : "FAIL"}`);
  }
  console.log("\nphase medians (ms): spawnToMain setup parse analyze gate generate defineRun tail");
  for (const [id, config] of Object.entries(results.configurations)) {
    console.log(`${id}     ${Object.values(config.phasesMs).map((phase) => String(phase.p50).padEnd(8)).join("")}`);
  }
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  const jdk = jdkTools(await resolveJavaHome());
  const jdkVersion = javaVersion(jdk.java);
  const host = machine();
  if (!options.prebuilt) build(jdk);
  mkdirSync(BUILD, { recursive: true });

  console.log("== corpus");
  const corpus = runCorpus(jdk.java);
  console.log(`corpus ${corpus.passed}/${corpus.total}`);

  console.log("== AppCDS archives for C (dynamic) and D (static, JDK classes only)");
  const archive = trainArchive(jdk.java);
  const jdkArchive = trainJdkArchive(jdk.java);

  console.log("== class-load census");
  const census = Object.fromEntries(CONFIGS.map((config) => [config.id, classLoadCensus(jdk.java, config.flags, config.id)]));

  console.log(`== ${WARMUPS_PER_CONFIG} discarded warm-ups, then ${options.samples} cold samples per configuration`);
  for (let warmup = 0; warmup < WARMUPS_PER_CONFIG; warmup += 1) {
    for (const config of CONFIGS) await coldSample(jdk.java, config);
  }
  const samples = Object.fromEntries(CONFIGS.map((config) => [config.id, []]));
  for (let pass = 1; pass <= options.samples; pass += 1) {
    for (const config of CONFIGS) samples[config.id].push(await coldSample(jdk.java, config));
    process.stdout.write(`\r  round ${pass}/${options.samples}`);
  }

  console.log("\n== warm references and the jar-mtime probe");
  const warm = {};
  for (const config of CONFIGS) warm[config.id] = await warmReference(jdk.java, config);
  const jarTouch = archivesAfterJarTouch(jdk.java);

  const results = {
    spike: "S2: in-process javac + symbol-resolved Gate, cold start",
    measuredAt: new Date().toISOString(),
    passCriterion: { metric: "cold total p95, spawn to exit, whole JVM process", limitMs: PASS_P95_MS, on: "1 vCPU" },
    jdk: jdkVersion,
    machine: host,
    method: {
      samplesPerConfiguration: options.samples,
      discardedWarmupsPerConfiguration: WARMUPS_PER_CONFIG,
      order: "interleaved A,B,C,D per round",
      percentile: "nearest rank",
      workload: "fresh JVM: compile + Gate + define + run of Corpus.BENCHMARK (45-line Strategy) on a 5x5 farm",
      cache: "cold JVM, warm OS page cache",
      launch: "java <flags> -p dist -m s2spike measure",
    },
    corpus: { passed: corpus.passed, total: corpus.total, cases: corpus.cases },
    appCdsArchives: { C: archive, D: jdkArchive },
    configurations: Object.fromEntries(CONFIGS.map((config) => [config.id, configurationResult(config, samples[config.id], census[config.id], warm[config.id])])),
    appCdsAfterEngineJarTouch: jarTouch,
  };
  writeFileSync(RESULTS, `${JSON.stringify(results, null, 2)}\n`);
  printSummary(results);
  console.log("\nafter the engine jar's mtime changes:");
  for (const [id, probe] of Object.entries(jarTouch)) {
    const shared = probe.census.dynamicArchive + probe.census.staticArchive;
    console.log(`${id}: ${shared} classes shared, ${probe.census.runtimeImage} from the runtime image; ${probe.rejection ?? "no CDS rejection logged"}`);
  }
  console.log(`wrote ${relative(process.cwd(), RESULTS) || RESULTS}`);
}

main().catch((error) => {
  console.error(`s2 failed: ${error.message}`);
  process.exit(1);
});
