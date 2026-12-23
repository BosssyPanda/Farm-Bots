# U2 design: step runs (Tweak, Fix, Write)

Status: stages 1 to 3 are built (see "What is built" at the end); the live latency smoke is not. Base: `ce289ee` (`m1-foundation`).
Sources: universe brief v2 (coordinator's handoff folder) §3.1, §7.2, §9.1, §12; AGENTS.md §2 (2026-12-13 rows), §5.2, §5.3, §5.5, §5.6, §5.8; STYLE.md §4.

Markers: **[R]** = ruled by the user (brief or AGENTS.md); **[E]** = engineering choice; **[L]** = lead decision 2026-12-13; **[Q]** = needs the user (section 8).

### Lead decisions 2026-12-13 (applied below)

- **D1 [L]** No new `step` mode. A step run IS a drill run (brief §3.1: Tweak, Fix and Write run in the sandbox "drill" mode). `mode: "drill"`, `objectiveId` carries the step id, a drill on an objective id or on `free-plot` is refused, the drill reply gains the case-0 run part, and the drill's objective-hidden-cases stub is replaced by the step command in stage 2 (nothing consumes the stub today).
- **D2 [L]** If the second (reference) compile is too slow, the options are (a) precompile the reference classes at engine build time, or (b) fixed seeds for all 3 cases with reference fingerprints computed by `content:verify` into a lock file. Stage 2 measures first, locally. (The earlier "precompute case 0 only" fallback was wrong: the reference still compiles for cases 1 and 2.)
- **D3 [L]** Q1, Q2, Q4, Q5, Q6 are settled (section 8). Only Q3 (hint progress across a reload) goes to the user.
- **D4 [L]** Critical path: the `cases` vocabulary is cut to what Home Farm's 26 server steps need; lint refuses every other key with "not supported yet". Step fakes are optional; variants and the 2-JVM check stay.
- **D5 [L]** Re-estimate (section 7).

## 0. Summary of the recommended design

1. **[L D1]** A step run is a drill run: `mode: "drill"`, existing contract v2 shape; `objectiveId` carries the step id (`B2.3.1/tweak`), `save` is null, `files` is the player's whole program. No new mode, no new request keys; the drill reply gains the case-0 `run` part.
2. Step content lives in `content/islands/<island>/concepts/<code>/steps/<kind>/`: one `step.json`, a `scaffold/` with inline edit markers, a `reference/` (the full author program), optional `variants/` and `fakes/`. One schema for tweak, fix and write.
3. Mini-cases come from a small seeded **generic case generator** driven by JSON parameters (field size, crops, moisture, call arguments), cut to Home Farm's needs **[L D4]**, with optional literal `pinned` cases. No per-step Java. It reuses `CaseRng`, `Plot`, `Case`, `Call`.
4. The engine builds a synthetic `ObjectiveSpec` (`StepSpec`) per request and runs the existing `Harness` twice in one JVM: first on the compiled reference (recording a fingerprint per mini-case), then on the player's program (comparing). 3 cases: case 0 on a fixed seed (its replay is the visible run), cases 1 and 2 on the run-id seed.
5. The fingerprint is exact: field crops, moisture, returned value, changed array arguments, counted ops (compares, swaps, probes); position and ticks opt-in per step. Shelf and ledger dimensions are in the engine but no step may use them yet (D4).
6. Read-only and one-token enforcement happen before compile, by prefix/suffix match against the generated scaffold. A violation is `gate_error` with a step diagnostic code, so `runNote()` shows it as `not-allowed`.
7. Answer is a normal `RunResponseV2`: `run` = the visible mini-case replay, `verdict` = `completes` plus `matches-goal`, `cases.total = 3`; `checks[1].message` is written by the engine: the counterexample (Tweak, Write) or the authored `symptom` (Fix). In stage 3 `runNote()`'s `checks-failed` line becomes that message (shape and reasons unchanged) **[L D3]**.
8. Step runs read no unlock set: they use the step's own features (default: everything unlocked up to and including the concept's gate objective, plus an explicit extra list). Farm runs (U5/U6) are the only mode that will read `save.unlocks`.
9. Registered step ids are generated (`catalog.steps`, `registry.steps`, `StepIndex.java`), never hand-kept. Release lock = the island's `live` flag, same as objectives.
10. Estimate: **2.0 rounds (0.5 + 1.0 + 0.5), not 1.5** (section 7). The risk that decides it is latency: the second compile (reference) is unmeasured; stage 2 measures it locally first (3.5).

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

