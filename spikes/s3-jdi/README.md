# Spike S3: JDI line stepping

**Verdict: FAIL** (2026-12-06). Exactness passes, speed fails.

- Golden programs: **10/10 exact**, locally and in both sandbox snapshots, first recorder run, no expected-table changes.
- Speed: (a) p95 at N = 20,000 is **10,125 ms on snapshot G and 12,999 ms on jlink-cds** (5 cold runs each, 1 vCPU) against the 3,000 ms bar. The median on the faster host type alone is 6,271 ms.
- Largest N with (a) p95 ≤ 3 s: **G: none of 5,000 / 10,000 / 20,000. jlink-cds: 5,000**, but only because all 9 of its 5,000-step samples landed on the faster host type. Pooled over both snapshots, 5,000 steps has p95 4,733 ms (19 cold runs).
- The fallback (approximate instrumentation or a step cap) was not built. It needs a decision: see "Decision needed".

## Pass rule (locked plan)

> S3, JDI (2 days). **Pass:** 20,000 line steps with locals in ≤ 3 s p95; 10 golden programs exact. **Fail:** approximate instrumentation (labelled) or a 5,000-step cap.

Measured as: (a) p95 ≤ 3,000 ms at N = 20,000 on 1 vCPU on each snapshot, and 10/10 golden programs exact.

## What was built

| Path | What |
|---|---|
| `src/s3spike/Recorder.java` | Entry point: compile, launch, trace, write the recording, print a one-line JSON summary |
| `src/s3spike/PlayerCompiler.java` | In-memory javac (the S2 approach), class bytes kept in memory |
| `src/s3spike/ClassInfo.java` | Class-file parser: line table, local-variable table, per-line facts used by lazy reads |
| `src/s3spike/Session.java` | JDI launch, event loop, stdout/stderr capture, end of run |
| `src/s3spike/Tracer.java` | Per-stop reads and the delta-encoded recording |
| `src/s3spike/Programs.java`, `Json.java` | Step-count workload generator; JSON escaping |
| `trace.mjs` | Decoder and canonical trace-table renderer (the shape a browser replayer would use) |
| `s3.mjs` | Local driver: `build`, `golden`, `local`, `modes`, `render`, `report` |
| `sandbox.mjs` | Sandbox driver (S1 settings), budget ledger, `spend` from the Sandbox API |
| `golden/gNN-*/` | 10 golden programs and their hand-written `expected.txt` |

### Recorder

1. **Compile.** In-memory javac with `-g -proc:none -implicit:none -XDstringConcat=inline` (string `+` becomes a `StringBuilder` chain, so the debuggee runs no `invokedynamic` bootstrap). Classes go to a temp directory for the debuggee; `ClassInfo` parses the same bytes.
2. **Launch.** JDI launching connector `com.sun.jdi.CommandLineLaunch` (the default connector), `suspend=true`, debuggee flags `-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx384m -XX:+ExitOnOutOfMemoryError`.
   Why this connector: one debug run is one fresh JVM. The launching connector starts it suspended, wires JDWP over loopback itself (no port to pick, nothing to attach to) and returns the `Process` for stdout, stderr and the exit code. A socket attach or listen connector adds a port choice and a second launch path for no gain. Loopback works under `networkPolicy: "deny-all"`: 31 of 31 sandboxes ran.
