# Proof: first-pass challenges (challenges lane, 2026-12-13)

Branch `claude/content-challenges-b6747d`, local only (never pushed). What was built and why is in [docs/content/first-pass-coverage.md](../../docs/content/first-pass-coverage.md). Every heavy job ran behind the memory gate (`fb-gate.sh`) and the machine-wide lock (`lockf -k -t 1800 ~/Developer/.farm-bots-heavy.lock`), one at a time. `tools/run-proof.sh <tag> <job>...` re-runs any row; `tools/check-examples.mjs` is the lesson-example runner.

## Checkpoint: 33 existing + 38 single-file challenges (commit 4fb3441)

| Layer | Command | Result | Evidence |
|---|---|---|---|
| Content rules | `npm run content:lint` | 71 objectives, 0 problems | `logs/lint-checkpoint.log` |
| Hidden tests | `npm run content:verify` | 71 objectives, 0 problems; 1059 verdicts match between 2 JVMs; 97.3 s | `logs/verify-checkpoint.log` |
| Engine tests | `npm run engine:test` | 439 passed, 0 failed | `logs/engine-test-single-b.log` |
| Coverage | `npm run engine:test -- --coverage` | 439 passed; lines: harborwarehouse 98.9%, hedgemaze 87.5%, homefarm 95.8%, markettown 98.9%, observatory 95.9%, signallighthouse 95.1%, windmillworks 95.5% (bar 80%) | `logs/coverage-single-b.log` |
| Lesson examples | `node tools/check-examples.mjs` | 38 lessons, 0 failing: each compiles, runs, prints exactly the lesson's Output block, is at most 25 lines, and prints the same in a Turkish locale | `logs/examples-checkpoint.log` |

## All 85: 33 existing + 52 new (the commit that adds this file's final form)

| Layer | Command | Result | Evidence |
|---|---|---|---|
| Content rules | `npm run content:lint` | 85 objectives, 0 problems | `logs/lint-all.log` |
| Hidden tests | `npm run content:verify` | 85 objectives, 0 problems; 125.3 s (budget 300 s) | `logs/verify-all.log` |
| Engine tests | `npm run engine:test` | 438 passed, 1 failed: `VisibleCallTests` "call: every method challenge's visible run ...", because the test compiles only `solution/Strategy.java` and 14 challenges have several files (first error: `cannot find symbol`, `Strategy.java` line 6, `crate-bag`). Accepted by the coordinator; the fix is the backend lane's | `logs/engine-test-all.log` |
| Lesson examples | `node tools/check-examples.mjs` | 52 lessons, 0 failing | `logs/examples-all.log` |
| Web tests | `VITEST_MAX_WORKERS=2 npm run test` | 595 passed, 3 failed, 9 skipped (607). The 3 are Gate corpus fixtures that expect the "no feature registry" message for a locked `ArrayList`; `growing-list` now unlocks it by content, so the Gate names the island and objective instead. The fix (expected text) is the backend lane's | `logs/vitest-all.log` |
| Coverage | not run on this state | Waits for the engine-test loader fix; `clockworkworkshop` and the four multi-file Harbor classes have no number yet | – |

## Earlier runs kept as a record

| Log | What it shows |
|---|---|
| `logs/engine-build-1.log` | First build with all 52 new checks classes: exit 0 under `-Xlint:all -Werror` |
| `logs/content-lint-1.log` | First lint, 85 objectives, 1 problem: the Gate crash on `new HashSet<Integer>(...)` (an engine bug; content now avoids it) |
| `logs/content-verify-1.log` | First verify, 32 problems, all one cause: 8 challenges named their graded method `run`, which the harness reserves |
| `logs/content-verify-2-renamed.log` | Those 8 after the rename, plus 3 others that changed: 11 objectives, 0 problems |
| `logs/engine-test-single.log` | 438 of 439: the engine rule against static arrays in checks classes (16 fields, since turned into `List.of`) |
| `logs/lint-single.log`, `logs/verify-single.log`, `logs/lesson-examples-1.log`, `logs/chain-single-a.out` | Earlier passes on the checkpoint state |

## People-shaped checks (helper agents, judged by the lane)

| Check | Result | Evidence |
|---|---|---|
| Blind solver: sees only the lesson, the starter and the hints, writes a solution | 52 of 52 solved, 0 hints used. Two (`safe-reading`, `bug-hunt`) were redone with the hints withheld after the first solver saw them by accident. Every answer passes verify on 50 seeds | `variants/blind-solver/` in each new objective; `logs/verify-all.log` |
| Style and IB review, desk-check of every file | 0 critical, 8 major (all fixed), 57 minor | `reviews/*.md` |

Minor review findings left as they are: `manifest-match` keeps `retainAll` in its worked example; `chain-of-crates` reports a wrong chain whole, not the first differing node; `wind-up-carts` and `serial-numbers` optional polish; `wire-it-up`'s example is the mirror of one target (as designed); `hedge-cutter` ships one fake although the author kit said none (the recursion rule needs it).

Nothing here is a user approval. The founder has not yet seen the six Home Farm thinking-topic challenges.
