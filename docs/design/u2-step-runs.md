# U2 design: step runs (Tweak, Fix, Write)

Status: design only, 2026-12-13, for the lead's review. Nothing here is built. Base: `ce289ee` (`m1-foundation`).
Sources: universe brief v2 (coordinator's handoff folder) §3.1, §7.2, §9.1, §12; AGENTS.md §2 (2026-12-13 rows), §5.2, §5.3, §5.5, §5.6, §5.8; STYLE.md §4.

Markers: **[R]** = ruled by the user (brief or AGENTS.md); **[E]** = engineering choice, mine to recommend; **[Q]** = needs the user (section 8).

## 0. Summary of the recommended design

1. A step run is a new engine mode `step` and a new request mode `"step"`. The request is the existing contract v2 shape; `objectiveId` carries the step id (`B2.3.1/tweak`), `save` is null, `files` is the player's whole program. No new request keys, no new response keys.
2. Step content lives in `content/islands/<island>/concepts/<code>/steps/<kind>/`: one `step.json`, a `scaffold/` with inline edit markers, a `reference/` (the full author program), optional `variants/` and `fakes/`. One schema for tweak, fix and write.
3. Mini-cases come from a small seeded **generic case generator** driven by JSON parameters (field size ranges, crop fill, call arguments), with optional literal `pinned` cases. No per-step Java. It reuses `CaseRng`, `Plot`, `Case`, `Call`.
4. The engine builds a synthetic `ObjectiveSpec` (`StepSpec`) per request and runs the existing `Harness` twice in one JVM: first on the compiled reference (recording a fingerprint per mini-case), then on the player's program (comparing). 3 cases: case 0 on a fixed seed (its replay is the visible run), cases 1 and 2 on the run-id seed.
5. The fingerprint is exact: field crops, moisture, shelf, returned value, changed array arguments, counted ops (compares, swaps, probes); position and ticks opt-in per step.
6. Read-only and one-token enforcement happen before compile, by prefix/suffix match against the generated scaffold. A violation is `gate_error` with a step diagnostic code, so `runNote()` shows it as `not-allowed` with no change to its shape or reasons.
7. Answer is a normal `RunResponseV2`: `run` = the visible mini-case replay, `verdict` = `completes` plus `matches-goal`, `cases.total = 3`; `checks[1].message` is the plain counterexample.
8. Step runs read no unlock set: they use the step's own features (default: everything unlocked up to and including the concept's gate objective, plus an explicit extra list). Farm runs (U5/U6) are the only mode that will read `save.unlocks`.
9. Registered step ids are generated (`catalog.steps`, `registry.steps`, `StepIndex.java`), never hand-kept. Release lock = the island's `live` flag, same as objectives.
10. Estimate: **2 rounds, not 1.5** (section 7). The risk that decides it is latency: the second compile (reference) is unmeasured.

## 1. Step content format

### 1.1 Layout and ids

```
content/islands/home-farm/concepts/B2.3.1/
  concept.json                      { "code": "B2.3.1", "steps": ["watch","predict","tweak","fill","write"] }
  steps/tweak/
    step.json
    scaffold/Strategy.java          the program as the player first sees it, with edit markers
    reference/Strategy.java         the author's full correct program (outside the edit it equals the scaffold)
    variants/<name>/Strategy.java   optional: other correct answers that must pass
    fakes/<name>/Strategy.java      optional: wrong answers that must fail (first pass: optional, as for objectives)
```

- Step id = `<concept code>/<kind>`, for example `B2.3.1/tweak`, `B2.3.4/fix`, `B2.3.4/write`. A kind repeats only with a suffix (`write-2`). The id matches U1's `STEP_ID_PATTERN` (`^[A-Za-z0-9._-]{1,64}(\/[A-Za-z0-9._-]{1,64}){0,2}$`: two segments, dots allowed) and is exactly the `xp.paid` key suffix (`step:B2.3.1/tweak`) and the `steps.records` key. Lint asserts both.
- `concept.json` is the shared skeleton for all step kinds (U3 and U4 add the Watch, Predict and Fill bodies under the same `steps/<kind>/` folders). **Assumption:** U3/U4 adopt this skeleton; U2 only owns `tweak`, `fix`, `write` bodies. `concept.json.steps` is the walk order that feeds `stepsOf(concept)`.
- Harness id: the engine needs an id matching `OBJECTIVE_ID_PATTERN` for `CaseRng.forCase` and `Harness`. `harnessId = lowercase(stepId)` with every non `[a-z0-9]` run replaced by `-` (`b2-3-1-tweak`). Lint asserts no two steps share a harness id. [E]

### 1.2 Edit markers (scaffold and reference files)

Markers are valid Java comments, so authors can compile the scaffold as it stands. `content:gen` strips them to make the player text and records the regions.

| Kind | Marker | Region |
|---|---|---|
| tweak | inline `/*<edit>*/token/*</edit>*/`, exactly one pair, on one line | the token, no spaces |
| write | line markers `//<edit>` and `//</edit>` on their own lines, exactly one pair | the lines between them (the placeholder comment) |
| fix | none | the whole program is editable |

Tweak example (`scaffold/Strategy.java`):

