# Review: observatory (reward-trail, seed-breeder, frost-alarm, field-scanner, pick-the-model), 2026-12-13

Desk-check only: nothing was compiled or run. Checks classes were read at engine/src/farmbots/islands/observatory/.

## reward-trail — verdict: pass
- Extra (1), tolerance: learnRight uses `close()`: `|got - want| <= 1e-6 * max(1, |want|)`; NaN and infinity fail. The solution, the variant and `learnReference` evaluate the same operations in the same order ((reward + discount * bestNext) - old, then old + rate * that), so they are bit-identical, not just within tolerance. Pass.
- Extra (2), ties: "A tie goes to the lowest index" is in the briefing, the starter comment and the checks message. The solution uses strict `>` from index 1. The variant scans down from the last index with `>=`, so the lowest index among equal maxima wins. Both agree with the reference on pinned round 2 (the maximum appears twice).
- Pinned rounds trace correctly. learn round 0: rate 1.0, reward 1.0 to 10.0, bestNext 0 to 10, so the answer is at least 1.0 and the starter's 0.0 fails `learn-right` (case 0). choose round 2: roll equal to explore, in 1..99 (exploit). Round 3: roll = explore - 1 (explore). Round 1: explore 100 with roll at most 99. All `nextInt(lo, hi)` calls have lo < hi.
- Briefing examples check out: learn(2.0, 10.0, 4.0, 0.5, 0.5) = 7.0; choose({4, 8, 6}, 8, 30) = 8 % 3 = 2; choose({4, 8, 6}, 40, 30) = 1.
- Worked example Output (5.0, 7.5, 8.75, goal 10.0) is exactly right. The class is 13 lines.
- Extra (4), ML facts: correct. Minor: "never overshoots" holds only for a rate of 1 or less, which is the case in the example.
- [minor] spec.json hint 1: it already gives the approach ("Work from the inside out: first ...") and hint 2 repeats it. Hint 1 should say only what to look at.

## seed-breeder — verdict: pass
- No compile problems found: every `nextInt(lo, hi)` has lo < hi. Round 1 of fittest with 2 seeds gives `nextInt(1)` then `nextInt(1, 2)`. Crossover round 2 uses `nextInt(1, length)` with length at least 4. `Arrays` is imported and used.
- The tie-break (lowest index) is in the briefing and the starter comment. The solution uses strict `>` and the variant uses `score > bestScore`, so both agree with the reference. Pinned fittest round 1 has two exact copies of the target and the others are forced not equal to it, so the tie is real.
- The starter fails `fitness-right` on round 0, case 0: genes equal to the target gives a score of at least 4, and the starter returns 0.
- Worked example traced: a scores 2, b scores 3, child {1, 0, 1, 1, 1} scores 4. Output is exactly right. The class is 21 lines.
- Briefing examples check out: fitness = 2, crossover = {1, 0, 0, 0}, mutate({1, 0, 1}, 1) = {1, 1, 1}.
- Extra (4), ML facts: correct and at IB depth (population, fitness, selection, crossover, mutation, termination, travelling salesperson).
No findings.

## frost-alarm — verdict: changes needed
- [minor] lesson.md briefing: "the inputs, weights and bias can be negative" is wrong for inputs: the generator draws inputs 0 to 5, never negative. -> "weights and bias can be negative; inputs are 0 or more".
- Checked and fine: the `withTotal` generator keeps bias within -10 to 10 (sum is between -6 and 6, total between -3 and 3). Pinned totals are exact. learn round 1 has total 0 to -3 with wanted 1, so the neuron gives 0 and error is 1. Round 2 has total 1 to 3 with wanted 0, so the neuron gives 1 and error is -1. The starter fails `fire-right` on round 1 (total exactly 1 gives 1, the starter returns 0).
- The briefing example learn({1, 2}, {3, -1}, -1, 1) = {4, 1, 0} is correct. The fire tie rule ("above 0", so exactly 0 gives 0) is stated in the briefing, comments and Watch out. The solution and the variant match the reference. The variant's `private int total` helper is fine.
- AND-gate example traced: 0 AND 0 = 0, 0 AND 1 = 0, 1 AND 0 = 0, 1 AND 1 = 1. Output is exactly right. The class is 20 lines.
- Extra (4), ML facts: correct. The perceptron, step activation, layers and "one neuron splits only with a straight line" are all accurate for HL depth.

## field-scanner — verdict: pass
- Extra (3), guards: `shapeProblem` runs before any cell is read. It tests a null table, then the row count, then each row for null, then each row's length. `want[0]` is always valid because a field is at least as large as its kernel. All paths fail with a plain message or fall through to a cell compare, and every path ends in `pass()` or `fail()`.
- Generator bounds: field 3 to 6 on each side with a kernel of 2 or 3, so the output is at least 1 by 1. Round 3's edge field has cols of at least 4, so the 9/0 split is real. Round 4 is 3 by 6. Pool round 3 forces the last cell of the first block to 9, and the other cells are 0 to 8. The starter's empty table fails `convolve-right` on round 0 with a row-count message.
- The solution, the variant and the reference agree: the same formula, and the output sizes use the kernel's size and `field[0].length`.
- Worked example traced: 0, 3, 0 and "output cells: 3". Output is exactly right. The class is 17 lines. Briefing example {{5}} is right (1 * 1 + 4 * 1).
- [minor] lesson.md Explain: "An activation step keeps the strong signals and drops the weak ones" is loose. The usual one (ReLU) keeps positive values and sets negatives to 0. -> "keeps the positive signals and sets the rest to 0".
- Extra (4), ML facts: otherwise correct (kernel, feature map, stride 1, max pooling, fully connected, loss).

## pick-the-model — verdict: pass
- Pinned pick round 2 is built as the brief says: model 0 off by 3 on every one of 4 plots (36) and model 1 off by 7 on one plot (49). Values 10..90 keep the guesses within 0 to 100, and the checks replace `predictions` with exactly those two models. The answer is 0, while model 1 has the smaller total miss (7 against 12).
- Ties: round 1 has two perfect models and no other perfect one (`imperfect` forces a miss). Random rounds can tie, and the strict `<` in the solution, the variant and the reference agrees. The briefing states "A tie goes to the lowest index".
- The starter returns 0 and fails `error-right` on round 1 (10000), case 2. The long result type is handled by `returnedLong()` and the spec's `"long"`.
- Worked example traced: A misses 10, B misses 7, "model B wins". Squared totals in the walk-through (26 against 37) are right, so squared error flips the winner. Output is exactly right. The class is 24 lines including the blank line.
- Briefing example pick({10, 20}, {{12, 17}, {10, 22}}) = 1 (13 against 4) is right.
- [minor] lesson.md Explain: it covers held-out data, under/overfitting and the choice by problem and data, but never names a validation or test split or a classification measure such as accuracy. For HL depth, add one line, for example "Keep some data back as a test set; for classes, count how many it got right (accuracy)". Optional.