- Step id = `<concept code>/<kind>`, for example `B2.3.1/tweak`, `B2.3.4/fix`, `B2.3.4/write`. The three walks of brief §3.1 never repeat a kind, so the folder name is the kind; the id pattern keeps room for a suffix (`write-2`) if a walk ever does. The id matches U1's `STEP_ID_PATTERN` (`^[A-Za-z0-9._-]{1,64}(\/[A-Za-z0-9._-]{1,64}){0,2}$`: two segments, dots allowed) and is exactly the `xp.paid` key suffix (`step:B2.3.1/tweak`) and the `steps.records` key. Lint asserts both.
- `concept.json` is the shared skeleton for all step kinds (U3 and U4 add the Watch, Predict and Fill bodies under the same `steps/<kind>/` folders). U3/U4 adopted this skeleton (2026-12-13: `scripts/content/browser-steps.mjs`, docs/content/steps.md); U2 only owns `tweak`, `fix`, `write` bodies. `concept.json.steps` is the walk order that feeds `stepsOf(concept)`.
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
  "compare": { "ops": "equal", "position": false, "ticks": false },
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
| `compare` | What "same result" means, see 3.4. Defaults shown. `ops` is `equal` (the brief's rule, default), `atMost` or `ignore` **[L D3, Q6]**. `position` and `ticks` are booleans. `calls` is refused today ("not supported yet", D4) |
| `cases` | See 1.4 |
| `judgesThrows` | Refused today ("not supported yet", D4); Home Farm steps do not judge thrown exceptions |

Scaffold size: at most 25 lines (STYLE.md applies that cap to drill programs and lesson examples; steps are both in spirit). [E] [Q-minor: confirm in the batch]

### 1.4 Mini-cases with no per-step Java: three options compared

| Option | What it is | For | Against |
|---|---|---|---|
| A. Literal cases | Three explicit small plots and arguments in `step.json` | Trivial engine work; exact control of every case | Not seeded: a hard-coded answer passes (`return 3;`); tedious to author for 26+ steps; ignores the brief's "seeded" |
| B. Seeded generic generator | `cases.plot` / `cases.call` give ranges; the engine draws from `CaseRng` in a documented order | Seeded, so hard-coding fails; one engine class serves every step; authors write JSON only; reuses `Plot`, `Case`, `Call`, `CaseRng` | A generator has a finite vocabulary; unusual starting states need `pinned` |
| C. Reuse the concept's objective generator | `cases.from: "objective:<id>"` calls that objective's `makeCase` | Zero new generator code; same data as the real challenge | Couples a step to the challenge's call shape and to challenge-sized cases; steps teach on a smaller or different task |

**Recommendation: B**, with literal `pinned` overrides (the useful part of A, for edge cases at index 1 or 2). C is not built; it is cheap to add later (`StepSpec.makeCase` delegating to `ContentObjective.makeCase`), so no format slot is reserved now. [E]

Generator schema (`cases`), **Home Farm vocabulary [L D4]**:

```json
"cases": {
  "call": { "run": true }
        | { "method": "packs", "params": ["int"], "returns": "int", "args": [ { "kind": "int", "min": 0, "max": 40 } ] },
  "plot": {
    "width": [5, 8], "height": [1, 3],
    "crops": { "density": 0.5, "kinds": ["WHEAT", "CORN"], "ripe": 0.5 },
    "moisture": [0, 100],
    "moistureReadings": { "length": [3, 5], "min": 0, "max": 100 }
  },
  "tickLimit": 600,
  "pinned": { "1": { "plot": { "width": 4, "height": 1 }, "args": [0] } }
}
```

| Key | Why Home Farm needs it | Evidence |
|---|---|---|
| `call.run` and `call.method` | 12 of the 19 Home Farm objectives call `Strategy.run`, 7 call a method (`wrapper: none`) | `Call.run` x12, `Call.method` x8 in `engine/src/farmbots/islands/homefarm/` |
| `args` kinds `int`, `boolean`, `String`, `int[]`, `int[][]` (with `min`/`max`, `pool`, `length`, `rows`/`cols`) | methods take ints (B2.1.1, B2.3.4), a String pair (B2.1.2 `countLetter`), boolean results; the array kinds are the lead's D4 list for loops and later methods | `Call.of(int)`, `Call.of(String)` in the same files |
| `returns` in `void int long boolean double String int[] String[] int[][]` | the harness's `RETURN_TYPES` | `Harness.java` |
| `plot.width`, `plot.height` | every Home Farm case is `Plot.of(w, h)` | 20 uses |
| `plot.crops` (`density`, `kinds`, `ripe`) | `withCrop(x, y, crop, -growTicks)` makes a ripe crop; B2.3.2 (selection) and B2.3.3 (loops) read crops | 5 uses |
| `plot.moisture` | per-tile `withMoisture`: 6 of the 19 Home Farm objectives (B2.3.2 selection and B2.3.3 loops) read moisture | `ClassifyMoisture`, `CountTheDigits`, `FieldGrader`, `RipenessCheck`, `SumTheRow`, `ThresholdFlag` |
| `plot.moistureReadings` | `farm.moisture()` readings array | `withMoistureReadings` x2 |
| `tickLimit`, `pinned` | per-step budget; edge cases at indexes 1 and 2 | engine `Case` already carries both |

**Added to the lead's likely list, with reason:** `moisture` and `moistureReadings`, because 6 of the 19 Home Farm objectives are built on them and the selection and loop concepts have 8 of the 26 server steps. Say so if you want them cut.

**Refused with "not supported yet" [L D4]** (lint and `content:gen` both name the key and the file): `plot.prices`, `plot.cropNames`, `plot.grid`, `plot.shelf`, `plot.ledger`, every `args` kind other than the five above, `compare.calls`, `judgesThrows`, and any unknown key. The schema grows per island; a refused key is a one-line addition in `validateStep` and `CaseSpecs` when an island needs it.

- Ranges are `[min, max]` inclusive, or a single number. Field at most 16 x 12.
- Draw order is fixed and documented in `CaseSpecs.java` (width, height, crops in row-major order, moisture, moistureReadings, args in order), so the same seed gives the same case in any JVM (determinism test, section 7).
- Exactly 3 cases. Index 0 uses `CaseRng.forCase(Harness.VISIBLE_SEED, id, 0)`: fixed, the case whose replay the player watches, never a pinned edge case (lint rejects `pinned["0"]`). Indexes 1 and 2 use `CaseRng.forCase(seedFor(runId), id, i)`. Index 3 (the harness's visible slot, `Harness.visibleIndex = caseCount`) aliases index 0, so the replay is exactly graded case 0. [E]
- The `call` block is turned into the `HARNESS` `requiresMethod` structure rule the harness requires (`Harness.validate` demands one for any non-run call), so a step on `wrapper: none` needs no hand-written rule.
- The label of each case is generated ("the 6 by 2 field", "packs(20)") with `Values` and `Literals`, which the engine already has.

## 2. Contract changes

### 2.1 Request **[L D1: a step run is a drill run]**

Same `RunRequestV2` (keys `v, runId, mode, objectiveId, wrapper, files, save`), with:

| Field | In a step run |
|---|---|
| `mode` | `"drill"` (already in `RunMode`, `RUN_MODES`, `RunRequest.MODES`; brief §3.1 and AGENTS §5.2 already call this mode "drill") |
| `objectiveId` | the step id, pattern `^[A-Za-z0-9._-]{1,64}/[a-z]+(-[0-9]+)?$`. Drill takes **only** the step pattern: a drill on an objective id, a drill on `free-plot` (already refused) and any non-step id are refused (400 `infra-request`). `run` and `debug` keep `OBJECTIVE_ID_PATTERN`, which a step id cannot match (uppercase, slash). Both parsers (`parseRunSubmission`, `RunRequest.parse`) make the pattern depend on the mode |
| `wrapper`, `files` | the player's whole program, exactly the scaffold's file names and wrapper |
| `save` | must be null (the engine never reads the save in a drill; a non-null value is `infra-request`) |

The cost of reusing `objectiveId` for the step id is a misleading name; documented in the contract comment. It removes the mode-enum plumbing (`RunMode`, `RUN_MODES`, `RunRequest.MODES`, runner kill tables, `killMsFor`) from the work: drill already exists end to end, with `DRILL_KILL_MS`, the drill branch of `objectiveAvailability`, and the AGENTS §5.2 row (watchdog 3 s, kill 6 s, p50 at most 4 s). The drill's current objective-hidden-cases stub (`DrillCommand`, which nothing consumes) is replaced by the step command in stage 2.

A request whose wrapper or file names differ from the step's scaffold is a client bug, not the player's: `infra_error` `infra-request` from the engine (exit 2), since only the engine knows the scaffold.

### 2.2 Response

No new fields, but one rule changes: today a drill envelope has `run: null` (`parseEnvelope` in `lib/runner/contract.ts`, around line 1379, "is present in a drill envelope"; and the `runtime_error` drill branch). Step drills **do** carry the case-0 `run` part: the check flips to "a drill envelope has a run exactly when the status is ok, runtime_error or time_limit with player code started", `runtime_error` in a drill now needs `run.runtimeError` as in run mode, and the `contract.ts` doc comments for `RunMode` and `RunResponseV2.run` are updated. This is the only contract change besides the mode-dependent id pattern.

- `run`: the visible mini-case (case 0): start keyframe, frames, ticks, `ops`, stdout, `runtimeError`.
- `verdict`: `passed`, `checks` = `completes` (every case finished) then `matches-goal`, `seed`, `codeHash`, `ops`, `cases {passed, total: 3}`.
- The `matches-goal` message is **written by the engine [L D3, Q1, Q4]**:
  - Tweak and Write: the R5 counterexample of the first failing mini-case, with the expected value (AGENTS §5.3 R5, STYLE.md §6): "Wrong result. For the 6 by 2 field your code left (3, 0) without wheat; the goal has wheat there." For Write this is the plain counterexample the brief asks for.
  - Fix: the step's authored `symptom` (brief §3.1 Fix row: "Run shows the symptom again"), in the same "Wrong result. ..." category frame, never the expected state, and only while the player's program still does what the given program does on that case (same result, field, arguments, counts; the engine runs the given program on a 100 ms case deadline, only for a wrong run). Any other wrong program gets the counterexample, as a Write does.
- `status` as for objectives. The step pass is `status === "ok" && verdict.passed`.

### 2.3 Statuses and the new diagnostics

| Situation | Status | Diagnostic code | Note |
|---|---|---|---|
| Player changed text outside the edit region | `gate_error` | `step-locked-part` | position = first differing line, editor coordinates |
| Tweak edit is not one token | `gate_error` | `step-one-token` | |
| Write edit over `maxLines` lines | `gate_error` | `step-too-long` | comment-only and blank lines do not count **[L D3, Q5]** |
| Gate refusal inside the edit (not allowed Java, banned feature) | `gate_error` | existing Gate codes | step Gate, see 3.3 |
| Does not compile | `compile_error` | existing | |
| Reference fails to compile or run | `infra_error` | `infra-engine` | content bug, never the player's; also caught by `content:verify` |
| Island not live (production) | `objective_locked` | `objective-locked` | built by the route, 409; message "<Island> is coming soon: its steps cannot run yet." |
| Unknown step id, or an objective id in a drill | `infra_error` | `infra-request` | 400, from the route |
| Others | as objective runs | | `runner_busy`, `quota_exhausted`, `time_limit`, `memory_limit`, `runtime_error` |

The `gate_error` description in `contract.ts` ("after javac's analysis") needs one sentence added: step-region refusals come before javac. No enum change.

### 2.4 `runNote()` **[L D3, Q4]**

Shape and the 13 reason names stay frozen; the lead tells the play lane. Mapping of step replies:

| Reply | `runNote` reason | Line shown |
|---|---|---|
| ok and passed | (kind `passed`) | n/a |
| ok, `matches-goal` failed | `checks-failed` | stage 3 change: the `matches-goal` check's message when the verdict has that check; otherwise today's "N of M hidden tests passed" |
| ok, a case ran out of ticks | `out-of-moves` | as today |
| `gate_error` from a step region code | `not-allowed` | the diagnostic message, with its file and line |
| `compile_error`, `runtime_error`, `time_limit`, `memory_limit`, `objective_locked`, `runner_busy`, `quota_exhausted`, `infra_error` | `compile-error`, `crash`, `time-limit`, `memory-limit`, `locked`, `too-many-runs`, `runs-used-up`, `offline` or `server-error` | as today |

Every step outcome fits an existing reason, so nothing is an open question here. `stepFailureText` from the first draft is dropped. One wording gap: the `locked` line says "This challenge is not open yet"; for a step it should say "step". `runNote` takes only the response, so it cannot tell; left as a wording item for the lead.

## 3. The engine's step command (drill mode)

### 3.1 Pieces and what they reuse

New (engine module `farmbots`):

| File | Job |
|---|---|
| `cli/DrillCommand.java` (rewritten) | **[L D1]** The drill's objective-hidden-cases stub is replaced by the step command: same class, same `EngineCommand` base, same `Main` dispatch (`drill`), same watchdog, rehearsal, marker and envelope. Its registry argument becomes the step registry |
| `step/StepDef.java` | One parsed step: id, kind, wrapper, scaffold files with regions, reference files, features, compare, cases, maxLines. Parsed from JSON with the existing `cli/MiniJson` |
| `content/StepIndex.java` (generated) | `static String json(String id)`, a `switch` over one string constant per step. Constants are separate, each under the 64 KB class-file limit (lint caps `step.json` plus files at 16 KB); no resource file, so `engineHash` (which hashes sources) covers the content for free [E] |
| `step/Splice.java` | Region extraction, read-only check, one-token and line-count rules |
| `step/CaseSpecs.java` | The generic case generator of 1.4 |
| `step/StepSpec.java` | `ObjectiveSpec` for one step: `id()`, `caseCount() = 3`, `makeCase`, structure rules from `call`, `featuresUnlocked`, two check modes (record, compare) |
| `step/Fingerprint.java` | The comparison record of 3.4 and its plain-words diff |

Reused unchanged: `EngineCommand`, `RunRequest` (the mode-dependent id rule aside), `PlayerCompiler`, `Gate` and `Harness.gate`, `FeatureSet`, `AllowList`, `Harness` (cases, fresh class loader per case, budgets, visible session), `RunSession`, `Envelope`, `Verdict`, `CaseRng`, `Plot`, `Case`, `Call`, `Hashes`, `Values`, `Literals`, `Content.features()`.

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

**Step Gate and unlocks [R, "Yes, lessons may use anything (rec)"]:** `FeatureSet.of(Content.features(), stepFeatures)` where `stepFeatures` = the feature ids unlocked by every objective up to and including the concept's gate objective in curriculum order (the same derivation `loadContent` uses for `featuresUnlocked`) plus `step.json.features`. So a step may use the feature its own concept teaches, before the challenge unlocks it. Crops, commands and machines carry no engine-side gate in objective or step runs today (the unlock set will enter the engine only in U5's farm mode, from `save.unlocks`), so step runs skip it by construction. Two guards keep that true: a step drill requires `save: null`, and a U6 test asserts that only farm mode reads an unlock set. Farm runs keep the gate.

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
- Run limits: the drill row of AGENTS.md §5.2 as it stands (watchdog 3 s, kill 6 s, target p50 4 s). **This is the main risk [E]:** a step drill does two compiles (player, reference) in one JVM against a deadline counted from JVM start, and the measured code run already sits at p50 4.45 s with a mean Active CPU of 2.50 s (§5.2 Measured), above the drill target. The cost of the second, warm javac is **unmeasured**.
- **Decision rule [L D2].** Stage 2 first measures, locally and before building the rest: the wall-clock of the first compile of a Home Farm-sized program (cold JVM, production flags: `-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx384m`) against a second compile of another such program in the same JVM, over 20 runs, each on a quiet machine (the 10-minute quiet-window notice applies). Call the second compile's median R.
  - R at most 0.3 s: build as designed (reference compiled at run time, hidden-seed variety kept).
  - R above 0.3 s: choose between **(a)** precompiling the reference classes at engine build time (`engine:build` compiles every step's reference with javac into resources; the engine loads class bytes, so no second javac at run time; hidden-seed variety is kept; costs a build step, a jar-size increase of about 1 to 2 KB per step and a rule that the reference classes are produced by the same Gate), and **(b)** fixed seeds for all 3 cases with reference fingerprints computed by `content:verify` into a generated lock file (no reference compile at run time, but no hidden-seed variety, so a hard-coded answer passes). Recommendation: (a), because (b) gives up the property that makes the check meaningful; (b) only if (a)'s build step proves fragile.
  - Either way the live smoke (stage 3) records step-drill p50 and p95 against the §5.2 drill row; if p50 exceeds 4 s the watchdog moves to 5 s (an AGENTS.md §5.2 table edit, shown to the user first).
- Runner side: nothing new; `DRILL_KILL_MS` already applies to every drill **[L D1]**.
- Brief §3.1 and §9.1 already say no "instant" claim is made for server steps; nothing in this design changes that.

## 4. Route and availability

- Registry: `content:gen` writes `steps` into `lib/content/catalog.generated.json`: `[{id, kind, concept, island, contentHash}]` (server-run steps only, no text). `objectiveAvailability(id, mode, catalog)` in `lib/runner/availability.ts` changes its **drill** branch **[L D1]**:
  - `mode === "drill"`: the id must be in `catalog.steps`; an objective id, `free-plot` or any other id is `unknown` (400 `infra-request`); on `VERCEL_ENV === "production"` an island with `live: false` is `locked`, same message pattern.
  - `run` and `debug` modes: unchanged; a step id is `unknown` there.
- `app/api/run/route.ts`: step 3 of its documented order calls the same function; steps 1, 2, 4, 5 (BotID, body, run slot, runner) are unchanged, so BotID, the 256 KB cap, the 8 slots and the WAF rule cover step drills with no new code. `httpStatusFor` is unchanged.
- The route imports the whole catalog today (briefings and starters included). Adding a slim `steps` array is acceptable; if catalog size grows with U10, move availability to a generated slim file (existing pattern: `registry.generated.json`). Not needed now. [E]
- The `contentHash` per step goes into the catalog so `CATALOG_HASH` (and so the engineHash note on content) changes when a step's content changes. `live` stays out of the hash, as today.

## 5. Content tooling

### 5.1 `content:gen` (pure Node, no JDK)

New outputs (all gitignored, byte-identical across runs):

| Output | Content |
|---|---|
| `engine/src/farmbots/content/StepIndex.java` | per server-run step, one compact JSON constant: id, harness id, kind, wrapper, resolved features, `compare`, `cases`, `maxLines`, `symptom`, scaffold files with `prefix`/`given`/`suffix`, reference files. Variants and fakes are not in the jar (only `content:verify` reads them, from the plan). `static String json(String id)`, `static List<String> ids()` |
| `lib/content/catalog.generated.json` | `steps: [{id, kind, concept, island, contentHash}]` |
| `lib/content/registry.generated.json` | `steps: { "<concept>": ["B2.3.1/watch", ...] }` from each `concept.json.steps` (all kinds); `lib/game/catalogRegistry.ts` passes it as `buildRegistry`'s second argument, which already exists as `stepsOf` |
| `lib/content/steps/<island>.generated.json` | client bodies of the server steps: `{id, kind, concept, title, goal, symptom, hints, bugLines, wrapper, files[{name, content}], region, shown}`; `region` = `{file, kind: "token", line, column, length}`, `{file, kind: "lines", firstLine, lastLine}` or `{kind: "all"}`; `shown` = `{edit}` or `{files}`, the reference answer for "Show me". Imported dynamically per island so it stays out of the slim registry and the 150 KB landing budget |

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

1. **Submission.** `RunController.submit()` is mode-agnostic: it posts any `RunSubmissionV2`. For steps: `{v: 2, mode: "drill", objectiveId: "B2.3.1/tweak", wrapper, files, save: null}` where `files` is the player's full text (scaffold with their edit) **[L D1]**. `parseRunSubmission` gets the mode-dependent id pattern; `RunMode` is unchanged.
2. **Save safety is already there.** `applyRun` returns `ignored("not-run-mode")` for any mode other than `"run"`, so a step drill (`lib/game/progress.ts`), so a reply can never change objective progress, help counters or `failStreak`. The controller's `saveCommitted` stays false for steps. Contract doc line in `RunDone` ("always for mode `run`") already says so.
3. **`lib/client/stepSession.ts` (new).** `createStepSession({controller, saveStore, registry, now, offsetMinutes})` with `run(stepId, files)`. It subscribes to the controller; on `done` for a step submission:
   - passing reply (`status ok` and `verdict.passed`): `saveStore.update(save => completeStep(save, {stepId, kind, solvedOnTry: wrongRuns + 1, answerShown: false}, now, offset).save)`. `completeStep` already pays once, treats a replay as 0 XP, and records `xpPaid`, `skipped`.
   - failing reply: counts as a wrong run only if it is `ok` with a failed verdict, or `runtime_error`, `time_limit`, `memory_limit` with changed code; compile errors and the three step gate refusals do not count (they never ran the program), the existing challenge rule of AGENTS.md §2 "Crash runs" applied to steps **[L D3, Q2]**.
   - `showMe(stepId)`: available from the 2nd wrong run; reveals `shown` and calls `completeStep(..., {answerShown: true, solvedOnTry: wrongRuns + 1})`, which pays `SHOWN_ANSWER_XP` (1) and marks the record shown. No server run.
   - The wrong-run counter and the hint index live in memory per step view (reset on reload or when the player leaves the step). `steps.records` has no tries field; adding one means a schema 3 parser change for little gain. **[Q3, the one open question]** Hint ladder from the brief's trigger table: Tweak shows its plain result on run 1 and hint 1 on run 2; Fix and Write show hint 1 on run 1, hint 2 on run 2 (Fix highlights `bugLines`), hint 3 on run 3. The session exposes `hintLevel`; the screens (play lane) render it.
4. **Replays of done steps** are allowed (a step run), pay 0 XP, and `completeStep` returns `replay: true`.
5. **Messages.** No separate step helper: `runNote()`'s `checks-failed` line becomes the `matches-goal` message when the verdict has that check (stage 3, section 2.4) **[L D3, Q4]**.
6. `runner_busy` shows the friendly retry already ruled; `runNote` gives `too-many-runs`.

## 7. Test plan and stages

### 7.1 Tests

| Layer | What | Where |
|---|---|---|
| Java unit | `Splice`: prefix/suffix match, CRLF, first differing line; Tweak lexer (accepts `3`, `-3`, `WHEAT`, `<=`; refuses `2 + 1`, `WHEAT;`, empty, a comment); Write line count with comment lines | `engine/test/farmbots/test/` |
| Java unit | `CaseSpecs`: same seed same case; draw order golden; ranges; labels unique; case 3 equals case 0 | same |
| Java unit | `Fingerprint.diff` priority and wording; `ops` modes; position and ticks flags | same |
| Java integration | The step command (`DrillCommand`) end to end on 3 hand-made steps (a Tweak, a Fix, a Write): reference passes; given fails with the right message; locked-part, one-token, too-long give `gate_error` codes; reference compile failure gives `infra_error`; time limit gives a partial verdict | same, on the real jar |
| Gate corpus | One fixture per refusal (lambda in the edit, banned symbol inside the edit, feature use allowed by step features) | `engine/test/farmbots/corpus/` |
| Node | `validateStep` golden cases; `gen` output byte-identical across runs and `--check` stale detection; `catalog.steps`, `registry.steps`, `StepIndex.java` | `tests/engine/content-gen.test.mjs` extension |
| Node | `content:verify` on a fixture step: reference passes 50 seeds twice, given fails on all, second JVM equal | `tests/engine/content-tool.test.mjs` extension |
| Vitest | `parseRunSubmission` step cases (id pattern per mode, `save` null, objective id refused in a drill); `objectiveAvailability` step branch incl. production lock; route order | `tests/api-run.test.ts`, `tests/api-route-run.test.ts` |
| Vitest | `stepSession`: wrong-run counting rules, hint level, `showMe` XP 1, replay 0, `applyRun` untouched by step replies (`not-run-mode`) | `tests/backend/` |
| Live | `npm run test:sandbox` extended: 10 step runs, p50 and p95 recorded in the proof pack, against the decision rule of 3.5 | quiet window announced first |
| Unlock gate | A step uses a feature its concept unlocks while the save has none: passes; `save` non-null in a drill is `infra-request` | Java and vitest |

### 7.2 Stages and sizes (re-estimated under D1 to D4) **[L D5]**

| Stage | Content | Size |
|---|---|---|
| 1. Format and tooling (unblocks U8) | `step.json` and `concept.json` schemas and marker rules (`validateStep` in `scripts/content/lib.mjs`); `gen` outputs (`StepIndex.java`, catalog `steps`, registry `steps` wired through `lib/game/catalogRegistry.ts`, per-island client bodies); Node lint rules; throwaway fixtures per kind in tests only; authoring guide `docs/content/steps.md`; tests | 0.5 round (built on this branch) |
| 2. Engine step command | First the local latency measurement and the D2 decision (3.5). Then `DrillCommand` rewritten as the step command, `StepDef`, `Splice`, `CaseSpecs` (Home Farm vocabulary), `StepSpec`, `Fingerprint`, `ObjectiveSpec.minCases`, `Limits.STEP_CASES`, `RunRequest` drill id rule; Java tests and corpus fixtures. D1 removes the mode plumbing and D4 the prices, shelf and ledger generators | 1 round (1.25 if D2 picks option (a)) |
| 3. Contract, route, verify, client, live smoke | `contract.ts` (drill id pattern, drill `run` part, the `checks-failed` line from `matches-goal`), `availability.ts` drill branch, `ContentTool` step plan and `content:verify` rules (reference 50 seeds twice, given fails, variants pass, 2-JVM check), `stepSession`, vitest, live latency smoke | 0.5 round |

**Total 2.0 rounds (2.25 if option (a) is chosen), against the brief's 1.5.** The first draft said 2 to 2.5; D1 (no new mode) and D4 (smaller vocabulary, fakes optional) save about 0.25 to 0.5. 1.5 still does not hold: the engine command (a second compile pass, a generator, a differ) is about 600 to 800 lines of Java plus tests, and the content tool needs a second plan shape. U8 can start authoring after stage 1; its steps cannot be called verified until stages 2 and 3 land.

## 8. Open questions for the user

Settled by the lead (D3), kept here so the reasons stay with the design:

- **Q1** counterexample wording: R5 (AGENTS §5.3) and STYLE.md §6's example ("the right answer is 2") mean Tweak and Write show the expected value; Fix shows its authored `symptom`. Wording remains a draft checked at the Home Farm milestone.
- **Q2** wrong runs: the existing challenge rule (AGENTS §2 "Crash runs") applies to steps.
- **Q4** the engine writes the `matches-goal` message; stage 3 changes `runNote()`'s `checks-failed` line to it when present; shape and reasons stay, play is told.
- **Q5** comment-only and blank lines do not count toward the 3-line cap.
- **Q6** `ops` defaults to `equal`; `atMost` and `ignore` are authoring options.

**Q3. Hint progress across a page reload (the one open question).** Recommendation: kept in memory only, so reloading a step restarts its hints but never loses XP or a done step; this needs no save change. Alternative: persist a `tries` field in `steps.records` (a schema 3 parser change), so hints and "Show me" survive a reload. Player-visible, small.

Engineering choices (recommended, not asked): a step run is a drill run reusing `objectiveId` for the step id **[L D1]**; generic seeded generator with `pinned`, cut to Home Farm's vocabulary **[L D4]**; case 0 fixed and aliased to the visible slot (1.4); `gate_error` for locked-part, one-token and too-long (2.3); `StepIndex.java` over a jar resource (3.1); step Gate features derived plus explicit list (3.3); reference run in-process unless D2 says otherwise (3.2, 3.5); 25-line scaffold cap (1.3); `ObjectiveSpec.minCases()` (3.1).

## 9. Assumptions about code I did not fully read

- `PlayerCompiler.compile`, `Rehearsal`, `StackProbe` and `CaseLoader` allow two compilations and two `Harness` instances in one JVM without shared static state (the content tool already runs many programs per JVM).
- `engine/tools/.../ContentTool` and `Plan.java` can take a second plan shape and the existing `verdicts` second-JVM mode can carry step records; I read only `scripts/content/tool.mjs`, not the Java side.
- `lib/runner/engine.ts` applies `DRILL_KILL_MS` to every drill request (seen in `local.ts` and `sandbox.ts` call sites only).
- `lib/save/types.ts` `StepRecord` has exactly `done, solvedOnTry, xpPaid, answerShown, skipped` (read in `steps.ts`), and `MAX_STEP_RECORDS` (1,024) covers about 400 steps.
- `Values` and `Literals` can label an auto-generated case (plots, int args, arrays); I read their use, not their API.
- `Harness` calls each check once per completed case in index order, and the case label is a stable key; the label map handles repeated identical cases because their fingerprints are equal.
- U3 and U4 adopted the `concept.json` and `steps/<kind>/` skeleton of 1.1 (2026-12-13).
- No measurement of any step-drill latency exists; every latency statement above is a hypothesis with a decision rule, not a result.
- The line diff behind `bugLines` is a longest-common-subsequence diff over at most 25 lines; a pure insertion is reported on the scaffold line that follows it (or the last line).

## What is built (stages 1 to 3, 2026-12-13)

Stage 1: the format, `content:gen`, `content:lint`. Stage 2: the engine's step run. Stage 3 except the live latency smoke: contract, availability, the content tool's step checks, `runNote`, the client step session. Not built: the live latency smoke (needs a Vercel token and a quiet window; the D2 decision below stays as measured locally).

### Measured: the second compile (D2 rule)

Measured 2026-12-13 on the development Mac (8 cores), 20 fresh JVMs, production flags `-XX:+UseSerialGC -XX:TieredStopAtLevel=1 -Xmx384m -XX:+ExitOnOutOfMemoryError`: first compile of a small Home Farm strategy p50 148.0 ms, second (a different file set, warm) p50 19.3 ms, whole JVM start to exit 245 ms. Decision under the rule (second compile at most 0.3 s): reference compiled at run time, option (a) not needed. A drill of the pilot's 5 steps through the real jar takes 370 to 780 ms wall on the laptop (JVM start, 2 compiles, 3 + 1 cases).

### Engine (package `farmbots.step`, `cli/DrillCommand`)

- `Limits.STEP_CASES` (3), `STEP_RUN_ID_PATTERN`; `ObjectiveSpec.minCases()`; `CheckResult.failWhole(message)` (a message shown whole, no "category. For label" frame: the Fix step's symptom). `RunRequest`: a drill's objectiveId is a step id, its `save` is null.
- `StepDef` (parses StepIndex's JSON), `Splice` (names, read-only prefix and suffix, one token, code-line cap named in the refusal: "That is more than N lines"), `CaseSpecs` (the Home Farm vocabulary), `StepSpec` (an `ObjectiveSpec` of 3 cases; case 0 and the visible index 3 both draw from `CaseRng.forCase(VISIBLE_SEED, id, 0)`; one check `matches-goal`, category "Wrong result"; `recording(def)` stores the reference's `Fingerprint` per case signature, `comparing(recorded)` judges), `Fingerprint` (return value, crops, moisture, shelf, ledger, array arguments after the call, counted ops under `compare.ops`, position and ticks when asked; `diff` words the first difference; the case signature is the plot's content and the call, not its label).
- `DrillCommand`: step lookup through `StepIndex::json` (unknown step, wrong wrapper or file names: `infra-request`), `Splice` refusals as `gate_error` (`step-locked-part`, `step-one-token`, `step-too-long`), the player's files through the step Gate, the reference through the same Gate (a failure is `infra-engine`), the reference run on the 3 cases to record, then the player's run with the visible case first (the reply's `run` is the case 0 replay), judged against the recording. At the deadline during the reference phase the watchdog's reply is `time_limit` with no run and no verdict. Tweak and Write fail with the counterexample (first difference in the fixed order, row-major for tiles); Fix fails with the authored symptom, whole.
- Reply: `run` = case 0 replay (also with `runtime_error`), `verdict` = `completes` + `matches-goal`, `cases.total` 3.

### Contract, route, content tool, client

- `contract.ts`: `STEP_ID_PATTERN`, `MAX_STEP_ID_CHARS` (128); a drill submission takes only a step id and `save: null`; a drill envelope carries `run` (and `runtime_error` with `run.runtimeError`) and a verdict; a `time_limit` before the player's run has neither.
- `availability.ts`: a drill must name a step in `catalog.steps`; production locks by the island's `live`, message "<Island> is coming soon: its steps cannot run yet."; free-plot and objective ids have no drill; a step id has no run or debug.
- `ContentTool` (plan gains `steps`; `Plan.Step`, `Plan.StepProgram` with `fails`), `StepChecker`: lint compiles the reference, given program, variants and fakes through the step's Gate; verify records the reference on every seed, runs it twice (identical bytes, at most 1 s per seed), checks the given program fails (the visible case too, for Tweak and Write), variants pass, fakes fail exactly as `fails` says (`matches-goal`: every case finished and the end state differs; `compile`, `gate`, `too-long`: refused before any run, by that rule); the 2-JVM verdict comparison covers steps. `scripts/content/tool.mjs` builds the step plan; `lint.mjs` and `verify.mjs` pass the selected steps (`--objective` selects a concept's steps by its gate challenge, `--island` by island).
- `lib/client/runNote.ts`: a verdict with a `matches-goal` check shows that check's message, whole, as the `checks-failed` line (or the `completes` message when a case did not finish; `Out of ticks` stays `out-of-moves`).
- `lib/client/stepSession.ts`: `createStepSession({controller, saveStore, now, offsetMinutes})` with `run(step, files)`, `showMe(step)`, `view(step)`, `subscribe`. Wrong-run counting, hint levels and Show me as section 6; wrong-run counts in memory only (Q3 recommendation).

### Decisions this build made

- Reference compiled at run time, not precompiled (measured).
- Fix shows its one authored symptom for every wrong program, including one that overshoots (the pilot's `runs-five-times` fake plants one tile too many and still reads "Bossy plants one tile too few."). Content question for the author, not an engine one.
- The first difference is row-major and may be an extra crop ("your code left pumpkin at (0, 0); the goal leaves it empty") before the missing one. Kept: the words are drafts.
- `Fingerprint`, `StepSpec` and `StepDef` are public in a package the module does not export, so the content tool and tests reach them.


### Screens for the three kinds (play lane, 2026-12-22)

Tweak, Fix and Write are played on the island lesson screen; the walk counts all steps of a concept (Home Farm: 62 steps, 26 server-run).

- Data: `lib/ui/lessonSteps.ts` keeps every kind. A server-run step carries `server` (wrapper, region, hints, symptom, the engine's scaffold text with its trailing newline, and the shown answer as the text of the player's part). `partOf` and `programWith` cut the player's part out of the scaffold and put it back: the locked text goes to the engine byte for byte. `lib/ui/kit/lessonChoice.ts` needed no change: a lesson is finished only when every step is done or skipped.
- Editing (`components/screens/lesson/LessonEdit.tsx`): Tweak is one text input holding the token, inside its line; Write is one yellow block of coloured code with a plain textarea laid over it (the KitEditor type-ahead pattern), locked lines greyed above and below, numbers running on; Fix is the whole file in KitEditor. The typed text is kept per step in memory (`lib/ui/kit/stepDrafts.ts`).
- Running (`components/screens/lesson/useServerStep.ts`): one `StepSession` per run kit (`RunKit.stepSession`, made in `liveKit.ts` and `kit.ts`). A second Run while a run is out is ignored; a reply that arrives after the player left the step is dropped (an epoch); Bossy acts out the reply's case 0 through the session store's `stageReplay` (key `step:<id>:<n>`). The engine's frames carry no source line, so no line is lit.
- Results (`stepResult.ts`): a pass shows only "All N tests match." with the XP chip; a wrong run the "Not yet" line `runNote` gives, with the marked line for a compile error; `step-one-token` and `step-too-long` show the two approved sentences (the limit is read from the engine's message). Busy, offline and server errors show the sentences the challenge screen shows and never count as a wrong run (the session decides).
- Help: hints unlock as `stepSession.view` says (Tweak 1 after the 2nd wrong run; Fix and Write 1, 2, 3 after wrong runs 1, 2, 3); the Hint button wears the attention mark until the note is opened; "Next hint" shows only while an unlocked hint is closed. Show me appears after the 2nd wrong run, puts the shown answer in the part and completes the step for 1 XP.
- Fixture kit: a drill on a step id answers from `fixtureReplies.ts` `stepReply` and `stepCrashReply` (marked FIXTURE: a canned verdict of 3 cases, case 0 replay from handoff 1).
- Contract: `parseEnvelope` now takes a drill verdict of at least `STEP_CASES` (3) cases; it required 10 and would have refused every real step reply (found while building the fixture reply).
- Not built: the island's still start field before the first run. Tweak, Fix and Write carry no field in the generated steps (only Watch, Predict and Fill do); Predict's field would need `field` handed to the page and a `{width, height, d}` start frame built from it, plus a still replay of a run with no frames in the stage. Left out.
