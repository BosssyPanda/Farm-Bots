# Spike S2: in-process compile + Gate, cold

**Question.** Can one fresh JVM compile a player's `Strategy` with javac in-process, run the
symbol-resolved Gate over the attributed trees, generate bytecode to memory, define it in a fresh
class loader and run it, with **cold p95 <= 1.5 s on 1 vCPU**? Plan fallback if not: an AppCDS
archive in snapshot G.

**Verdict: PASS locally, by a wide margin; the authoritative 1-vCPU number is pending S1.**

- Config B uses the plan's production flags. Cold p95 is **236.9 ms**, 6.3x under the limit, and CPU-time p95 is **336 ms**, 4.5x under.
- AppCDS is **not needed** to pass. It cuts cold p50 by 35% (197.7 to 128.9 ms) and CPU by 31% (272 to 188 ms).
- If AppCDS is adopted, use the **JDK-only static archive (D)**, not a dynamic archive (C). The plan uploads `farmbots.jar` on every run, and CDS rejects C's archive whole as soon as that jar gets a new mtime, falling back silently to B. D records no app jars and survives the upload.

## Results

Measured 2026-12-06 on an Apple M2 (8 cores, 8 GB) running Corretto 17.0.21.1. Each configuration got 30 cold samples, interleaved. The raw data is in [results.json](results.json).

**Cold total, spawn to exit (ms).** CPU is `ProcessHandle` total CPU time at the end of `main`.

| Config | JVM flags | p50 | p95 | max | mean | CPU p50 / p95 | p95 <= 1500 |
|---|---|---|---|---|---|---|---|
| A | defaults (G1, C1+C2, 8 CPUs), only `-Xmx384m` added | 237.4 | 308.2 | 315.7 | 244.0 | 438 / 611 | pass |
| B | `-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx384m -XX:ActiveProcessorCount=1 -Xshare:auto` | 197.7 | 236.9 | 270.9 | 203.4 | 272 / 336 | pass |
| C | B + `-XX:SharedArchiveFile=build/s2.jsa` (dynamic, 11.3 MB) | 129.0 | 136.1 | 145.6 | 130.1 | 188 / 200 | pass |
| D | B + `-XX:SharedArchiveFile=build/s2-jdk.jsa` (static, JDK classes only, 20.3 MB); not in the brief | 128.9 | 161.9 | 224.3 | 133.9 | 188 / 241 | pass |

An earlier full run gave B p95 309.7 ms, A p95 387 ms with one A outlier at 750.4 ms, C p95
208.3 ms and D p95 195.1 ms. It used the same measurement code; the only later change was to how
the driver reports host swap. Every configuration passed both runs. The spread is attributed to
host load: the load average was 2.5 to 3.1 and 5.8 of 7 GB swap was in use.

**Phase breakdown, p50 (ms).** The phases add up to the total.

| Phase | What it covers | A | B | C | D |
|---|---|---|---|---|---|
| spawn to main | exec, JVM boot, module graph, main class | 39 | 38 | 39 | 39 |
| setup | `ToolProvider`, file manager, `getTask` | 30.1 | 27.1 | 11.8 | 11.8 |
| parse | javac context init + parse | 56.4 | 51.8 | 13.6 | 13.4 |
| analyze | enter, attribution, flow | 75.2 | 61.4 | 49.3 | 49.0 |
| gate | TreePathScanner over the attributed trees | 1.8 | 1.6 | 0.9 | 1.3 |
| generate | desugar + class files to memory | 10.6 | 8.9 | 7.4 | 7.5 |
| define + run | fresh loader, reflection, `run()` | 0.8 | 0.7 | 0.7 | 0.8 |
| tail | MXBean/CPU read, JSON line, JVM shutdown | 23.6 | 8.5 | 6.2 | 6.1 |

**Which phase dominates.** javac's own cold start (setup + parse + analyze) is 140.3 of B's 197.7 ms (71%). JVM startup is 19%. The Gate is 0.8% and the run is 0.4%. CDS attacks exactly the javac share: setup + parse falls from 78.9 to 25.2 ms (B to D).

**Warm reference.** A second compile + Gate + run inside the same JVM takes 59.1 (A), 31.4 (B), 19.3 (C) and 19.3 (D) ms.

**Where the classes come from.** One run per configuration with `-Xlog:class+load`.

| Config | total | static archive | dynamic archive | runtime image (jrt) | app jars | defined at runtime |
|---|---|---|---|---|---|---|
| A | 2,624 | 928 | 0 | 1,430 | 18 | 248 |
| B | 2,620 | 925 | 0 | 1,429 | 18 | 248 |
| C | 2,591 | 923 | 1,644 | 0 | 0 | 24 |
| D | 2,586 | 2,547 | 0 | 0 | 18 | 21 |

