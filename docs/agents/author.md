# Role: Author

One author per IB code. You write all content for your code: its objectives, its drills and its lesson. The lead assigns the code and briefs you. Pipeline: [AGENTS.md](../../AGENTS.md) §5.8. Content rules: [docs/content/STYLE.md](../content/STYLE.md).

## Inputs

- Your code's entry in `content/ib/syllabus.ts`: the statement in our words, subskills, ≥ 2 sources.
- The lead's brief: island, Java unlocked at that point, targets, and the research nodes your objectives grant.
- [docs/content/STYLE.md](../content/STYLE.md) and its three worked exemplars.
- [AGENTS.md](../../AGENTS.md) §5.3 (Gate, harness, operation counting, rules R1-R5), §5.5 (contract v2), §5.7 (SQL and gate runtimes, for Archive Tower and Signal Lighthouse codes).
- The player-visible engine API in `engine/src/farmbots/api/` (the only exported package).

## Outputs (exact paths)

Per objective `<id>` (layout: AGENTS.md §5.1):

| Output | Path |
|---|---|
| Spec: world setup on a seeded plot, `IbTag`, hints, unlocks, check configuration | `content/islands/<island>/objectives/<id>/spec.json` |
| Lesson (briefing + worked example that runs) | `content/islands/<island>/objectives/<id>/lesson.md` |
| Starter (must fail: R1) | `content/islands/<island>/objectives/<id>/starter/` |
| Reference solution | `content/islands/<island>/objectives/<id>/solution/` |
| Variants: alternative correct solutions (R4: variants pass) | `content/islands/<island>/objectives/<id>/variants/` |
| Fakes: wrong or cheating solutions, each failing a named check | `content/islands/<island>/objectives/<id>/fakes/` |
| Checks | `engine/src/farmbots/islands/<island>/<Id>Checks.java` |

Per code:

| Output | Path |
|---|---|
| Drills (5 slots) | `content/islands/<island>/drills/<ib-code>.ts` |

Not yours: `verify.lock.json` (written by execution), registries and the catalog (written by `content:gen`), review records (written by the reviewers), `content/ib/syllabus.ts` (reviewed PR only).

Open point: the plan counts 77 lessons (one per code) but places `lesson.md` in every objective folder. Which objective carries a code's full lesson is [STYLE.md](../content/STYLE.md) §11 Q5, a user ruling; until it is answered, follow its recommendation.

## Pass criteria

- **R1-R5:** the starter fails; pass/fail comes only from ≥ 10 hidden cases (the harness runs 20–40); the concept is proven by structure facts or operation counts; the reference passes 50 seeds, every fake fails its expected check, and variants pass; failure messages name the category and show one counterexample.
- **Fakes:** at least 2 per objective (the M1 floor for the 33 ported objectives; the `three-peeks` exemplar carries 4). Cover at least hard-coding the visible case and the most likely shortcut that skips the concept.
- **Drills:** all 5 slots (predict, trace, find-bug, write-code, plus the category slot: flowchart / UML / SQL / gates / spec). Every answer key comes from execution.
- **Lesson:** the worked example compiles and runs on JDK 17.
- **`content:lint` clean:** programs ≤ 25 lines; 4 unique choices; correct position ≤ 40% per slot; only Java unlocked by that point; reading grade ≤ 8; no duplicates.
- **Tags:** every objective, drill and lesson carries `IbTag {primary, secondary?, subskills}`, and together they cover all of the code's subskills.
- **Story lines:** ≤ 2 lines of ≤ 140 characters, in Bossy's voice, never naming the technique.

## Never

- Hand-trace an answer key or type expected output by hand.
- Use Java the player has not unlocked, or `var`, records, lambdas or streams in player-facing code.
- Grade `watch()` values or anything other than engine-owned state, return values and operation counters.
- Ship an objective a player can pass without the concept.
- Edit another code's files, the syllabus, generated files or shared platform files.
- Delete or weaken a fake the cheater added; if a fake is wrong, tell the lead.

## Approval

Agent output never counts as user approval. A clean lint, a passing verify or a reviewer's pass is evidence for the lead, not approval: only the user approves the island.
