# Review: home-farm (6 objectives), market-town (2 objectives), 2026-12-13

Desk-check only: nothing was compiled or run. Checks classes were read against `Call`, `Case`, `CaseRng`, `CaseState`, `Check`, `CheckResult`, `Values` and `Plot` (including `Plot.withPrices(int...)` and `prices()`); every call used exists with those types. Pinned cases, solutions and variants were traced by hand; reference, solution and variant agree on every case the generators can make (test-the-packer: all 7 buggy packers checked for sizes 2 to 9 against both the solution plan and the variant plan, all caught).

## safe-reading — verdict: changes needed
- [major] lesson.md briefing: it says "When either text is not a whole number, return -1. When baskets is 0, return -2." but never says which wins when both hold. The checks pin it (round 4: crops garbled, baskets "0", answer -1; the random rounds make it too) -> add one line: "If a text is garbled, return -1 even when baskets is 0."
- [major] lesson.md "### Worked example": `parse("42")` / `parse("4x")` with `try { parseInt } catch (NumberFormatException) { return -1; }` is the challenge's `reading` method, with the same two texts as the briefing. It gives the first answer away and breaks "different data and a different task" -> use another task, for example `perCrate(int coins, int crates)` that catches `ArithmeticException` and has a `finally` print, with different numbers; rewrite Output and Walk through to match.
- [minor] solution/Strategy.java lines 2 and 11: the comments above `reading` and `share` state the rule but give no example (the kit asks for one) -> add `reading("42") is 42` and `share("12", "4") is 3`, as the starter has.

## bug-hunt — verdict: pass
- [minor] lesson.md Explain: "In the farm editor, drone.watch shows a value in the same way." `longestRun(String)` has no drone in scope, so the player cannot use it here -> say "In the farm editor, a watch call shows a value" without naming `drone`, or drop the sentence.
(Starter traced: fails `run-right` on round 0 "R" (answer 1, starter 0), rounds 2 and 3 as well; round 5 passes by design. Solution and `update-as-you-go` agree with the reference on all pinned rounds. Output block of the worked example is exact.)

## follow-the-chart — verdict: pass
No findings.
(Traced minutes(0)=7 with path 0, 12, 24, 36, 43, 50, 57, 64; 29 gives 4; 30 gives 5; 59 gives 1; 60 and 99 give 0. `two-loops` equals the chart: after the first loop moisture is at most 41, so the second loop never needs +12. Output block exact.)

## hay-pyramid — verdict: pass
- [minor] HayPyramidChecks.java `balesRight`, the `why` text: `"the layers add 1 + 2 + ... + " + layers` reads oddly for layers 1 and 2 (pinned round 1 is layers 1: "1 + 2 + ... + 1 bales, which makes 1") -> for layers 1 write "one layer needs 1 bale", or build the sum text only when layers >= 3.
- [minor] lesson.md Worked example: the code shows pattern recognition and abstraction only; "Decomposition | One question only" shows nothing split. The lesson's second point is decomposition into two questions -> optional: add a second small method (for example `sectionsFor(int posts)`) so the example splits into two parts, within 25 lines.

## test-the-packer — verdict: pass
- [minor] lesson.md "### Worked example" / "### Walk through it": the lesson is about writing a spec, but the ticket-office spec ("under 13 pays 5, 13 to 64 pays 10, 65 and over pays 7") appears only after the code, in the walk-through -> state that spec in one line directly above the code block (the line count of the code stays 22).
(All 6 solution tests and all 6 variant tests are right by the spec for every size 2..9 and every test has crops <= 10 x size; both plans catch kinds 0 to 6 for every size, including kind 5 at sizes 2 to 5 and 7 to 9. Starter `"0:0"` passes plan-valid and fails bug-caught on case 0 (kind 0). The reading of the kind from `state.plot().prices()[0]` compiles and cannot be seen by the player.)

## field-setup — verdict: pass
- [minor] lesson.md Explain: the first IB term, "Computational thinking", is not bold; the kit asks for bold on each IB term at first use -> bold it.
- [minor] lesson.md Worked example and Walk through it show decomposition and abstraction only; the Explain also teaches pattern recognition ("solve it once, then reuse it") but the example never reuses a helper -> optional: let `waterTime` call a shared `trips(int litres)` twice, or add one sentence to the walk-through that `shared-helpers` style reuse is the same idea.
(Rounds 1 and 2 give fence 40 and 42 for every seed; starter fails `fence-right` on case 0, 1 x 1. Briefing states the exactly-40 rule. `shared-helpers` equals the solution.)

## growing-list — verdict: pass
- [minor] spec.json hint 3: the blanks hide only `add`, `size` and `get`, which hint 1 already names, so the skeleton is in effect the full solution -> blank the condition and the array size instead, for example `if (weights[i] >= ________)` and `new int[kept.________()]`, and keep the call names unblanked.
(Rounds traced: round 2 (min 1) makes the starter fail; `rng.nextInt(1, min)` in rounds 3 and 4 always has min >= 30; null result guarded. Worked example Output is exact: evens 8, 6, 10 -> size 3.)

## count-the-steps — verdict: pass
- [minor] lesson.md briefing and Explain: "exact worst-case number of checks" uses "worst-case" without defining it -> add "(the most checks the code can make)" in the briefing and one sentence in Explain that Big O is usually quoted for the worst case.
- [minor] lesson.md Explain: "The counts for a small n look alike" is false for the table above it (n = 10 gives 100 against about 4) -> write "For a small n every method is quick, but at a million items an O(n squared) method is hopeless and an O(log n) one is instant."
(halvingChecks: 1 -> 1, 7 -> 3, 8 -> 4, 1,000,000 -> 20 for both solution and `add-them-up` (counts k with 2^k <= n); pairChecks 499,999,500,000 at 1,000,000 in long for both; starter fails `scan-right` on case 0. Worked example Output is exact.)