**Archives after the engine jar is re-uploaded.** The probe gives `dist/farmbots.jar` an mtime 60 s later with the same bytes, which is what a per-run upload does.

| Archive | Result |
|---|---|
| C (dynamic) | Rejected whole: `A jar file is not the one used while building the shared archive file: dist/farmbots.jar`. 925 classes shared, 1,429 from jrt, so it is B again, and `-Xshare:auto` logs this only under `-Xlog:cds`. |
| D (static, JDK only) | Unaffected: 2,547 classes shared, 0 from jrt, no rejection. |

### What "1 vCPU" means for these numbers

`-XX:ActiveProcessorCount=1` makes HotSpot size itself for one CPU: GC threads, compiler threads and
parallelism. macOS still schedules the JIT thread and the main thread on different cores of the
8-core M2, so B on the M2 approximates a 1-vCPU microVM but does not equal one. A single vCPU has to
serialize every thread, so its wall time is at least the process's CPU time. B's CPU time is p50
272 ms and p95 336 ms, read before JVM shutdown. On manual runs it agrees with `/usr/bin/time`
user+sys to within 17 ms (`ProcessHandle` 277 to 288 ms vs `time` 260 to 280 ms, which has 10 ms
resolution).

For B to miss 1.5 s at p95, the sandbox's vCPU would have to be roughly 4.5x slower per thread than
an M2 performance core, plus any I/O stalls. That is an estimate from measured CPU time, not a
measurement.

S1 found the sandbox to be Amazon Linux 2023 on x86_64; its per-core speed is unknown here. The
authoritative number comes from running `dist/` there, using the commands below.

## Corpus: 33/33

Columns are 1-based and count characters in the text the player typed, without the import prefix.
Every expectation names its column by a token on the expected line, so positions are checked
against the player's own text.

| Case | Outcome | Code at line:col | Result |
|---|---|---|---|
| accept-benchmark-program | accepted, ran | - | pass |
| accept-plain-loops | accepted, ran | - | pass |
| accept-banned-words-in-comments | accepted, ran | - | pass |
| accept-banned-words-in-strings | accepted, ran | - | pass |
| accept-own-class-named-system | accepted, ran | - | pass |
| accept-own-method-named-exit | accepted, ran | - | pass |
| accept-catch-specific-exception | accepted, ran | - | pass |
| deny-system-exit | denied | `system-control` at 4:9 | pass |
| deny-system-exit-unicode-escape (`System.exit`) | denied | `system-control` at 3:9 | pass |
| deny-system-exit-smuggled-out-of-a-comment (`// \u000a System.exit(0);`) | denied | `system-control` at 3:35 | pass |
| deny-system-exit-method-reference | denied | `system-control` at 3:47 | pass |
| deny-system-exit-static-import | denied | `system-control` at 4:9 | pass |
| deny-system-exit-in-lambda | denied | `system-control` at 3:31 | pass |
| deny-system-getenv | denied | `system-control` at 3:23 | pass |
| deny-class-forname | denied | `class-loading` at 4:13 | pass |
| deny-reflection-type (`java.lang.reflect.Method m = null;`) | denied | `reflection` at 3:9 | pass |
| deny-reflection-through-call-chain | denied | `reflection` at 3:23 | pass |
| deny-reflection-type-inferred-by-var | denied | `reflection` at 3:9 | pass |
| deny-new-thread | denied | `threads` at 3:9 | pass |
| deny-class-extending-thread | denied | `threads` at 2:33 | pass |
| deny-runtime | denied | `runtime` at 3:21 | pass |
| deny-runtime-on-line-1 | denied | `runtime` at 1:37 | pass |
| deny-file | denied | `file-io` at 3:25 | pass |
| deny-nio-files | denied | `file-io` at 3:23 | pass |
| deny-network | denied | `network` at 3:9 | pass |
| deny-catch-throwable | denied | `catch-throwable` at 5:18 | pass |
| deny-multi-catch-with-error (`catch (Error \| RuntimeException e)`) | denied | `catch-throwable` at 5:18 | pass |
| deny-native-method | denied | `native-method` at 2:5 | pass |
| compile-error-import-engine-internals (`import farmbots.core.*;`) | compile error | `compiler.err.package.not.visible` at 1:16 | pass |
| compile-error-qualified-engine-internals (`farmbots.core.Secret`) | compile error | `compiler.err.package.not.visible` at 3:17 | pass |
| compile-error-type-mismatch-line-1 | compile error | `compiler.err.prob.found.req` at 1:40 | pass |
| compile-error-type-mismatch-line-1-after-tab | compile error | `compiler.err.prob.found.req` at 1:37 | pass |
| compile-error-type-mismatch-line-5 | compile error | `compiler.err.prob.found.req` at 5:21 | pass |

