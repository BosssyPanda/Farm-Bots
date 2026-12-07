# Content style guide

Rules for all player-facing content: lessons, objective briefings, starters, hints, worked solutions, drills, codex entries, story lines and failure messages. Sources: untagged rules come from the approved plan, as recorded in [AGENTS.md](../../AGENTS.md) §5.3 and §5.8. Rules tagged **(proposed)** were drafted for this guide and are not in the plan: they are user-visible copy rules, so they await the user's ruling (§11 Q7) and the style reviewer treats them as advisory until then. `content:lint` (planned) enforces the measurable rules; the style reviewer ([docs/agents/style-reviewer.md](../agents/style-reviewer.md)) checks the rest. §11 lists open questions that need a user ruling: Q2 and Q7 before M1 step 5 (the 33 ported objectives), the rest before M2 step 12. Q1 was ruled on 2026-12-06.

## 1. Java: IB-style Java 17

| Rule | Detail |
|---|---|
| Version | Java 17 as compiled by Amazon Corretto 17, locally and in the sandbox |
| Never in player-facing code | `var`, records, lambdas, streams; also method references (`::`), switch expressions and arrow labels (`case ... ->`), text blocks, `instanceof` pattern matching, sealed types (user ruling 2026-12-06, §11 Q1); nested, local and anonymous classes (user ruling 2026-12-06: one top-level type per file). The Gate rejects each with a message naming the feature |
| Unlocked Java only | Use only the Java features unlocked at that point in the research tree. Example: `ArrayList` appears only from Market Town (feature gate `java.arraylist`). A locked feature is a Gate error that says "unlocks at <island>" and names the unlocking objective |
| Safety denylist (never, anywhere) | I/O outside the Archive's virtual folder; reflection; threads; `System.exit`, `System.getenv` and similar `System` calls; `native`; catching `Throwable` or `Error` |
| Taught algorithms by hand | Where a code teaches implementing an algorithm or structure (search, sort, stack, queue, linked list, BST), the player writes it. Library structures the syllabus names (`ArrayList`, `HashMap`, `HashSet`) are used, not reimplemented. Structure rules and operation counting (`Shelf.compare/swap`, `Ledger.probe`) prove it (rule R3) |
| Engine import | The runner adds `import farmbots.api.*;` on line 1 with no line shift. Content never shows or imports engine internals |
| Library imports | In `strategy-body` mode, line 1 also imports every `java.util` type the game teaches, locked or not (user ruling 2026-12-07, AGENTS.md §2). Content writes `ArrayList<Integer>`, never `java.util.ArrayList<Integer>`, and never shows import lines in method-body starters. With wrapper `none`, files carry their own imports |
| Formatting (proposed) | As in the existing reference solutions (`engine/solutions/*.java`): 4-space indent, opening brace on the same line, camelCase variables and methods, PascalCase types |
| Not applicable | Generic modern-Java advice that recommends records, `var` or streams does not apply to player-facing content, and neither does advice that recommends the newer syntax banned above |

Beginner islands show only the method body (`wrapper: "strategy-body"`); OOP islands show one tab per file, one top-level type per file, at most 12 files.

## 2. IB command terms

- Every prompt uses the command term of its primary code's understanding (as recorded in `content/ib/syllabus.ts`), in the meaning the guide's glossary gives it.
- Default terms per drill slot (proposed):

| Slot | Default term | The player must |
|---|---|---|
| predict | Predict / Deduce | Give a program's output without running it |
| trace | Trace | Fill a trace table: each variable's value, line by line |
| find-bug | Identify | Find the faulty line(s), then fix them |
| write-code | Construct | Write the method or program |
| flowchart / UML / SQL / gates | Construct / Draw | Build the flowchart, class diagram, query or circuit |
| spec | The term in the code's statement | Follow the code's statement (e.g. B1.1.1: write test cases that catch hidden buggy versions) |

- Confirm each term's meaning against the guide's glossary through ≥ 2 sources when `content/ib/syllabus.ts` is built, the same rule as for codes ([content/ib/SOURCES.md](../../content/ib/SOURCES.md)).