```java
// Plant wheat on the three tiles east of the start.
drone.moveEast();
drone.plant(Crop.WHEAT);
drone.moveEast();
drone.plant(Crop.WHEAT);
drone.moveEast();
drone.plant(Crop./*<edit>*/CORN/*</edit>*/);
```

The reference file is the full corrected program, written with the same markers around its answer (`WHEAT`). Lint checks that outside the region the reference equals the scaffold byte for byte (Tweak, Write), so scaffold and reference cannot drift.

### 1.3 `step.json`

```json
{
  "id": "B2.3.1/tweak",
  "kind": "tweak",
  "concept": "B2.3.1",
  "title": "Pick the crop",
  "wrapper": "strategy-body",
  "goal": "Plant wheat on all three tiles.",
  "symptom": null,
  "hints": ["Look at the crop on the last plant line."],
  "bugLines": null,
  "features": [],
  "maxLines": null,
  "compare": { "ops": "equal", "position": false, "ticks": false, "calls": [] },
  "cases": {
    "call": { "run": true },
    "plot": { "width": [5, 8], "height": [1, 3] },
    "tickLimit": 600,
    "pinned": {}
  }
}
```

| Field | Rule |
|---|---|
| `id`, `kind`, `concept` | `kind` is `tweak`, `fix` or `write`; `id` = `<concept>/<kind>[-n]`; the folder names must agree |
| `wrapper` | `strategy-body` or `none`; the scaffold's files must satisfy `parseFiles` rules (names, 40 KB, one `Strategy.java` for strategy-body) |
| `goal` | Plain words, at most 40 words (brief: at most 40 words of Bossy text per step screen), reading grade at most 8 |
| `symptom` | Fix only: the one line shown on a wrong run ("Bossy planted on the wrong tile"); null for the others |
| `hints` | Tweak 1, Fix 3, Write 3 [R]; blanks are exactly 8 underscores (reuse `hintBlankProblems` from `lint.mjs`) |
| `bugLines` | Fix only: 1 to 3 line numbers of the scaffold (as the player sees them) that differ from the reference; used only to place hint 2 and the symptom note [R]; lint proves it equals the real line diff of scaffold vs reference (STYLE.md §4 find-bug rule) |
| `features` | Extra feature ids (such as `java.arraylist`) the step may use beyond the default; ids must be ones `AllowList` gates |
| `maxLines` | Write only; default and hard cap 3 [R]: the most non-blank, non-comment-only lines the player's edit may hold |
| `compare` | What "same result" means, see 3.4. Defaults shown. `ops` is `equal`, `atMost` or `ignore`; `calls` lists sampled API names such as `Drone.harvest` whose counts must match |
| `cases` | See 1.4 |
| `judgesThrows` | Optional, as in objective specs |

Scaffold size: at most 25 lines (STYLE.md applies that cap to drill programs and lesson examples; steps are both in spirit). [E] [Q-minor: confirm in the batch]

### 1.4 Mini-cases with no per-step Java: three options compared

| Option | What it is | For | Against |
|---|---|---|---|
| A. Literal cases | Three explicit small plots and arguments in `step.json` | Trivial engine work; exact control of every case | Not seeded: a hard-coded answer passes (`return 3;`); tedious to author for 26+ steps; ignores the brief's "seeded" |
| B. Seeded generic generator | `cases.plot` / `cases.call` give ranges; the engine draws from `CaseRng` in a documented order | Seeded, so hard-coding fails; one engine class serves every step; authors write JSON only; reuses `Plot`, `Case`, `Call`, `CaseRng` | A generator has a finite vocabulary; unusual starting states need `pinned` |
| C. Reuse the concept's objective generator | `cases.from: "objective:<id>"` calls that objective's `makeCase` | Zero new generator code; same data as the real challenge | Couples a step to the challenge's call shape and to challenge-sized cases; steps teach on a smaller or different task |

**Recommendation: B**, with literal `pinned` overrides (the useful part of A, for edge cases at index 1 or 2). C is not built; it is cheap to add later (`StepSpec.makeCase` delegating to `ContentObjective.makeCase`), so no format slot is reserved now. [E]

Generator schema (`cases`):

```json
"cases": {
  "call": { "run": true }
        | { "method": "packs", "params": ["int"], "returns": "int", "args": [ { "kind": "int", "min": 0, "max": 40 } ] },
  "plot": {
    "width": [4, 7], "height": [1, 3],
    "crops": { "density": 0.5, "kinds": ["WHEAT", "CORN"], "ripe": 0.5 },
    "moisture": [0, 100],
    "prices": { "length": [3, 5], "min": 1, "max": 20 },
    "shelf":  { "length": [4, 8], "min": 1, "max": 50, "distinct": true },
    "ledger": { "length": [5, 9], "min": 1, "max": 90, "sorted": true, "distinct": true }
  },
  "tickLimit": 600,
  "pinned": { "1": { "plot": { "width": 4, "height": 1 }, "args": [0] } }
}
```

