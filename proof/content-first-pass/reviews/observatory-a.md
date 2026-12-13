# Review: observatory (clean-the-readings, pick-the-signal, shrink-the-table, crop-oracle, seed-sorter, score-the-model, cluster-the-plots, basket-rules), 2026-12-13

Desk-check only. Nothing was compiled or run. Checks classes were found at `engine/src/farmbots/islands/observatory/<PascalId>Checks.java` (not in staging). Not found as files by me: no `Glob`/`Grep` was available, so I read each folder by its known paths (spec.json, lesson.md, starter, solution, the one variant named in the brief); any extra variant folder was not seen.

## Extra points

1. Doubles (crop-oracle, score-the-model): both compare with `Math.abs(got - want) <= 1e-6 * Math.max(1.0, Math.abs(want))`; NaN and infinity fall through to a fail. crop-oracle: the reference uses exact long sums, and the solution's double sums of small ints are exact too, so slope, intercept and predict match bit for bit. The variant `means-first` differs by about 1e-14 at most (meanY - slope * meanX with |values| under a few hundred), far inside 1e-6. score-the-model: variant `2.0 * tp / (2 * tp + fp + fn)` differs from `2pr/(p+r)` by about 1e-16. Pass.
2. Division by zero: none reachable. clean-the-readings fillGaps always has a good reading (rounds 0, 1, 2 and the random branch force one); rescale guards `max == min`. crop-oracle rain is never all equal (`variedRain`; the offset is 1..50 mod 51, so the changed value always differs). score-the-model: every case forces plot 0 to be a true positive (round 0 `actual[0] = 1` and predicted copy, round 1 `actual[0] = 1` with all predicted 1, round 2 `predicted[0] = 1` with plot 0 diseased, default forced). cluster-the-plots: every group 0..k-1 gets a point in every update round (round 1: group 1 holds n - 2 >= 1 points). basket-rules: every confidence round has a basket with a (round 0/1 basket 0, rounds 2/3 by construction, default forced). Reference, solution and variant all pass.
3. Tie-breaks: pick-the-signal (lower column) is stated in the briefing, starter comment and Watch out; solution uses strict `>` from column 0; variant scans from the last column down with `>=`, which lands on the lowest tied column. Pinned round 2 (columns 1 and 3 identical) gives 1 for all three. seed-sorter (lower index nearer) is stated in the briefing and starter; solution strict `<` over unused seeds, variant selection sort with an explicit index tie-break, reference strict `<`. cluster-the-plots (lower centre index) stated in briefing and starter; all three use strict `<`. All pass.
4. ML facts: correct and at IB HL depth in every lesson. Two wording issues are listed under pick-the-signal and clean-the-readings.

## clean-the-readings — verdict: pass
- [minor] lesson.md, Explain: "Standardisation shifts and scales a feature so its mean is 0 and its spread is a standard size." "A standard size" is vague -> "so its mean is 0 and its standard deviation is 1".

## pick-the-signal — verdict: pass
- [minor] lesson.md, Watch out: "The score looks at movement together, not size." The score n * sum(xy) - sum(x) * sum(y) grows with how widely the column's values spread, so a wide column with a weaker link can outscore a narrow column with a perfect one. The sentence is a little false -> "Do not pick a feature just because its numbers are big: look at how it moves with the harvest. (This simple score also grows with the column's spread; real filter methods often use correlation, which removes that.)" Optional, but it is the one place a student could be misled at HL depth.

## shrink-the-table — verdict: pass
No findings.

## crop-oracle — verdict: pass
No findings.

## seed-sorter — verdict: pass
- [minor] lesson.md briefing: it says k is odd but never says k is at most the number of known seeds, and gives no seed count. A solution that scans for k nearest crashes (index -1) if k exceeds the count; the generator never does this (k is 1, 3 or 5 and at most the seed count) -> add "k is never more than the number of known seeds (3 to 9 seeds, coordinates 0 to 20)".

## score-the-model — verdict: pass
- [minor] lesson.md briefing: the definitions of TP, FP, FN and TN and the example sit as bullets between the method bullets, and `n` in "(TP + TN) / n" is not defined -> move the definitions and the example out of the method list into a short paragraph and say "n is the number of plots". The tests use 4 to 12 plots.

## cluster-the-plots — verdict: changes needed
- [major] lesson.md, Worked example: it is one full assign and update round with the same shape as the challenge (`Math.abs` gap, strict `<`, `sums[group]` and `counts[group]`, `sums[g] / counts[g]`). The kit and the review rules require a different task from the challenge so the example does not give the answer away; the brief did ask for "one full assign-and-update round", so this is a lead decision -> keep the lesson on one step, for example only the update step on given groups of a different kind of data (soil pH readings in two beds), or only the nearest-centre step printing the group of each value, without the two-array sums and counts pattern.

## basket-rules — verdict: changes needed
- [major] lesson.md, Worked example: `has(basket, item)` plus a loop counting baskets where `has(baskets[i], 1) && has(baskets[i], 2)` is the body of `together()` and the helper of the solution, line for line. The brief asked for "the support of one pair", which is the challenge's own task -> use a different count, for example the share of baskets holding only item 3 with a different helper name and no pair test, or the number of baskets with three or more items.
- [minor] lesson.md, Watch out: "Dividing first gives 0 in whole numbers." It gives 0 unless every basket holding a also holds b, when it gives 1 -> "Dividing first gives 0 or 1 in whole numbers, not a percentage".

## Checks and file-format notes (no defect found)
- Every checks class: imports used, `switch` with `default` or all-return, definite assignment of `columns`, `steps`, `rain`, `rows` etc. holds, no `String.format` or case conversion, all random values from `rng`, every `rng.nextInt(lo, hi)` has lo < hi on every reachable value (checked each call), nulls guarded where the player returns arrays (clean, merge, assign, update); judge paths all end in pass or fail. `Check.Body` is a functional interface, so the lambdas in ScoreTheModelChecks compile.
- Starters fail the named check on a pinned case of every seed: clean-right case 0 (empty array against 1+ good readings), score-right case 2 (column equals harvest, harvests never all equal), merge-right case 0, slope-right case 0 (rain differs and so do the two harvests, slope non-zero), distance-right case 2 (differs only in x), accuracy-right case 0 (all right gives 1.0), assign-right case 0 (empty array against 2+ points), together-right case 2 (every basket holds both, at least 3 baskets).
- spec.json: all eight valid; ids match folders; 3 hints, blanks all exactly 8 underscores with no other underscores; hint 3 is never the full solution (shrink-the-table's gridCells skeleton is the closest, with 3 blanks); structureRules match the starters; caseCount 24 matches 3x8, 2x12, 4x6.
- Lesson Output blocks traced by hand and exact: clean (7,9,4,7 kept, "after: 4"), pick (3 of 4), shrink (100/10, 1000/1, 10000/0), crop (1.5, 1.5, 9.0), seed-sorter (unripe, ripe, unripe), score (TP 2, FP 1, FN 1, TN 2), cluster (groups 0,0,1,1,1; centres 3 and 11), basket (2 and 40 percent). Example lengths 16 to 25 lines (score-the-model's is exactly 25).