## 3. Lessons

One lesson per in-scope code (77 in total), with a worked example that runs. Layout (proposed):

1. **Title:** the concept in plain words. Lessons may name the technique; story lines may not (§8).
2. **Why here:** 1-2 sentences tying the concept to the island's task.
3. **Explain:** the idea in plain words, reading grade ≤ 8. Define each IB term on first use and link it to the codex.
4. **Worked example:** a complete program of ≤ 25 lines that compiles and runs on JDK 17. Any output shown comes from execution (locked in `verify.lock.json`), never typed by hand.
5. **Walk through it:** a trace of the example; use an auto-built trace table where values change.
6. **Watch out:** 1-3 common mistakes, each mirrored by a find-bug drill where possible.

## 4. Drills

Every in-scope code gets 5 drill slots:

| Slot | What it asks |
|---|---|
| predict | Output of a short program |
| trace | Trace table of a short program |
| find-bug | Locate and fix a planted bug |
| write-code | Write code that passes hidden cases |
| category slot | By category: flowchart / UML / SQL / gates / spec |

**Answer keys come from execution, never hand-tracing:**

| Slot | Key source |
|---|---|
| predict, trace | Run on JDK 17 with `//@trace` markers instrumented |
| find-bug | The buggy version fails, the fixed version passes, and the diff equals `bugLines` |
| flowchart | A TypeScript interpreter and generated Java must agree |
| SQL | Pinned sql.js |
| gates / K-maps | Full truth tables plus brute-force minimality |

Results are locked in `verify.lock.json`, and CI re-runs every key. Never edit `verify.lock.json` by hand.

**`content:lint` rules:**

| Rule | Limit |
|---|---|
| Program length | ≤ 25 lines |
| Choices (multiple-choice prompts only) | Exactly 4, all unique |
| Correct-answer position | ≤ 40% in any one position, per slot |
| Java used | Only Java unlocked by that point |
| Reading grade | ≤ 8 |
| Duplicates | None (duplicate detection) |

(Proposed) Distractors are real mistakes a learner makes (off-by-one, integer division, wrong comparison, missed update), never jokes or impossible values.

## 5. Objectives

Each objective is designed so the intended concept is the realistic way to pass.

| Rule | Requirement |
|---|---|
| R1 | The starter fails |
| R2 | Pass/fail comes only from ≥ 10 hidden cases |
| R3 | The concept is proven by structure facts or operation counts |
| R4 | The reference passes 50 seeds; every fake fails its expected check; variants pass |
| R5 | Failure messages name the category and show one counterexample |

- Objectives run on seeded scenario plots. The hidden harness runs 20–40 cases per objective from a server seed, each on a fresh loader with 250 ms and 200k steps.
- Grading observes only engine-owned state, return values and operation counters. `watch()` is display-only: never grade it.
- Structure rules available to checks: `requiresMethod`, `requiresRecursion`, `requiresNestedLoop`, `forbidsSymbol`.
- At least 2 fakes per objective: the plan sets this floor for the 33 objectives ported in M1; extending it to every objective is proposed. The `three-peeks` exemplar carries 4.
- Terms: `variants/` holds alternative correct solutions that must pass (R4). A "fresh variant" is the same objective on new seeds, which a player solves after an assisted pass.
- The first pass pays resources; amounts are balance calls in `content/economy/params.ts`, decided by the user at checkpoints C1-C4.

## 6. Messages

- Failure messages name the category and show one counterexample (R5), in plain words. Example shape (proposed): "Wrong result. For prices [3, 8, 12, 20] and target 12 your method returned 1; the right answer is 2."
- The first failing case is the one shown.
- stderr is never shown as a player error; each status (`gate_error`, `compile_error`, `runtime_error`, `time_limit`, `memory_limit`, `objective_locked`, `runner_busy`, `quota_exhausted`, `infra_error`) has its own friendly text.
- Locked features: "unlocks at <island>", plus the unlocking objective's name.
- (Proposed) Say what happened, why, and what to try next. Reading grade ≤ 8. No blame.

