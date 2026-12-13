# M1 spikes

Pass/fail record for the M1 step 0 spikes in the locked plan. Raw data lives next to each spike's code. Spike IDs S1-S3 are not bug IDs S1-S9 ([bugs.md](bugs.md)).

## Spike S1: Vercel Sandbox cost and latency

- Date: 2026-12-06. Code and raw results: `spikes/s1-sandbox/` (`s1.mjs`, `results-*.json`, `*.log`).
- Setup: `@vercel/sandbox` 2.2.1, Hobby plan, region iad1, `vcpus: 1`, `networkPolicy: "deny-all"`, `persistent: false`. Run flags: `-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx384m -XX:+ExitOnOutOfMemoryError`.
- Client: a laptop in Hong Kong. Every SDK call pays a WAN round trip to iad1 (`rttMs`, p50 about 600 ms per command), so latency figures are an upper bound for a Vercel Function in iad1. Billed CPU (`activeCpuDurationMs`) is measured on Vercel's side and does not depend on where the client is.
- Workload proxy (until spike S2's jar exists): `java Probe.java`, which compiles a player-style source file in memory with `jdk.compiler` and runs it in the same JVM, the same shape as the planned in-process compile. `spikes/s1-sandbox/probe/Probe.java`.

### Snapshot candidates

| Candidate | How it is built | Snapshot size | Java |
|---|---|---|---|
| G (plan spec) | `dnf install java-17-amazon-corretto-devel` | 0.636 GB | Corretto 17.0.21.1, `jdk.compiler` + `jdk.jdi` present |
| G-jlink-cds | Same Corretto 17.0.21.1 tarball (sha256 checked), unpacked in RAM (tmpfs), `jlink --add-modules java.se,jdk.compiler,jdk.jdi,jdk.jdwp.agent,jdk.zipfs,jdk.unsupported --strip-java-debug-attributes --no-man-pages --no-header-files --generate-cds-archive`; only the 121 MB runtime reaches disk | 0.308 GB | Corretto 17.0.21.1, `jdk.compiler` + `jdk.jdi` present |

Removing the dnf cache after install does not shrink G (still 0.636 GB): the sandbox disk does not support discard (`fstrim: the discard operation is not supported`), so freed blocks stay in the snapshot.

### Where the billed CPU goes (boot only: create, run `true`, stop; 6 runs each)

| Boot source | Snapshot size | CPU p50 | CPU range |
|---|---|---|---|
| Bare `node24` image | none | 770 ms | 740-897 ms |
| Snapshot of the unchanged image | 0.263 GB | 1,313 ms | 963-1,507 ms |
| G | 0.636 GB | 2,150 ms | 749-2,449 ms |
| G-jlink without CDS | 0.302 GB | 1,306 ms | 1,225-2,030 ms |
| G-jlink-cds | 0.308 GB | 1,597 ms | 1,345-2,006 ms |

Inside the guest, `/proc/stat` shows about 1.1 s busy for a G boot, against 3.25 s billed: most of the extra cost is on the host and grows with snapshot size.

### Results against the pass criteria (proxy workload, 8 cold runs per candidate)

| Criterion | Limit | G | G-jlink-cds |
|---|---|---|---|
| Snapshot size | ≤ 2 GB | 0.636 GB, pass | 0.308 GB, pass |
| Create p50 | ≤ 1.5 s | 0.70 s, pass | 0.52 s, pass |
| End-to-end p50 | ≤ 4.5 s | 2.30 s, pass | 2.20 s, pass |
| End-to-end p95 | ≤ 9 s | 2.98 s, pass | 3.05 s, pass |
| CPU per run | ≤ 3 CPU-s | p50 2.86 s, mean 3.01 s, max 4.15 s: **fail** | p50 1.88 s, mean 2.12 s, max 3.14 s (1 of 8 above 3 s) |
| Network blocked | deny-all | curl exit 6 (host not resolved), pass | same snapshot policy, pass |
| Runs/month at 5 CPU-h (mean) | ≥ 5,000 so creations bind first | 5,980 | 8,498 |

### Real workload: spike S2's jars (30 cold runs per candidate)

`java -p /vercel/sandbox -m s2spike measure` with spike S2's `s2-spike.jar` and `farmbots.jar` uploaded per run (42 KB; built by `node spikes/s2-compile-gate/run.mjs`, not committed): javac in-process compile, symbol-resolved Gate, bytecode to memory, fresh class loader, run. Raw data: `results-measure-dist-*.json`.

| Measure | G | G-jlink-cds | Limit |
|---|---|---|---|
| Succeeded | 30/30 | 30/30 | |
| Create p50 | 726 ms | 579 ms | ≤ 1.5 s |
| End-to-end p50 / p95 | 2.80 / 4.07 s | 2.95 / 5.04 s | ≤ 4.5 / ≤ 9 s |
| Billed CPU p50 / mean / p95 / max | 3.05 / 3.10 / 4.33 / 4.51 s | 2.03 / 2.18 / 3.12 / 3.16 s | ≤ 3 CPU-s per run |
| Runs/month at 5 CPU-h (mean) | 5,808 | 8,260 | ≥ 5,000 |
| In-JVM cold time p50 / p95 (spike S2's criterion) | 642 / 1,020 ms | 598 / 1,182 ms | ≤ 1.5 s |

### Verdict

- With the plan's G: **fail** on CPU (mean 3.10 s). Monthly runs would be CPU-bound at about 5,800, and the M1 harness (20-40 hidden cases per objective, frames) adds CPU on top of this workload.
- With G-jlink-cds: **pass** at p50 and mean (mean 2.18 s, so creations, not CPU, bind first); 2 of 30 runs were slightly over 3 s (p95 3.12 s). It keeps one fresh microVM per run.
- **User ruling 2026-12-06:** the golden snapshot switches to G-jlink-cds, one fresh microVM per run (AGENTS.md §2 and §5.2). The plan's fail path (pooled warm sandboxes) is not taken.

### Spend

142 sandbox creations (2.8% of the 5,000 monthly quota) and 421.5 CPU-s billed, builds included (2.3% of 5 CPU-h), per the Sandbox API's per-sandbox totals on 2026-12-06. Six spike snapshots exist (about 2.8 GB); experiment snapshots expire after 1 day, G and one superseded lean build after 14 days.

## Spike S2: in-process gate + compile

- Date: 2026-12-06. Code, method and local data: `spikes/s2-compile-gate/` (`README.md`, `results.json`, `src/s2spike/`, `run.mjs`).
- Criterion: cold p95 ≤ 1.5 s on 1 vCPU for one fresh JVM that compiles a player's `Strategy` with javac in-process, runs the symbol-resolved Gate over the attributed trees, generates bytecode to memory, defines it in a fresh class loader and runs it.
- Gate corpus: 33/33 correct (7 accept, 21 deny, 5 compile errors), with exact line and column, including a unicode-escaped `System.exit`, a `\u000a` smuggled out of a comment, method references, static imports, lambdas and reflection through an inferred `var`.
- Local (Apple M2, plan flags, 30 cold runs): p95 237 ms.
- Sandbox (1 vCPU, 30 cold runs per snapshot, table above): p95 1,020 ms on G and 1,182 ms on G-jlink-cds. **Pass** on both.
- javac's own cold start (setup + parse + analyze) is about 70% of the time; the Gate is under 1%.
- Findings for M1:
  - A dynamic AppCDS archive is rejected whole whenever `farmbots.jar` gets a new mtime, which a per-run upload causes, and `-Xshare:auto` hides the fallback. If G gets an application archive, use a static archive of JDK classes only (it survives the upload; locally it cut cold p50 by 35%).
  - javac's `getColumnNumber()` expands tabs to 8 columns; editor columns must come from character offsets.
  - The Gate is a denylist with known gaps (`getResourceAsStream`, timers and executors, `ProcessHandle`); M1 step 3 should make it an allowlist. An automated security review on 2026-12-06 named more gaps; they are listed in [bugs.md](bugs.md) (gate-denylist-gaps) for the step 3 corpus.

## Spike S3: JDI line stepping

**Verdict: FAIL (2026-12-06).** The traces are exact but too slow. Code, raw results and the full write-up: [spikes/s3-jdi/README.md](../spikes/s3-jdi/README.md).

Pass rule (locked plan): 20,000 line steps with locals in ≤ 3 s p95, and 10 golden programs exact.

| Criterion | Limit | Snapshot G | G-jlink-cds |
|---|---|---|---|
| Golden programs exact | 10/10 | 10/10 | 10/10 (also 10/10 locally) |
| Whole run at 20,000 steps, p50 / p95 | p95 ≤ 3,000 ms | 6,754 / 10,125 ms: **fail** | 6,375 / 12,999 ms: **fail** |
| Stepping only at 20,000 steps, p50 / p95 | (diagnostic) | 5,964 / 8,885 ms | 5,672 / 11,786 ms |
| Largest N with whole-run p95 ≤ 3 s | 20,000 | none of 5,000 / 10,000 / 20,000 | 5,000, only because all 9 samples ran on the faster host; both snapshots pooled: 5,000-step p95 4,733 ms (19 runs) |
| Recording at 20,000 steps | ≤ 1.5 MB | 515,979 B raw, 47,020 B gzip | byte-identical |

Samples, limited by budget: 5 cold runs per snapshot at 20,000 steps; 5 at 10,000 (second runs in a used sandbox); 9-10 cold at 5,000. All on 1 vCPU.

Findings:
- **Step round trips dominate the time.** Each step costs 275-294 µs on the faster sandbox host (2.9 GHz, 68% of runs) and 499-540 µs on the slower one (2.5 GHz, 32%). The slower host sets every p95. Locally, stepping with zero value reads still takes 2.49 s at 20,000 steps, so tuning cannot reach the bar.
- **Tuning:**
  - Kept: lazy value reads (-39% locally) and closing the JDI connection at VM death (-316 ms).
  - Rejected: suspending all threads (+4%) and an interpreted-only debuggee (+5%).
- **Lesson for the M1 step 7 runner:** the spike driver's 10 s watchdog fired only when output went quiet, so a program that kept stepping ran for 11.3-14.6 s. The runner's outer kill must be an absolute wall-clock limit.
- **Not in the golden set yet:**
  - player methods called back from JDK code (e.g. `toString`);
  - uncaught exceptions;
  - `System.exit`;
  - `print` without a newline.
- **Spend:** 31 creations and 293.1 CPU-s (the API total equals the ledger); no snapshots created. Month to date: 173 creations (3.5% of 5,000) and 714.6 CPU-s (4.0% of 5 CPU-h).

Consequence (locked plan): M1 step 11 (debug-run backend) moves to M2. A 5,000-step cap would also miss 3 s (pooled p95 4,733 ms).

**User ruling 2026-12-06:** debug runs use a fast statement-level tracer (probes inserted into the player's source; labelled "approximate"). This JDI recorder becomes the test oracle that every tracer trace must match. A short instrumentation spike runs before M2's debugger work (M2 step 5); if the tracer cannot match the oracle, debug runs use exact JDI capped at about 4,000 steps (AGENTS.md §2, §5.4).