## Commands

**macOS, from the repo root.** This builds, runs the corpus, builds both archives, takes 30 samples
for each of A, B, C and D, then runs the probes. It took 33 s on the M2.

```bash
node spikes/s2-compile-gate/run.mjs            # --samples N to shorten
```

**Linux or the sandbox: the same measurement, one line.** Upload `run.mjs`, `dist/s2-spike.jar` and
`dist/farmbots.jar`, keeping the `dist/` layout, for example under `/vercel/sandbox/s2/`. It needs a
JDK 17 `java` on PATH or in `JAVA_HOME` (G's dnf Corretto is on PATH) and Node 18 or later (G has
node24). It makes about 150 JVM launches, so give the sandbox a timeout of at least 10 minutes on
1 vCPU (estimate). It writes `results.json` next to `run.mjs`.

```bash
cd /vercel/sandbox/s2 && node run.mjs --prebuilt
```

This `--prebuilt` path was checked from a bare copy with no repo, `JAVA_HOME` unset and `java` taken
from PATH: corpus 33/33 and all configurations ran.

**Fresh sandbox per sample.** This uses S1's existing harness with S1's `RUN_JVM_FLAGS`, which are
B's flags with `-XX:+ExitOnOutOfMemoryError` in place of `-XX:ActiveProcessorCount=1`. Each run's
last output line is S2's phase JSON, 253 to 254 characters, inside S1's 400-character output cap.

```bash
node --env-file=.env.local spikes/s1-sandbox/s1.mjs measure <snapshotId> 30 spikes/s2-compile-gate/dist -- -p /vercel/sandbox -m s2spike measure
```

**One JVM by hand, from this folder.**

```bash
java -XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx384m -p dist -m s2spike measure     # one JSON line, cold
java -Xmx384m -p dist -m s2spike measure 2                                            # iteration 2 is warm
java -Xmx384m -p dist -m s2spike corpus                                               # exit 1 unless 33/33
```

## Method

- **Pipeline (`PlayerCompiler`).** The harness prepends `import farmbots.api.*; ` to line 1 with no newline. It then runs `JavacTask` `parse()`, `analyze()`, the Gate and `generate()` into a `ForwardingJavaFileManager` that keeps class files in memory. Player code compiles in the unnamed module against `--module-path farmbots.jar --add-modules farmbots`, with options `-proc:none` and an empty class path. The engine jar is the one the running `farmbots` module was loaded from.
- **Run (`S2Spike`).** A fresh child-first `ClassLoader` per run defines the classes, then `new Strategy().run(drone, farm)` executes on a 5x5 farm. Player stdout is captured, so the engine's stdout carries only result lines.
- **Workload.** `Corpus.BENCHMARK` is a 45-line beginner `Strategy`: nested loops, an array, a hand-written selection sort, helper methods, string concatenation and `println`. Its output, `even field: 25 harvested`, was verified on every sample.
- **Timing.**
  - Total is Node `process.hrtime.bigint()` from `spawn` to the child's `exit` event.
  - Phases are `System.nanoTime()` boundaries inside the JVM.
  - Spawn-to-main is the JVM's `System.currentTimeMillis()` at main entry minus `Date.now()` just before spawn, at 1 ms resolution.
  - Tail is whatever remains.
- **Sampling.**
  - Each configuration gets 2 discarded warm-ups, then 30 rounds of A, B, C, D in turn, so host drift hits every configuration alike.
  - JVMs start cold; the OS page cache is warm.
  - p95 is nearest-rank, the same method S1 uses: for 30 samples it is the 29th smallest value.
- **Archives.**
  - C: `-XX:ArchiveClassesAtExit` on a `train` run (corpus + one measure) with B's flags.
  - D: `-XX:DumpLoadedClassList` on the same `train` run, with the 27 entries owned by the app jars removed, then `-Xshare:dump`.
- **Config A.** A carries `-Xmx384m` because the host was under heavy swap. That is its only deviation from JVM defaults.
- **RuntimeMXBean start time.** `RuntimeMXBean.getStartTime()`, used for the requested `jvmStartToMainMs`, puts main at 16 to 18 ms (p50). Spawn-to-main is 38 to 39 ms. So the MXBean start time is taken about 21 ms after the process starts, and spawn-to-main is the meaningful startup number. Reading the MXBean costs 1.9 to 3.4 ms; that cost sits in "tail".

## The Gate (seed for M1)