## 7. Hints and worked solutions

- Exactly 3 hints per objective, in this order (the order is proposed):
  1. What to look at: the relevant data, API or rule. No method yet.
  2. The approach in plain words and the shape of the code.
  3. A partial skeleton with blanks. Never the full solution.
- **Worked solution:** line by line; it unlocks after 5 failed runs. A failed run compiles, fails a case, and changed the code since the previous run.
- Viewing the worked solution makes the next pass **assisted**: no mastery credit until the player solves a fresh randomized variant on new seeds.
- Hints and worked solutions use only Java unlocked at that point and follow every rule above.

## 8. Story lines and Bossy's voice

- Each story line is ≤ 2 lines of ≤ 140 characters each, in Bossy's voice: a confident foreman panda. (Proposed) Short, direct, dry.
- **Never name the technique:** no algorithm, data-structure or Java-construct names ("binary search", "for loop", "recursion", "ArrayList"). (Proposed) Everyday verbs are fine: the approved Market Town goal is "Stalls are chaos. Sort them."
- The 9 island goal lines are fixed ([AGENTS.md](../../AGENTS.md) §3).
- In-game lines are event-keyed, at most one per 8 s, and mirrored to a screen-reader live region. Bossy's voice is gibberish blips, so the text carries all the meaning.
- No emoji anywhere in content.

## 9. Exemplars (the bar for authors)

| Exemplar | Island | What it shows |
|---|---|---|
| `three-peeks` | Market Town | Binary search on a counted `PriceBoard`; peeks ≤ ⌈log₂(n+1)⌉; 4 fakes |
| `machine-family` | Workshop HL | Inheritance and override through `Machine[]`; no `instanceof` dispatch |
| `crate-ledger` | Harbor HL | A BST with all removal cases; visit bound ≤ height + 1 |

## 10. Non-coding codes

Non-coding codes still get runnable objectives:

| Code | Objective form |
|---|---|
| B1.1.1 | The learner writes test cases that must catch hidden buggy versions |
| A3.2 | Table designs graded on random rows |
| A1.2 | Circuits checked against every input |
| A4 | Java implementations compared against reference numbers |

## 11. Open questions (need a user ruling)

| # | Question | Recommendation |
|---|---|---|
| 1 | The plan bans `var`, records, lambdas and streams. Are method references (`::`), switch expressions and arrow labels, text blocks, `instanceof` pattern matching and sealed types also banned? | **Ruled 2026-12-06:** ban all five in player-facing content (§1) |
| 2 | Does the 25-line limit cover objective starters and reference solutions, or only drills and lesson examples? | Drills and lesson examples only: `crate-ledger`'s BST removal cannot fit in 25 lines |
| 3 | Which reading-grade formula does `content:lint` use? | Flesch-Kincaid grade level, measured on prose only (code excluded) |
| 4 | Over what set is "correct position ≤ 40% per slot" measured? | Across all drills of the same slot within one island |
| 5 | The plan counts 77 lessons (one per code) but places a `lesson.md` in every objective folder. Which objective holds a code's lesson? | The code's primary objective holds the full lesson; other objectives' `lesson.md` is a short briefing that links to it |
| 6 | When does the blind solver count an objective as solved ([blind-solver.md](../agents/blind-solver.md))? The plan sets only "100% solved" and "median ≤ 6 runs" | Solved only if passed without the worked solution, or, after viewing it, a fresh variant is then passed unaided (the game's own rule for mastery credit) |
| 7 | Approve the rules tagged (proposed) in §1-§8: formatting, per-slot command terms, lesson layout, distractor policy, fakes floor for every objective, message shape, hint order, tone, the everyday-verb carve-out | Approve as written |
| 8 | Who creates `content/ib/syllabus.ts` (77 codes, each confirmed by ≥ 2 sources, plus subskills)? No step or role owns it yet | The serial platform session, through a reviewed PR, before M2 step 12 |
