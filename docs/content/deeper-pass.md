# Deeper-pass backlog

The first full pass grades with hidden random tests only (user ruling 2026-12-08, AGENTS.md §2 "Breadth-first"). Fakes, structure rules and the cheater gate come in the deeper pass. This file lists what the first pass found for that pass, objective by objective, so nothing is lost. Remove an item when it lands.

## Engine and harness

- **Loop-pass hooks:** source instrumentation that closes the loop-evidence cheats left after step 5a's fix round 1, with the recursion-evidence hook, the `deepest()` sampling hole and same-line residuals.
- **StackOverflowError determinism:** before any `requiresRecursion` rule, add a no-base-case fixture to the 2-JVM determinism check. The `completes` message names the player line where the overflow struck, and that line may differ between JVMs.

## Structure rules and symbol bans

| Objective | Item |
|---|---|
| stock-the-stall, field-stats, grid-totals | `forbidsSymbol` for `Arrays.sort`, `Math.min` and `Math.max`, so lowest, highest, bestIndex and gridMax need the loop. stock-the-stall's for-each variant then changes too |
| grid-totals | `requiresNestedLoop` |
| compose-helpers | `requiresMethod` for cropYield with caller player, so totalYield must call it; today the closed form `(maxWater + 1) * (maxWater + 1)` passes |
| count-the-digits | `forbidsSymbol` for `String.valueOf` |
| name-scan | `forbidsSymbol` for `String.replace` and `String.split`; keep `indexOf`, which a variant uses |
| tidy-the-stalls | Decide whether B2.4.3's bubble sort needs a compare-count rule: insertion sort by neighbour swaps makes the same swaps and passes |
| mastery-garden, recursive-factorial, recursive-power | `requiresRecursion` and its required fakes (dead-branch, never-recurses); today a loop passes |

## Fakes

- boolean-helper and compose-helpers have 1 fake each; the deep pass wants at least 2.
- Every other ported objective has at least 2 fakes, and each of its checks is the expected failure of the starter or a fake.

## v1 parts dropped in the port

Each was graded only through `watch()` in v1, and another objective covers its concept (the step 5b rule).

| Objective | Dropped | Covered by |
|---|---|---|
| store-the-reading | total, gap and doubled arithmetic | sum-the-row, count-the-digits |
| classify-moisture | the "DRY", "OK" and "WET" labels | field-grader (String comparison) |
| the-long-rows | the watched tiles counter | the planted row |
| sum-the-row | the count of readings above 5 and the watched index | threshold-count |
| field-pattern | the watched seedling total | the planted triangle |
| count-the-digits | the watched digit sum | decode-the-code, sum-the-row |
| write-a-helper, boolean-helper | fixed watched calls | harness calls on random inputs |
| compose-helpers | run()'s loop over levels 0-4 | totalYield(maxWater) |
| name-scan | the farm.crops() array scan and total letter count | Market Town's array objectives |
| stock-the-stall | the count output and the crop-name parallel array | `.length` throughout; pick-the-best (crops follow prices) |
| field-stats | separate total and max outputs | stock-the-stall |
| find-the-crop | the watched comparison count and the fixed PUMPKIN target | fast-market (counted probes) |
| fast-market | watched low, high and mid, the comparison count, the fixed target 21 | the engine's probe count |
| tidy-the-stalls, pick-the-best | watched loop counters, swap counts and result names | the engine's swap count and the shelf the method leaves |
| mastery-garden | the "all eight concepts mastered" premise | – |

## Visible cases

Since M1 step 6 the visible run is a typical case, one past the hidden cases (AGENTS.md §5.5), never a pinned edge case. A typical case can still land on a dull branch. The hook that picks an illustrative visible case exists (`ObjectiveChecks.makeVisibleCase`, 2026-12-13): field-grader (a score below 70, so Bossy did nothing) and ripeness-check (an unripe crop) use it since the founder's ruling "A field where Bossy acts", and a content test now fails if any `Strategy.run` reference does nothing on its visible field. Left for the deeper pass: fast-market's board holds 1 or 2 prices, so one probe finds the answer.

## Content questions for the deeper pass

- threshold-flag and field-grader carry a temperature and a score in `farm.moisture()`, as v1 did; a proper readings data kind is a platform change.
- split-the-harvest's fullBaskets (`crops / basketSize`) is close to write-a-helper's packs (`crops / 6`); both stay for now (B2.1.1 and B2.3.4).