3. **Step.** ClassPrepare for the main class, a breakpoint at `main` bci 0, then `StepRequest(STEP_LINE, STEP_INTO)` with class exclusion filters `java.*`, `javax.*`, `jdk.*`, `sun.*`, `com.sun.*`, suspend policy `SUSPEND_EVENT_THREAD`. JDK code is never stepped. Whether a player method called back from JDK code (for example `toString` from string concatenation) gets its stops was not tested: no golden program does it (F11).
4. **Per stop:** class, method, line, player-frame depth, the visible locals in slot order, `this`, and the statics of the declaring class. Values: primitives and Strings in full; arrays of primitives or Strings (and arrays of arrays, one level down) with their length and the first 64 elements; player objects with their fields one level deep (player superclass chain, root first); anything else as type plus identity id.
5. **Lazy reads** (default; `--reads all` is the naive baseline that re-reads everything at every stop). A value is re-read only when the class file says it can have changed:
   - a local is read when it becomes visible, or when the last line executed in its frame stores to its slot (`xstore`, `iinc`, wide forms). Between two stops in one frame only one line runs in that frame, because `STEP_LINE` stops on every line change and on every return into the frame;
   - the stack is not re-read when the stop is in the same method as the previous one, the previous line had no invoke, return or `athrow`, the bci is not 0 and not an exception-handler start;
   - arrays, player objects and statics are re-read only after a line that stores to an array, a field or a static, or invokes anything (a callee can write whatever it reaches).
   Both modes produce byte-identical recordings for all 10 golden programs and for the 500- and 20,000-step workloads (`s3.mjs golden` enforces it for the golden set, `s3.mjs modes` reports it for the workload).