- **Where it runs.** After `analyze()`, a `TreePathScanner` calls `Trees.getElement(path)` on every identifier, member select, member reference and `new` expression. It checks the resolved element, its enclosing types and its package.
- **What gets caught.** `System.exit`, `System::exit`, statically imported calls, lambda bodies, a `var` whose inferred type is `java.lang.reflect.Method`, and a `\u000a` that ends a `//` comment early.
- **What stays allowed.** A player class named `System`, a helper named `exit`, and banned words inside comments or strings.
- **Rule ids:**
  - `system-control`: `System#exit`, `getenv`, `getProperty`, `setProperty`, `setOut`, `setErr`, `setIn`, `load`, `loadLibrary`
  - `runtime`
  - `threads`: `Thread`, `ThreadGroup`
  - `processes`: `ProcessBuilder`
  - `class-loading`: `Class#forName`, `ClassLoader`
  - `reflection`: `java.lang.reflect.*`, `java.lang.invoke.*`
  - `file-io`: `java.io.File*`, `RandomAccessFile`, `java.nio.file.*`
  - `network`: `java.net.*`
  - `catch-throwable`: `Throwable` or `Error`, including multi-catch
  - `native-method`
- **Reporting.** Each denied reference is reported once; its qualifiers are not re-reported.

## javac API gotchas

1. **`Diagnostic.getColumnNumber()` expands tabs to multiples of 8.** It calls `DiagnosticSource.getColumnNumber(pos, expandTabs=true)`. For `public class Strategy {<TAB>int count = "five";`, javac itself reports `1:61` (checked with `-XDrawDiagnostics` on the prefixed text). Subtracting the 23-character prefix gives 38, but the editor column is 37. The fix: take `getPosition()`, a character offset, subtract the prefix, and compute line and column from the player's text. Gate violations use the same mapping.
2. **Trees that javac synthesizes have no position.** For `var`, `Attr.setSyntheticVariableType` inserts the inferred type at `Position.NOPOS`. The Gate sees it, which is good because inferred types are checked, but `getStartPosition` returns -1. The Gate therefore falls back to the nearest enclosing tree that has a position: the `var` declaration (3:9).
3. **Static imports carry no symbol.** The `System.exit` select inside `import static` has no symbol on its tree, so the violation lands on the call `exit(0)` (4:9), not on the import.
4. **Positions are raw offsets.** A `\u000a` inside a `//` comment ends the comment for the compiler but is not a line break in the editor. The code after it is reported on the comment's own line (3:35), which is where the player sees it.
5. **The default class path is the working directory.** If `CLASS_PATH` is left unset, stray `.java` or `.class` files in the engine's working directory join the player's compile, so it is set to an empty list. For the same reason the run loader is child-first for the player's own class names, so a stale `Strategy.class` cannot shadow the fresh bytes.
6. **The source object must be named `Strategy.java`.** `SimpleJavaFileObject.isNameCompatible` checks this, and javac rejects a public class otherwise. `-proc:none` stops annotation-processor discovery on every compile.

## For M1 (observed, not built here)

- **The brief's deny list is a blocklist.** It does not stop `Class#getResourceAsStream` (which reads the engine's class files). It does not stop `java.util.Timer`, executors or parallel streams, which start threads without naming `Thread`. It does not stop `System#getProperties` or `clearProperty`, or `ProcessHandle`, which can destroy other processes. An allowlist over owner types and packages closes these gaps, and the symbol machinery here supports one unchanged.
- **AppCDS, if adopted, should be a JDK-only static archive built from a class list (D), stored in G.** CDS validates the size and mtime of every jar an archive recorded. Re-uploading the jar per run invalidates any archive that recorded it, and `-Xshare:auto` hides the rejection unless `-Xlog:cds` is on. D needs rebuilding only when G's JDK changes.

## Files

| Path | Role |
|---|---|
| `run.mjs` | Driver: build, corpus, archives, census, samples, probes, `results.json` |
| `src/s2spike/PlayerCompiler.java` | javac pipeline: prefix, module path, in-memory output, source map |
| `src/s2spike/Gate.java` | Symbol-resolved Gate |
| `src/s2spike/Corpus.java` | The 33 cases and the benchmark program |
| `src/s2spike/S2Spike.java` | CLI (`measure`, `corpus`, `train`), define + run, JSON lines |
| `stub/src/` | Stub `farmbots` module: exports `farmbots.api` (`Drone`, `Farm`, `Direction`) and keeps `farmbots.core.Secret` hidden |
| `stub/farmbots.jar`, `dist/farmbots.jar` (3.8 KB), `dist/s2-spike.jar` (38 KB) | Built artifacts, JDK only. Rebuilding gives them new mtimes, which invalidates archive C. |
| `results.json` | Raw output of the last run |
| `build/` | Gitignored: classes, archives, class-load and CDS logs |