- Every key under `plot` and `args` is optional and independent; a range is `[min, max]` inclusive. Field at most 16 x 12 (U5 sizes). `args` kinds: `int`, `long`, `boolean`, `String` (from a `pool`), `int[]`, `int[][]` (`length`/`rows`, `min`, `max`); the engine's `Call.Kind` set.
- Draw order is fixed and documented in `CaseSpecs.java` (width, height, crops in row-major order, moisture, prices, shelf, ledger, args in order), so the same seed gives the same case in any JVM (determinism test, section 7).
- Exactly 3 cases. Index 0 uses `CaseRng.forCase(Harness.VISIBLE_SEED, id, 0)`: fixed, the case whose replay the player watches, never a pinned edge case (lint rejects `pinned["0"]`). Indexes 1 and 2 use `CaseRng.forCase(seedFor(runId), id, i)`. Index 3 (the harness's visible slot, `Harness.visibleIndex = caseCount`) aliases index 0, so the replay is exactly graded case 0. [E]
- The `call` block is turned into the `HARNESS` `requiresMethod` structure rule the harness requires (`Harness.validate` demands one for any non-run call), so a step on `wrapper: none` needs no hand-written rule.
- The label of each case is generated ("the 6 by 2 field", "packs(20)") with `Values` and `Literals`, which the engine already has.

## 2. Contract changes

### 2.1 Request

Same `RunRequestV2` (keys `v, runId, mode, objectiveId, wrapper, files, save`), with:

| Field | In step mode |
|---|---|
| `mode` | `"step"` (new; `RUN_MODES`, `RunMode`, Java `RunRequest.MODES`) |
| `objectiveId` | the step id, pattern `^[A-Za-z0-9._-]{1,64}/[a-z]+(-[0-9]+)?$`; the id pattern becomes mode-dependent in `parseRunSubmission` and `RunRequest`; every other mode still takes `OBJECTIVE_ID_PATTERN`, which a step id cannot match (uppercase, slash) |
| `wrapper`, `files` | the player's whole program, exactly the scaffold's file names and wrapper |
| `save` | must be null (the engine never reads the save in step mode; a non-null value is `infra-request`) |

Why not a new key `stepId`: both parsers refuse unknown keys and every existing fixture and test would change. The cost of reusing `objectiveId` is a misleading name; documented in the contract comment. [E]

A request whose wrapper or file names differ from the step's scaffold is a client bug, not the player's: `infra_error` `infra-request` (400 from the route's availability layer is not possible, since only the engine knows the scaffold; it is the engine's exit 2).

### 2.2 Response

No new fields. Same `RunResponseV2`:

- `run`: the visible mini-case (case 0): start keyframe, frames, ticks, `ops`, stdout, `runtimeError`. Present for `ok`, `runtime_error`, `time_limit` as in objective runs. Frames and stdout are recorded for this case only.
- `verdict`: `passed`, `checks` = `completes` (every case finished) then `matches-goal` (differential), `seed`, `codeHash`, `ops`, `cases {passed, total: 3}`. The first failing mini-case is `checks[1].message`, in R5 shape: "Wrong result. For the 6 by 2 field your code left (3, 0) without wheat; the goal needs wheat there." For Write this is the plain counterexample the brief asks for. The harness already keeps only the first failing case per check.
- `status` as for objectives. The step pass is `status === "ok" && verdict.passed`, i.e. `isPassingRunResponse`.

### 2.3 Statuses and the new diagnostics

| Situation | Status | Diagnostic code | Note |
|---|---|---|---|
| Player changed text outside the edit region | `gate_error` | `step-locked-part` | position = first differing line, editor coordinates |
| Tweak edit is not one token | `gate_error` | `step-one-token` | |
| Write edit over `maxLines` lines | `gate_error` | `step-too-long` | |
| Gate refusal inside the edit (not allowed Java, banned feature) | `gate_error` | existing Gate codes | step Gate, see 3.3 |
| Does not compile | `compile_error` | existing | |
| Reference fails to compile or run | `infra_error` | `infra-engine` | content bug, never the player's; also caught by `content:verify` |
| Island not live (production) | `objective_locked` | `objective-locked` | built by the route, 409; message "<Island> is coming soon: its steps cannot run yet." |
| Unknown step id | `infra_error` | `infra-request` | 400, from the route |
| Others | as objective runs | | `runner_busy`, `quota_exhausted`, `time_limit`, `memory_limit`, `runtime_error` |

The `gate_error` description in `contract.ts` ("after javac's analysis") needs one sentence added: step-region refusals come before javac. No enum change.

### 2.4 `runNote()`

`runNote(response)` is unchanged (shape and 13 reason names frozen). Mapping of step replies:

| Reply | `runNote` reason | Line shown today |
|---|---|---|
| ok and passed | (kind `passed`) | n/a |
| ok, `matches-goal` failed | `checks-failed` | "1 of 3 checks passed" (cases passed of 3) |
| ok, a case ran out of ticks | `out-of-moves` | as today |
| `gate_error` from a step region code | `not-allowed` | the diagnostic message, with its file and line |
| `compile_error`, `runtime_error`, `time_limit`, `memory_limit`, `objective_locked`, `runner_busy`, `quota_exhausted`, `infra_error` | `compile-error`, `crash`, `time-limit`, `memory-limit`, `locked`, `too-many-runs`, `runs-used-up`, `offline` or `server-error` | as today |

Every step outcome fits an existing reason. Two imperfections, both wording, none structural:

1. The `checks-failed` line "1 of 3 checks passed" is not the counterexample. Step screens therefore also show `verdict.checks[1].message` (a new pure helper `stepFailureText(response)` in `lib/client/stepNote.ts`, not a change to `runNote`). **[Q4]**: whether that is the intended presentation.
2. The `locked` line says "This challenge is not open yet"; for a step it should say "step". `runNote` takes only the response and cannot tell (the id contains `/`; I do not want to key on that). Left as is; flagged to the lead as a wording open item, not a shape change.

## 3. The engine's step mode

### 3.1 Pieces and what they reuse

New (engine module `farmbots`):

| File | Job |
|---|---|
| `cli/StepCommand.java` | `EngineCommand` subclass (add to the `permits` clause); `Main` dispatches `step`. Same watchdog, rehearsal, marker, envelope as `RunCommand` and `DrillCommand` |
| `step/StepDef.java` | One parsed step: id, kind, wrapper, scaffold files with regions, reference files, features, compare, cases, maxLines. Parsed from JSON with the existing `cli/MiniJson` |
| `content/StepIndex.java` (generated) | `static String json(String id)`, a `switch` over one string constant per step. Constants are separate, each under the 64 KB class-file limit (lint caps `step.json` plus files at 16 KB); no resource file, so `engineHash` (which hashes sources) covers the content for free [E] |
| `step/Splice.java` | Region extraction, read-only check, one-token and line-count rules |
| `step/CaseSpecs.java` | The generic case generator of 1.4 |
| `step/StepSpec.java` | `ObjectiveSpec` for one step: `id()`, `caseCount() = 3`, `makeCase`, structure rules from `call`, `featuresUnlocked`, two check modes (record, compare) |
| `step/Fingerprint.java` | The comparison record of 3.4 and its plain-words diff |

Reused unchanged: `EngineCommand`, `RunRequest` (mode set and id rule aside), `PlayerCompiler`, `Gate` and `Harness.gate`, `FeatureSet`, `AllowList`, `Harness` (cases, fresh class loader per case, budgets, visible session), `RunSession`, `Envelope`, `Verdict`, `CaseRng`, `Plot`, `Case`, `Call`, `Hashes`, `Values`, `Literals`, `Content.features()`.

One change in `Harness`: it refuses a spec with fewer than `Limits.MIN_CASES` (10) cases (`Harness.cases`, rule R2). Add `ObjectiveSpec.minCases()` (default `Limits.MIN_CASES`) and `Limits.STEP_CASES = 3`; `StepSpec` returns 3. Objectives keep R2 untouched.

### 3.2 Order of a step run

1. Parse the request. `StepIndex.json(objectiveId)` missing is `infra-request`.
2. File-set check: wrapper and file names equal the scaffold's, else `infra-request`.
3. `Splice` (text only, before javac): see 3.3.
4. Compile the player's files through the step Gate (`Harness.gate(stepSpec, featureSet)`); `gate_error` or `compile_error` end the run with diagnostics, as in `RunCommand.objective`.
5. Compile the reference through the same Gate. Failure is `infra_error`, never shown as the player's.
6. Phase 1, reference: `new Harness(stepSpec[record], referenceCompilation, throwawayOutputCap, ...)`, `run()`. Every check call stores a `Fingerprint` in a map keyed by the case label. All 3 must complete, else `infra_error`.
7. Phase 2, player: `new Harness(stepSpec[compare], playerCompilation, output(), ...)`. First `visibleSession()` and `runVisible()` (replay, as `RunCommand.objectiveRun`), then `run()` for the verdict. Status = the visible run's when not ok, else the harness's.
8. `finished(status, [], runPart.withCall(...), verdict)`.

Assumption (not fully read): `PlayerCompiler` can be called twice in one JVM with different file sets and `Harness` instances do not share static state; the existing content tool already runs many programs per JVM, which supports it. Reference programs must write nothing to `System.out`/`System.err` (they run under the player's output capture); lint and verify enforce an empty stdout for reference runs. [E]

### 3.3 Splicing, the read-only check, the Tweak rule, and what the player sees

`content:gen` stores, per scaffold file: `prefix`, `given`, `suffix` (player text = prefix + given + suffix). The engine receives the player's whole file and checks, after normalizing CRLF to LF:

- `text.startsWith(prefix)` and `text.endsWith(suffix)` and `text.length >= prefix.length + suffix.length`; the edit `X` is the middle. Files other than the region's file must equal the scaffold exactly. Fix has no region: no splice check, only the file-set check.
- Failure: `gate_error`, code `step-locked-part`, message "Only the marked part is yours to change. Line 3 was changed." Position: first differing line of the first differing file, editor coordinates (the player's own numbering). Also the editor (play lane) makes the locked ranges read-only, so this fires mainly on paste or a stale client.
- Tweak: `X` trimmed must match exactly one Java token: identifier or keyword `[A-Za-z_$][\w$]*`, number `-?\d+(\.\d+)?[LlDd]?`, or one operator from `== != <= >= && || + - * / % < > !`. Same class as the given token is **not** required (an operator may become a number); that is the "one-token rule" with no extra rule [E]. Failure: `step-one-token`, "Change just the highlighted part: one name, number or sign, nothing more." The engine ships its own 40-line lexer, since javac's tokenizer is not exported.
- Write: count of lines in `X` that are non-blank and not comment-only; more than `maxLines` is `step-too-long`, "That is more than 3 lines. One short block is enough here." Comment lines the player keeps do not count.
- Everything inside `X` then goes through the normal Gate (IB-style Java rules, symbols, features), so a lambda or a banned call is refused as it is everywhere.

What is compiled is the submitted file itself, so every diagnostic line is in the player's editor coordinates with no mapping.

**Step Gate and unlocks [R, "Yes, lessons may use anything (rec)"]:** `FeatureSet.of(Content.features(), stepFeatures)` where `stepFeatures` = the feature ids unlocked by every objective up to and including the concept's gate objective in curriculum order (the same derivation `loadContent` uses for `featuresUnlocked`) plus `step.json.features`. So a step may use the feature its own concept teaches, before the challenge unlocks it. Crops, commands and machines carry no engine-side gate in objective or step runs today (the unlock set will enter the engine only in U5's farm mode, from `save.unlocks`), so step runs skip it by construction. Two guards keep that true: step mode requires `save: null`, and a U6 test asserts that only farm mode reads an unlock set. Farm runs keep the gate.

### 3.4 The differential checker: what is compared, exactly

Per mini-case, after the program completes (a case that does not complete fails `completes` as for objectives):

| Dimension | Source (`CaseState`) | Default |
|---|---|---|
| Field | `cropAt(x, y)` for every tile (crop kind, not planted tick) | always |
| Moisture | `moistureAt(x, y)` for every tile | always |
| Shelf | `shelf()` final order | when the plot has a shelf |
| Ledger | `ledger()` entries (a changed ledger is an error) | when the plot has a ledger |
| Returned value | `returned()` plus the typed accessor for the declared return type | when `call` is a method |
| Array arguments after the call | `argumentIntArray`, `argumentStringArray`, `argumentIntGrid` | when `call` has array args |
| Counted ops | `compares()`, `swaps()`, `probes()` | `compare.ops`: `equal` (brief), `atMost`, or `ignore` |
| Sampled calls | `sampledCalls(api)` for each name in `compare.calls`, declared through `sampledApis()` | none |
| Final drone position | `droneX()`, `droneY()` | off; `compare.position: true` |
| Ticks | `ticks()` | off; `compare.ticks: true` |
| Thrown exception | `threw()`/`thrown()` type | only if `judgesThrows` |

Not compared: stdout and `watch()` (display only, AGENTS.md §2), planted ticks, engine-call counts, frame lists, structure facts. Frames and stdout are recorded for case 0 only, for the replay.

`Fingerprint.diff(reference, player)` returns the first difference in the fixed order return, field (row-major), moisture, shelf, arguments, ops, position, ticks, as one plain sentence completing "For <label> ...": "your code left (3, 0) without wheat; the goal has wheat there", "your method returned 4; the right answer is 3", "your code used 7 probes; the goal allows 3". The words are drafts, like `runNote`'s.

Why `ops` defaults to `equal`: it is the brief's rule, and a counted-ops step (binary search) wants exactly the reference count. A sort step with several valid algorithms sets `atMost` or `ignore`. [E]

Limitation to state in the authoring guide: a step must have one observable answer under the chosen `compare`. If a goal such as "plant at least three tiles" admits several end states, the step cannot be differential; the author narrows the goal or lists the alternatives in `variants/`.

### 3.5 Seeds, budgets, latency

- Hidden seed: `Hashes.seedFor(runId)`, minted by the server per run, as for objectives (so no replay of known cases). Case 0 is fixed, so the replay and the visible symptom are stable across runs.
- Per case: `Limits.CASE_STEP_LIMIT` 200,000 engine calls, `CASE_DEADLINE_MILLIS` 250 ms, `tickLimit` from `cases.tickLimit` (default 600; step fields are small).
- Run limits: start from the drill row of AGENTS.md §5.2 (watchdog 3 s, kill 6 s, target p50 4 s). **This is the main risk [E]:** step mode does two compiles (player, reference) in one JVM against a deadline counted from JVM start, and the measured code run already sits at p50 4.45 s with a mean Active CPU of 2.50 s (§5.2 Measured), above the drill target of 4 s. The second compile is a warm javac (likely 0.15 to 0.4 s on one vCPU, **unmeasured**). Stage 1 must measure it (`npm run test:sandbox` extended with step runs, announced quiet window) before any number is promised. Decision rule: if step p50 is at most 4.5 s with a 4 s watchdog and 7 s kill, ship; otherwise raise the watchdog to 5 s (an AGENTS.md §5.2 table edit, told to the user). Fallback if the reference compile costs more than 0.4 s at p50: precompute the reference fingerprint of the fixed case 0 at build time and compare only the two hidden cases against a runtime reference; this keeps the "seeded" property for the hidden cases only. Not built unless the measurement forces it.
- Runner side: `killMsFor("step")` = the drill value at first (`lib/runner/engine.ts`, not read in full; assumption).
- Brief §3.1 and §9.1 already say no "instant" claim is made for server steps; nothing in this design changes that.

## 4. Route and availability

- Registry: `content:gen` writes `steps` into `lib/content/catalog.generated.json`: `[{id, kind, concept, island, contentHash}]` (no text). `objectiveAvailability(id, mode, catalog)` in `lib/runner/availability.ts` gets a step branch:
  - `mode === "step"`: the id must be in `catalog.steps`; unknown is `unknown` (400 `infra-request`); on `VERCEL_ENV === "production"` an island with `live: false` is `locked`, same message pattern.
  - every other mode refuses a step id (it cannot match `OBJECTIVE_ID_PATTERN` anyway), and `mode === "step"` refuses an objective id.
  - `free-plot` stays refused in step mode.
- `app/api/run/route.ts`: step 3 of its documented order calls the same function; steps 1, 2, 4, 5 (BotID, body, run slot, runner) are unchanged, so BotID, the 256 KB cap, the 8 slots and the WAF rule cover step runs with no new code. `httpStatusFor` is unchanged.
- The route imports the whole catalog today (briefings and starters included). Adding a slim `steps` array is acceptable; if catalog size grows with U10, move availability to a generated slim file (existing pattern: `registry.generated.json`). Not needed now. [E]
- The `contentHash` per step goes into the catalog so `CATALOG_HASH` (and so the engineHash note on content) changes when a step's content changes. `live` stays out of the hash, as today.

## 5. Content tooling

### 5.1 `content:gen` (pure Node, no JDK)

New outputs (all gitignored, byte-identical across runs):

| Output | Content |
|---|---|
| `engine/src/farmbots/content/StepIndex.java` | per step: its `step.json` merged with scaffold prefix/given/suffix, reference files, variants. `static String json(String id)` |
| `lib/content/catalog.generated.json` | `steps: [{id, kind, concept, island, contentHash}]` |
| `lib/content/registry.generated.json` | `steps: { "<concept>": ["B2.3.1/watch", ...] }` from each `concept.json.steps` (all kinds); `lib/game/catalogRegistry.ts` passes it as `buildRegistry`'s second argument, which already exists as `stepsOf` |
| `lib/content/steps/<island>.generated.json` | client bodies of the server steps: `{id, kind, title, goal, symptom, hints, bugLines, wrapper, files[{name, content}], regions[{file, kind, line, col, length}], shown}`; `shown` = the reference edit text for "Show me". Imported dynamically per island so it stays out of the slim registry and the 150 KB landing budget |

`gen` also validates: every `concept.json.steps` id has a folder (server kinds) and the concept's gate objective exists on that island.

### 5.2 `content:lint` (Node plus the existing content tool JVM)

Node-side rules (a `validateStep` beside `validateSpec` in `scripts/content/lib.mjs`):

- schema and unknown-key refusal for `step.json`; id, kind and concept agree with the folder; id matches `STEP_ID_PATTERN` and the step-run pattern; harness ids unique;
- marker rules per kind (Tweak inline, one pair, region is one token; Write line markers, one pair, region lines are comment-only; Fix none);
- reference equals scaffold outside the region (Tweak, Write); Fix: scaffold differs from reference on exactly the lines in `bugLines`, 1 to 3 lines;
- hint counts (1 / 3 / 3) and 8-underscore blanks; goal at most 40 words, reading grade at most 8 (when the M2 prose linter lands; word cap now);
- scaffold at most 25 lines; `step.json` plus files at most 16 KB (the class-file constant limit);
- reference edit within `maxLines`; `features` ids known to `AllowList`;
- `cases` schema: ranges ordered, field at most 16 x 12, call consistent with wrapper, `pinned` indexes only 1 and 2, args kinds known.

JVM-side rules (extend `engine/tools/.../ContentTool` with a step plan; **not read**, assumption that it can take a second plan shape): scaffold, reference and every variant and fake compile through the step Gate (IB-style Java only); the reference needs no `System.out`.

### 5.3 `content:verify`

Plan gains `steps: [{id, wrapper, programs: [reference, given, variants..., fakes...]}]`. Per step, on the same 50 seeds as objectives (`DEFAULT_SEEDS`):

- **reference** passes all 3 mini-cases on every seed, each run twice in one JVM with identical verdict bytes; its fingerprint is not the empty-start fingerprint (so "do nothing" cannot pass);
- **given program** (the scaffold as the player first sees it) does not pass on any seed; and fails case 0 specifically, so the visible replay shows the symptom. This is R1 for steps: Tweak's given token fails the goal, Fix's bug fails, Write's placeholder fails (a Write scaffold that does not compile counts as failing);
- **variants** pass, **fakes** fail, on all seeds;
- **determinism across 2 JVMs** (`SECOND_JVM_ARGS`: Turkish locale, Kathmandu zone) on 3 seeds, byte-identical verdicts, via the existing `verdicts` tool mode;
- timing: the reference's 3 cases take at most 1 s per seed (`maxMillis`), as for objectives.
Whole-repo budget: objectives take at most 5 minutes today; 26 Home Farm steps with 3 cases each add little; U10 sizing will need a `--steps` filter (add `--step <id>` and `--concept <code>` selectors now).

## 6. The client

All in `lib/client/` (backend lane). No play-lane file changes.

1. **Submission.** `RunController.submit()` is mode-agnostic: it posts any `RunSubmissionV2`. For steps: `{v: 2, mode: "step", objectiveId: "B2.3.1/tweak", wrapper, files, save: null}` where `files` is the player's full text (scaffold with their edit). `parseRunSubmission` gets the mode-dependent id pattern; `RunMode` gains `"step"`.
2. **Save safety is already there.** `applyRun` returns `ignored("not-run-mode")` for any mode other than `"run"` (`lib/game/progress.ts`), so a step reply can never change objective progress, help counters or `failStreak`. The controller's `saveCommitted` stays false for steps. Contract doc line in `RunDone` ("always for mode `run`") already says so.
3. **`lib/client/stepSession.ts` (new).** `createStepSession({controller, saveStore, registry, now, offsetMinutes})` with `run(stepId, files)`. It subscribes to the controller; on `done` for a step submission:
   - passing reply (`status ok` and `verdict.passed`): `saveStore.update(save => completeStep(save, {stepId, kind, solvedOnTry: wrongRuns + 1, answerShown: false}, now, offset).save)`. `completeStep` already pays once, treats a replay as 0 XP, and records `xpPaid`, `skipped`.
   - failing reply: counts as a wrong run only if it is `ok` with a failed verdict, or `runtime_error`, `time_limit`, `memory_limit` with changed code; compile errors and the three step gate refusals do not count (they never ran the program, as for challenges, §2 "Crash runs"). **[Q2]**
   - `showMe(stepId)`: available from the 2nd wrong run; reveals `shown` and calls `completeStep(..., {answerShown: true, solvedOnTry: wrongRuns + 1})`, which pays `SHOWN_ANSWER_XP` (1) and marks the record shown. No server run.
   - The wrong-run counter and the hint index live in memory per step view (reset on reload or when the player leaves the step). `steps.records` has no tries field; adding one means a schema 3 parser change for little gain. **[Q3, engineering]** Hint ladder from the brief's trigger table: Tweak shows its plain result on run 1 and hint 1 on run 2; Fix and Write show hint 1 on run 1, hint 2 on run 2 (Fix highlights `bugLines`), hint 3 on run 3. The session exposes `hintLevel`; the screens (play lane) render it.
4. **Replays of done steps** are allowed (a step run), pay 0 XP, and `completeStep` returns `replay: true`.
5. **Messages.** `stepFailureText(response)` returns `verdict.checks[1].message` when present, for the note under the clipboard, in addition to the `runNote` tag (section 2.4).
6. `runner_busy` shows the friendly retry already ruled; `runNote` gives `too-many-runs`.

## 7. Test plan and stages

### 7.1 Tests

| Layer | What | Where |
|---|---|---|
| Java unit | `Splice`: prefix/suffix match, CRLF, first differing line; Tweak lexer (accepts `3`, `-3`, `WHEAT`, `<=`; refuses `2 + 1`, `WHEAT;`, empty, a comment); Write line count with comment lines | `engine/test/farmbots/test/` |
| Java unit | `CaseSpecs`: same seed same case; draw order golden; ranges; labels unique; case 3 equals case 0 | same |
| Java unit | `Fingerprint.diff` priority and wording; `ops` modes; position and ticks flags | same |
| Java integration | `StepCommand` end to end on 3 hand-made steps (a Tweak, a Fix, a Write): reference passes; given fails with the right message; locked-part, one-token, too-long give `gate_error` codes; reference compile failure gives `infra_error`; time limit gives a partial verdict | same, on the real jar |
| Gate corpus | One fixture per refusal (lambda in the edit, banned symbol inside the edit, feature use allowed by step features) | `engine/test/farmbots/corpus/` |
| Node | `validateStep` golden cases; `gen` output byte-identical across runs and `--check` stale detection; `catalog.steps`, `registry.steps`, `StepIndex.java` | `tests/engine/content-gen.test.mjs` extension |
| Node | `content:verify` on a fixture step: reference passes 50 seeds twice, given fails on all, second JVM equal | `tests/engine/content-tool.test.mjs` extension |
| Vitest | `parseRunSubmission` step cases (id pattern per mode, `save` null, objective id refused in step mode); `objectiveAvailability` step branch incl. production lock; route order | `tests/api-run.test.ts`, `tests/api-route-run.test.ts` |
| Vitest | `stepSession`: wrong-run counting rules, hint level, `showMe` XP 1, replay 0, `applyRun` untouched by step replies (`not-run-mode`) | `tests/backend/` |
| Live | `npm run test:sandbox` extended: 10 step runs, p50 and p95 recorded in the proof pack, against the decision rule of 3.5 | quiet window announced first |
| Unlock gate | A step uses a feature its concept unlocks while the save has none: passes; `save` non-null in step mode is `infra-request` | Java and vitest |

### 7.2 Stages and sizes

| Stage | Content | Size |
|---|---|---|
| 1. Format and tooling (unblocks U8) | `step.json` schema and markers in `lib.mjs`; `gen` outputs (`StepIndex.java`, catalog and registry `steps`, client bodies); `lint` Node rules; one worked example per kind (a throwaway fixture, not Home Farm content); authoring guide in `docs/content/` | 0.5 round |
| 2. Engine step mode | `StepCommand`, `StepDef`, `Splice`, `CaseSpecs`, `StepSpec`, `Fingerprint`, `ObjectiveSpec.minCases`, `Limits.STEP_CASES`, `RunRequest` mode and id rule, `Main` dispatch; Java tests and corpus fixtures | 1 round |
| 3. Contract, route, runners, verify, client, latency | `contract.ts`, availability, `killMsFor`, `ContentTool` step plan and `content:verify` rules, `stepSession`, `stepNote`, vitest, the live latency smoke and decision | 0.5 to 1 round |

**Total 2 to 2.5 rounds; U2's 1.5 does not hold.** Reasons: the engine mode alone is about 800 lines of Java plus tests (a second compile pass, a generator, a fingerprint differ), the content tool needs a second plan shape, and the latency measurement can force the fallback in 3.5. U8 can start after stage 1 (the format), as the brief asks, with `content:verify` on steps arriving after stage 2/3; U8 authors should not claim "verified" before then. If the lead wants to hold 1.5: drop `variants/`, `fakes/`, `compare.calls` and the second-JVM step check from the first cut (they are additive), and defer the client session to the U8 round; that is about 1.6 rounds with less assurance. I do not recommend it.

## 8. Open questions for the user

Each has a recommendation first. Engineering items are marked and are not asked.

**Q1. Counterexample wording on a failed step.** Draft: "Wrong result. For the 6 by 2 field your code left (3, 0) without wheat; the goal has wheat there." Recommendation: yes, show the expected value, as STYLE.md §6's own example does ("the right answer is 2"); wording is a draft checked at the Home Farm milestone, like `runNote`. Alternative: describe the symptom without the expected value for Fix only (Fix shows its authored `symptom`, never the expected state). (Player-visible.)

**Q2. Which runs count as a "wrong run" for the hint ladder and `solvedOnTry`.** Recommendation: the same rule as challenges: a run that compiled and failed counts, plus a crash or time limit when the code changed; compile errors and "that part is locked" refusals never count. Alternative: every non-passing run counts, which would unlock hints and "Show me" faster. (Player-visible; the brief's trigger table says "one server run that fails the step".)

**Q3. Hint progress across a page reload.** Recommendation: kept in memory only, so reloading a step restarts its hints but never loses XP or a done step. Alternative: persist a `tries` field in `steps.records` (a schema 3 parser change). (Mildly player-visible; engineering otherwise.)

**Q4. How a failed step shows its reason.** Recommendation: the red "Not yet" tag from `runNote` plus the counterexample line from the verdict under it (two lines, the note frozen). Alternative: change `runNote`'s `checks-failed` line to the counterexample for step replies, which needs the user's and the play lane's agreement because the frozen wording is a draft the user checks. (Player-visible.)

**Q5. Comment lines inside a Write answer.** Recommendation: they do not count toward the 3-line cap, and the placeholder comment may be kept or deleted. Alternative: every line counts. (Player-visible, small.)

**Q6. Counted operations default.** Recommendation: `equal` (the brief's literal rule), which fits the binary-search and sort concepts, with per-step `atMost` or `ignore` for steps where valid algorithms differ. Alternative: default `atMost` (more forgiving, but accepts slower programs than the reference). [Mostly engineering; flagged because it decides which player solutions are accepted.]

Engineering choices (recommended, not asked): `mode: "step"` reusing `objectiveId` for the step id (2.1); generic seeded generator with `pinned` (1.4); case 0 fixed and aliased to the visible slot (1.4); `gate_error` for locked-part, one-token and too-long (2.3); `StepIndex.java` over a jar resource (3.1); step Gate features derived plus explicit list (3.3); reference run in-process (3.2); 25-line scaffold cap (1.3); `Harness` `minCases()` (3.1); step watchdog and kill starting at the drill row and decided by measurement (3.5).

## 9. Assumptions about code I did not fully read

- `PlayerCompiler.compile`, `Rehearsal`, `StackProbe` and `CaseLoader` allow two compilations and two `Harness` instances in one JVM without shared static state (the content tool already runs many per JVM).
- `engine/tools/.../ContentTool` and `Plan.java` can take a second plan shape and the existing `verdicts` second-JVM mode can carry step records; I read only `scripts/content/tool.mjs`, not the Java side.
- `lib/runner/engine.ts` (`killMsFor`) and `lib/runner/sandbox.ts` pass `request.mode` straight to the CLI and have a per-mode kill table that can take `step`; seen in `local.ts` and `sandbox.ts` call sites only.
- `lib/save/types.ts` `StepRecord` has exactly `done, solvedOnTry, xpPaid, answerShown, skipped` (read in `steps.ts`), and `MAX_STEP_RECORDS` (1,024) covers about 400 steps.
- `Values` and `Literals` can label an auto-generated case (plots, int args, arrays); I read their use, not their API.
- `Harness` calls each check once per completed case in index order, and the case label is a stable key; the label map handles repeated identical cases because their fingerprints are equal.
- U3 and U4 adopt the `concept.json` and `steps/<kind>/` skeleton of 1.1. If they do not, only 1.1 and the `registry.steps` generation change.
- The slim `registry.generated.json` and `buildRegistry(input, steps)` second argument are the intended feed for `stepsOf` (the parameter exists and defaults to `{}`).
- No measurement of any step-mode latency exists; every latency statement above is a hypothesis with a decision rule, not a result.