6. **Output.** `System.out` and `System.err` of the debuggee are pipes. At every loop iteration (every event, or every 20 ms when idle) the recorder drains what is available, decodes UTF-8 incrementally, and writes the text into the recording just before the next stop. The debuggee is suspended at each stop and `System.out` is autoflush, so the text lands between the right two stops; the golden programs verify this for `println` (`print` without a newline is an F11 gap). Output is capped at 16 KiB characters (`outputTruncated` in the recording's `end`).
7. **Caps.** 20,000 stops (the next stop ends the run with `vm.exit(1)`, reason `cap`); 10 s watchdog (reason `timeout`, see finding F6); 16 KiB of output.
8. **End.** At VMDeath every stop is recorded. Jar v2 and later dispose the JDI connection there, on a daemon thread (tuning T4), then drain both streams to EOF and record the exit code.

### Recording format (v1)

One JSON object: `{"v":1,"main":"Main","methods":[{"c":class,"n":method,"f":file}],"events":[...],"end":{"reason","steps","exit","outputTruncated"}}`.

- A stop is an array `[line, methodIndex, depth, sets, order, heap]`; `0` means "none" in the middle and trailing "none" entries are dropped. A stop where nothing changed is `[line,m,d]`.
  - `sets`: `{name: value}` for the variables of this frame whose encoded value changed.
  - `order`: the full list of visible names, sent only when it changed; names not in it are dropped from that frame's environment.
  - `heap`: `{id: delta}` for objects first seen or changed at this stop: `{"t":type,"n":length,"e":[...]}` for a new array, `{"e":{"index":value}}` for changed elements, `{"t":type,"f":{field:value}}` for a new player object, `{"f":{field:value}}` for changed fields, `{"t":type}` for anything else.
  - Each depth has its own environment; returning to a smaller depth discards the deeper ones.
- Values: `int`, `short`, `byte` as JSON numbers; `boolean`; `null`; Strings as JSON strings; `{"c":"x"}` char, `{"j":"N"}` long, `{"d":"text"}` double, `{"f":"text"}` float; `{"r":id}` reference (JDWP unique id).
- Output: `{"out":text}` or `{"err":text}` events between stops.
- `trace.mjs` replays the events and renders the canonical trace table: one row per stop, `<n> <Class>.<method>:<line> d<depth> | name=value; ...`, object ids renumbered `#1, #2, ...` by first appearance, `java.lang.` dropped from type names.

### Timing points

- **(a)** from the caller's clock reading taken right before `exec` of the recorder JVM (`date +%s%N` in the sandbox shell; Node's `performance.timeOrigin + now()` locally; passed as `-Ds3.t0`) to the epoch time after the recording file is written. Covers recorder JVM start, compile, debuggee launch, stepping, exit and write.
- **(b)** VMStart to VMDeath, recorder clock.
- **(c)** recording bytes, raw and gzip, against the 2 MiB envelope cap (2,097,152 B).
- **(d)** billed `activeCpuDurationMs` per sandbox as returned by `sandbox.stop()` (the API's per-sandbox totals agree to the millisecond), and end-to-end client wall time from before `Sandbox.create` to the return of the first recording command.
- "cold" = the first recording in a fresh sandbox; "warm" = a later recording in the same sandbox. Every recording starts two fresh JVMs either way.

## Golden programs

All IB-style Java 17 (no `var`, records, lambdas, streams, switch arrows, text blocks, pattern matching). Each file ≤ 24 lines, each trace ≤ 31 steps.

| Program | Lines | Steps | Covers |
|---|---|---|---|
| g01-loops | 17 | 21 | `for`, `while`, `do`-`while`, one-line `for` header (init+condition, then update+condition per iteration), output |
| g02-nested | 11 | 21 | nested `for` loops, output inside the outer loop |
| g03-branches | 19 | 21 | `if` / `else if` / `else` chain, array literal, uninitialised local (`String grade;`) |
| g04-switch | 20 | 17 | old-style `switch` with `break`, fall-through and `default` |
| g05-methods | 23 | 15 | parameters and returns, a call inside an assignment (`int b = square(a) + 1;`), early `return` from a loop |
| g06-recursion | 14 | 18 | recursion to depth 5 (`sumTo(3)`), frames popping |
| g07-arrays | 15 | 20 | 1D and 2D arrays, element writes seen through the heap |
| g08-strings | 19 | 24 | `length`, `charAt`, `substring`, `indexOf`, `toUpperCase`, `equals`, `char` values |
| g09-exceptions | 24 | 21 | `throw` in a callee, `try`/`catch`/`finally`, the exception variable |
| g10-class | 13 + 14 | 31 | class with fields and constructor, instance method, `static int created = 0;` (its `<clinit>` step), a `for` header split over 3 lines (init, condition and update each a step) |

## Expected trace tables

Written by hand from Java semantics, JDWP `STEP_LINE`/`STEP_INTO` semantics and `javap -c -l` output (javac 17.0.21.1, `-g -proc:none -XDstringConcat=inline`) before any recorder existed. sha256 recorded here before the recorder's first run:

| File | sha256 |
|---|---|
| golden/g01-loops/expected.txt | a35cd759f9b072ca67f73fe938e4f0eb90b54393167f3ab926781e3207e3614e |
| golden/g02-nested/expected.txt | cbd67736c60c201187799e6727e6bd1e1b976e7340143617735d7403227883aa |
| golden/g03-branches/expected.txt | 571a9bd7b8760da51509030d9981974fa9198e221a595f10f8b4e33c94d3f180 |
| golden/g04-switch/expected.txt | 504fe8307c0382fefad204957000fe9313cfc1d9f97931d5e59e64b3afb09493 |
| golden/g05-methods/expected.txt | 2d59ada3c5a27ba6156e92f38fe3046ecd05b32a0c752641ad1583b99078a139 |
| golden/g06-recursion/expected.txt | 3ae87e5b146ae0a2474bbaec3af43c31bb046df22ba4a9b41be437f3383d57fa |
| golden/g07-arrays/expected.txt | 35c1796e28625f052facb5abfdeeaa7ba5afff59aa7324abf5f959cbb1d67751 |
| golden/g08-strings/expected.txt | 6370a6ee613aebc47cf5f5e8033a890d972d072eb2fc50e167073658c2845347 |
| golden/g09-exceptions/expected.txt | 828e1edd3c1b668a0d9a272bf9c8661528c6f861f39e1d47e4b51c73d79f3e64 |
| golden/g10-class/expected.txt | 4e460a61c2dec50568c371d98121f3a28f2641cc926d0f302b63e6e042b886bb |

Program sources at that time:

| File | sha256 |
|---|---|
| golden/g01-loops/Main.java | daa3bd41a3b70e1069aa93a76eb0dc81d95df26f440fe449180f4a8c899f2173 |
| golden/g02-nested/Main.java | aa6a125ae927ddd793942c5c31c2fe8d2c026cae5a795905a8e33620a2e34eea |
| golden/g03-branches/Main.java | 9ddae53a50fdb179a94580628f39f2becfba35168b29fade6c6e9844204effcc |
| golden/g04-switch/Main.java | da90c9a4da69f08017a804ad22d73158a2c8457eeb56d8ce65d3231e2d131242 |
| golden/g05-methods/Main.java | 53f3cbecd25bd4feb4c09a4670e20d0b2ed6949b6faf7c048f603a1c22638503 |
| golden/g06-recursion/Main.java | 421b1b7ac558df4b8591b269b155ef6586d2105f03f77c7324e729bc3643b525 |
| golden/g07-arrays/Main.java | 34a68ea8162a93978b3eee08e0eac5aff5f731f7c2bfb3610f0417644880a5a0 |
| golden/g08-strings/Main.java | 15996620f3b7060a631996d8ccb48a4f951bd02d815e2910602790ff144298d3 |
| golden/g09-exceptions/Main.java | 0627dc16bd2df2848e1d236cd06c89e06238693f74174ae381878d8e53c91489 |
| golden/g10-class/Counter.java | c5c9293be7d95bf92c4f79fdad1853b2772354c8e6cf261223a6109266f2939d |
| golden/g10-class/Main.java | ff98e5d8e3328fa17fccc084fcd3f227171bdf6ccc5397cafec90d3dd34dfb4f |

**Expected-table change log: none.** No table or program was changed after these hashes were recorded; all 10 tables matched on the recorder's first run.

| Where | Jar | Result |
|---|---|---|
| Local, macOS, Corretto 17.0.21.1 | v1, v2, v3 | 10/10 exact each time; lazy and naive recordings byte-identical |
| Sandbox G (dnf Corretto 17.0.21.1.2) | v1 | 10/10 exact |
| Sandbox jlink-cds (same build, jlink image) | v1 | 10/10 exact |

Jar versions: v1 waits for VMDisconnect after VMDeath (calibration runs); v2 disposes at VMDeath (all main sandbox runs); v3 only prints `null` for the VMDeath-based timings when a run has no VMDeath (local runs). The trace logic is the same in all three: the sandbox workload recordings have the same sha256 under v1 and v2.

## Results

### Sandbox (the verdict environment)

1 vCPU, `networkPolicy: "deny-all"`, `persistent: false`, a fresh sandbox per cold sample, sandboxes interleaved across the two snapshots. G = `snap_v3HCVLzivQQYhP3ShamWpyMyG0HM` (dnf Corretto 17.0.21.1.2). jlink-cds = `snap_fpBhez3LAXp9OVkDfs6ZML0jmA1d` (same build, jlink image with CDS archive; expires 2026-12-07T13:56Z, not rebuilt). Jar v2. Milliseconds; p95 is nearest rank, so for 5 to 10 samples it is the maximum.

**Snapshot G**

| N | Condition | Runs | (a) p50 | (a) p95 | (b) p50 | (b) p95 | Hosts 2.9 / 2.5 GHz |
|---|---|---|---|---|---|---|---|
| 5,000 | cold | 10 | 2,386 | 4,733 | 1,552 | 3,356 | 5 / 5 |
| 10,000 | warm | 5 | 3,542 | 5,270 | 2,905 | 4,456 | 3 / 2 |
| 20,000 | cold | 5 | 6,754 | 10,125 | 5,964 | 8,885 | 3 / 2 |

**Snapshot jlink-cds**

| N | Condition | Runs | (a) p50 | (a) p95 | (b) p50 | (b) p95 | Hosts 2.9 / 2.5 GHz |
|---|---|---|---|---|---|---|---|
| 5,000 | cold | 9 | 2,236 | 2,343 | 1,493 | 1,603 | 9 / 0 |
| 10,000 | warm | 5 | 3,392 | 7,144 | 2,847 | 6,251 | 3 / 2 |
| 20,000 | cold | 5 | 6,375 | 12,999 | 5,672 | 11,786 | 3 / 2 |

Calibration (jar v1, one sandbox per snapshot, adds ~316 ms of exit wait, see T4): G on a 2.9 GHz host: 20,000 cold 6,597 / warm 6,737; 10,000 3,831; 5,000 2,306. jlink-cds on a 2.5 GHz host: 20,000 cold 10,773; 10,000 5,614; 5,000 3,459.

**Host type decides the result, not the snapshot.** Every sandbox reported one of two CPUs: `Intel(R) Xeon(R) Processor @ 2.90GHz` or `@ 2.50GHz` (10 of 31 sandboxes, 32 %). Pooled over both snapshots (jar v2):

| N | Host | Runs | (a) p50 | (a) max | (b) p50 | Per stop | Fixed part, mean (JVM + compile + launch) |
|---|---|---|---|---|---|---|---|
| 5,000 | 2.9 GHz | 14 | 2,236 | 2,386 | 1,501 | 294 µs | 82 + 491 + 99 ms |
| 5,000 | 2.5 GHz | 5 | 4,156 | 4,733 | 3,087 | 540 µs | 170 + 712 + 145 ms |
| 10,000 | 2.9 GHz | 6 | 3,392 | 3,542 | 2,822 | 277 µs | 42 + 423 + 79 ms (warm) |
| 10,000 | 2.5 GHz | 4 | 5,270 | 7,144 | 4,456 | 511 µs | 64 + 598 + 111 ms (warm) |
| 20,000 | 2.9 GHz | 6 | 6,271 | 6,754 | 5,521 | 275 µs | 80 + 490 + 99 ms |
| 20,000 | 2.5 GHz | 4 | 10,125 | 12,999 | 8,885 | 499 µs | 193 + 760 + 141 ms |

"Per stop" = (time waiting for events + time in the tracer + time in resume) / N. On the faster host the per-stop cost alone is 5.5 s for 20,000 steps; the bar is 3 s for the whole run.

With about a third of sandboxes on the slower host, any p95 is set by the slower host. From the worst 5,000-step run (a 4,733 ms, b 3,356 ms, so 1,377 ms outside stepping and 0.67 ms per stop), (a) ≤ 3 s on that host needs N ≤ about 2,400. **This is a model estimate, not a measurement.**

Process CPU per recording (recorder + debuggee, from inside the sandbox): 20,000 steps 6.2 CPU-s (2.9 GHz) / 10.8 CPU-s (2.5 GHz); 5,000 steps 2.1 / 3.6 CPU-s.

End-to-end, client side, cold (create + upload jar + recording): 5,000 steps p50 4,584 ms, p95 7,714 ms (19 runs); 20,000 steps p50 9,080 ms, p95 15,423 ms (10 runs). `Sandbox.create` p50 803 ms, p95 1,448 ms (29).

### Local (macOS, M2, 8 cores)

30 interleaved rounds of 5,000 / 10,000 / 20,000 steps after 2 discarded warm-up rounds, jar v3, Corretto 17.0.21.1. The host was shared and under memory pressure: 1-minute load 5.6 to 7.8 during the runs, 6.4 to 6.8 GiB of 8 GiB swap in use. A first attempt was discarded: it stopped at round 27 when a 10,000-step run was cut by the watchdog during a load spike (1-minute load 61 to 75 in the minutes after).

| N | Runs | (a) p50 | (a) p95 | (a) max | (b) p50 | (b) p95 |
|---|---|---|---|---|---|---|
| 5,000 | 30 | 1,544 | 2,667 | 2,847 | 1,145 | 2,035 |
| 10,000 | 30 | 2,600 | 5,396 | 5,720 | 2,293 | 4,740 |
| 20,000 | 30 | 4,954 | 6,916 | 12,726 | 4,509 | 6,543 |

At 20,000 steps the phases (p50) are JVM start 38 ms, compile 186 ms, launch 68 ms, stepping 4,502 ms, exit 4 ms, write 6 ms; recorder CPU 3.9 s. The fastest of the 30 local 20,000-step runs took 3,994 ms: the bar is missed on 8 fast cores too.

Read modes at 20,000 steps (`s3.mjs modes`, 5 interleaved rounds, 1 warm-up, `results-local-modes.json`):

| Mode | What is read per stop | (a) p50 | (b) p50 | Frame reads | Value reads (slots) | Array reads |
|---|---|---|---|---|---|---|
| all (naive) | everything visible | 8,965 | 8,712 | 20,000 | 20,000 (119,486) | 59,997 |
| lazy (default) | what can have changed (T1) | 5,452 | 5,089 | 13,238 | 13,237 (13,237) | 19,896 |
| frames | stack depth only | 2,999 | 2,587 | 20,000 (not counted by the recorder) | 0 | 0 |
| none | nothing: step event and resume only | 2,783 | 2,487 | 0 | 0 | 0 |

`all` and `lazy` produced the same bytes in every round.

### Recording sizes

Identical across all runs of the same N on Linux (one sha256 per N over 2 snapshots and 2 jar versions: 5,000 `92203bdfaf8d4fc9`, 10,000 `e0992c6fd74d3284`, 20,000 `c72742255261e232`). macOS recordings differ only in JDWP object ids; the 20,000-step trace table rendered from a sandbox recording equals the local one row for row.

| N | Raw | Gzip | Raw vs 2 MiB envelope cap |
|---|---|---|---|
| 5,000 | 123,563 B | 11,148 B | 5.9 % |
| 10,000 | 253,913 B | 22,810 B | 12.1 % |
| 20,000 | 515,979 B | 47,020 B | 24.6 % |

The workload keeps 6 locals in scope (`args`, `values`, `totals`, `sum`, `r`, `c`) over 50-element arrays, so about 26 bytes per stop raw and 2.4 bytes per stop gzipped. Golden recordings are 545 to 1,591 bytes.

## Tuning log

| # | Change | Measured | Kept |
|---|---|---|---|
| T1 | Lazy reads from class-file facts instead of re-reading every visible local, array and object at every stop | local, 20,000 steps, 5 interleaved rounds: (a) p50 8,965 to 5,452 ms (-39 %), (b) 8,712 to 5,089 ms; value slots read 119,486 to 13,237, frame reads 20,000 to 13,238; same bytes | yes |
| T2 | `SUSPEND_ALL` instead of `SUSPEND_EVENT_THREAD` | local, 20,000 steps, 3 runs each: (a) p50 4,208 vs 4,039 ms (+4 %) | no |
| T3 | Debuggee `-Xint` | local, 3 runs each: (a) p50 4,238 vs 4,039 ms (+5 %) | no |
| T4 | Dispose the JDI connection at VMDeath (daemon thread) instead of waiting for VMDisconnect | sandbox: VMDeath-to-exit 315.5 to 319.8 ms in all 7 v1 recordings, 12 to 18 ms in all 39 v2 recordings; about 300 ms off every run. Local (macOS) was 3 to 6 ms before and after | yes |
| T5 | Batched `getValues` | already batched: one JDWP `StackFrame.GetValues` per stop. JDK 17 still performs one `GetOrSetLocal` safepoint per slot read (11,937 safepoints for 2,000 naive stops, `-Xlog:safepoint`); what helps is reading fewer slots (T1) | - |
| T6 | Cache visible variables per location | part of T1 (local-variable table parsed once per method, visibility tracked per frame) | yes |

Not tried, with the reason:

- **Breakpoints on every line instead of `STEP_LINE`.** They remove only the single-step overhead inside the debuggee, which sits inside the 62 to 176 µs per stop of event wait measured in the sandbox. The event, the frame read, the value read and the resume round trips stay, and exact `STEP_LINE` semantics (the stop on return into a caller mid-line, the stop at a handler) would need extra method-exit and exception events.
- **AppCDS archive for the recorder JVM, a raw JDWP client with pipelined commands, JDK 21, 2 vCPUs.** Outside the allowed tuning list or the budget. None is measured; see "Decision needed".
- **Sandbox floor with zero reads.** No budget left (293.1 of 300 CPU-s used). Locally, stepping with no reads at all takes 2,487 ms for 20,000 stops (b, p50), 124 µs per stop for the step event and the resume alone, 49 % of the lazy run in the same rounds. Applying that ratio to the faster sandbox host gives about 2.7 s of stepping plus 0.7 s of start-up at 20,000 steps, still over 3 s: an estimate, not a measurement.

## Spend

From the Sandbox API, sandboxes tagged `purpose=farm-bots-spike-s3`, checked 2026-12-06T15:28:57Z: **31 creations, 293,063 ms billed active CPU (293.1 CPU-s)**, all stopped, none persistent. No snapshot created or deleted; the jlink-cds snapshot was still valid, so it was not rebuilt. Budget: 90 creations / 300 CPU-s. Month total with S3: 173 creations, 714.6 CPU-s (of 5,000 and 18,000).

| Sandboxes | Plan | Count | Billed CPU p50 / max |
|---|---|---|---|
| cal-g, cal-jlink | 20k, 20k, 10k, 5k + golden / 20k, 10k, 5k + golden | 2 | 27.5 s / 30.2 s |
| main-g-a, main-j-a | 20k cold, 10k warm | 10 | 12.6 s and 11.1 s / 21.8 s |
| main-g-b, main-j-b | 5k cold | 19 | 4.7 s and 3.6 s / 8.0 s |

The plan asked for 30 cold runs at 20,000 and 10 each at 5,000 and 10,000 per snapshot. At 6 to 22 CPU-s per 20,000-step sandbox the 20,000-step runs alone come to about 600 CPU-s, twice the budget, so the samples were cut to 5 cold 20,000-step runs, 5 warm 10,000-step runs and 9 or 10 cold 5,000-step runs per snapshot. The 20,000-step verdict does not depend on the cut: the fastest of all 13 runs at 20,000 steps took 6,143 ms.

## Findings for M1 step 11

- **F1. Exact traces are achievable with JDI.** 10/10 golden tables matched, written before the recorder existed, including the subtle steps: the closing brace of a `void` method, a one-line `for` header stepping as init+condition then update+condition, a split header stepping each part, `break;` as its own step, `finally` copies with a step on the `finally`'s closing brace, one `<clinit>` step for `static int created = 0;`, the constructor's first stop on its declaration line (implicit `super()`), the stop on return into a caller in the middle of `int b = square(a) + 1;`, and the handler stop on the `catch` line.
- **F2. Speed is bounded by JDWP round trips, not by the tracer.** Each stop costs an event, a frame read when the stack may have changed, a value read when something changed, and a resume, each a cross-process round trip on one vCPU: 275 to 294 µs per stop on the 2.9 GHz host, 499 to 540 µs on the 2.5 GHz host. Lazy reads already cut reads to 13,238 frame reads and 13,237 one-slot value reads per 20,000 stops.
- **F3. JDK 17 local reads are safepoints.** Every slot read by `StackFrame.getValues` is a JVMTI `GetOrSetLocal` VM operation at a safepoint in the debuggee. Read only what can have changed (T1's rules are sound for single-threaded player code).
- **F4. Vercel Sandbox hosts differ by up to 2x.** Two CPU types appeared, 2.9 GHz (68 %) and 2.5 GHz (32 %); the slower took 1.6 to 2.1x as long and burned 1.7x the CPU for the same recording. Every latency budget for sandbox runs (normal runs too) has to be checked against the slower host, and p95 needs enough samples to include it.
- **F5. On Linux the debuggee's exit took ~316 ms after VMDeath with the debugger still connected** (7 of 7 runs; 3 to 6 ms on macOS). Disposing the connection at VMDeath removes it (T4). Cause, inferred and not traced: HotSpot's exit waits up to 300 ms for threads still in native code, and the JDWP socket reader is one until a packet or EOF wakes it.
- **F6. The spike's 10 s watchdog was only checked when no event arrived for 20 ms.** A program that keeps stepping is not cut off on time: two slow-host 20,000-step runs stepped for 11.3 and 11.8 s, and one local run under load was cut only at 14.6 s. M1 must enforce the deadline from a timer thread (`vm.exit`, then destroy the process).
- **F7. The exclusion filters must add `farmbots.*`** so engine code is never stepped; engine calls then appear as single steps of the player line.
- **F8. Recordings are small and deterministic.** 20,000 stops = 516 KB raw / 47 KB gzip, well under the 1.5 MB trace cap and 2 MB envelope. Same bytes on every Linux run; only object ids differ across operating systems, so golden checks should compare rendered tables, not bytes.
- **F9. Debug runs are CPU-expensive.** A cold 5,000-step debug run bills 3.0 to 8.0 CPU-s per sandbox (p50 3.6 on jlink-cds, 4.7 on G). At 5 CPU-h per month that is roughly 4,000 such runs; 20,000-step runs cost 2 to 3x more.
- **F10. Startup is a quarter to a third of a 5,000-step run.** JVM start + in-process javac + debuggee launch is 0.6 to 0.7 s on the faster host and 1.0 to 1.1 s cold on the slower one (javac alone 0.39 to 0.92 s). Unmeasured candidates: a recorder AppCDS archive baked into the snapshot; reusing the normal run's class files, compiled with `-g` once.
- **F11. Golden gaps to close in M1:** a player method called back from JDK code (`toString` through string concatenation or `println(Object)`), an uncaught exception ending the program, `System.exit`, output without a trailing newline, and a program that hits the step cap. None is in this golden set.

## Decision needed

The plan's fail branch is "approximate instrumentation (labelled) or a 5,000-step cap". The data says **a 5,000-step cap does not meet 3 s p95 either**: on the slower host type 5,000 steps took 3,118 to 4,733 ms. The options:

1. **Approximate instrumentation (labelled), with this JDI recorder kept as the test oracle** (recommended). Probes inside the player's own process remove the per-step round trip, the only thing that can bring 20,000 steps near 3 s. The recorder from this spike then produces reference traces offline (no time limit), so instrumented traces are checked against JDI on the golden set and on generated programs; every remaining difference is either fixed or shown with the "approximate" label. Cost: its own short spike (speed and golden match) before M1 step 11; source-level probes need no new dependency, bytecode-level probes on JDK 17 would need ASM (not on the approved list).
2. **Exact JDI with a lower cap**: about 2,400 steps for 3 s p95 (model estimate, unmeasured), or 5,000 steps with a debug-run budget of 5 s p95 (measured pooled maximum 4,733 ms). Least new work; a 2,400-step cap fits a bubble sort of about 35 random elements (about 1,600 line steps for 30 elements and 4,400 for 50, counted from the loop structure).
3. **More JDI engineering** (raw JDWP client with pipelining, recorder AppCDS, JDK 21, 2 vCPUs): unmeasured, needs budget, and F2 makes 20,000 steps in 3 s unlikely on the slower host.

## Reproduce

```sh
node spikes/s3-jdi/s3.mjs build                       # jar into spikes/s3-jdi/build/
node spikes/s3-jdi/s3.mjs golden                      # 10 programs x 2 read modes vs expected.txt
node spikes/s3-jdi/s3.mjs local                       # 30 rounds x {5k,10k,20k}, 2 warm-ups discarded
node spikes/s3-jdi/s3.mjs modes --samples 5 --warmups 1 --ns 20000   # read modes lazy/all/frames/none
node spikes/s3-jdi/s3.mjs render <recording.json>     # trace table
node --env-file=.env.local spikes/s3-jdi/sandbox.mjs run <snapshotId> <label> <count> <plan> [--calibrate]
node --env-file=.env.local spikes/s3-jdi/sandbox.mjs spend
node spikes/s3-jdi/s3.mjs report                      # results.json
```

`sandbox.mjs` refuses a new sandbox when the ledger plus the worst cost seen for that plan (+10 %) would pass 300 CPU-s, or past 90 creations, or while `build/STOP` exists.

## Files

- `results.json`: verdict, per snapshot and N statistics (main and calibration, cold and warm), golden results, local summary, billed CPU, spend.
- `results-local.json`: every local run. `results-local-modes.json`: the read-mode runs.
- `results-sandbox-cal-g.json`, `results-sandbox-cal-jlink.json`, `results-sandbox-main-{g,j}-{a,b}.json`: every sandbox run with its summary line, host CPU and billed CPU. `results-sandbox-spend.json`: the API spend check. `sandbox-ledger.json`: the budget ledger.
- `golden-results.json`: the last local golden run.
