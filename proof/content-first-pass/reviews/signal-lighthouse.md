# Review: signal-lighthouse, 2026-12-13

Desk-check only. Nothing was compiled or run. Every checks class was read against `Call`, `Case`, `CaseRng`, `CaseState`, `Check`, `CheckResult`, `ObjectiveChecks`, `Values` and `Plot.of(int, int)`: all calls exist with the types used, every `rng.nextInt(lo, hi)` has lo < hi on every reachable value, no division by zero, no unguarded index, every judge ends in `pass()` or `fail()`, switches have `default` and no fallthrough, no `toLowerCase`/`toUpperCase`/`String.format`/HashMap. The `blind-solver` variant folder of wire-it-up was skipped.

Extra point 1 (hand conversions): grep over all five objectives (starters, solutions, variants, lessons, hints) finds no `toBinaryString`, `toHexString`, `Integer.toString(n, radix)`, `parseInt`, `valueOf` or `String.format`. Pass.

Extra point 2 (wire-it-up), simulated by hand on A, B = 00, 01, 10, 11 (wire 0 = A, wire 1 = B, row i makes wire 2 + i, last row is the output). Every row's wires also satisfy "< 2 + i":

| Target | Program | Wires | Outputs 00 / 01 / 10 / 11 | Wanted |
|---|---|---|---|---|
| 0 NAND | solution | w2 = A&B, w3 = !w2 | 1 1 1 0 | 1 1 1 0 |
| 0 NAND | variant | w2 = !A, w3 = !B, w4 = w2\|w3 | 1 1 1 0 | 1 1 1 0 |
| 1 NOR | solution | w2 = A\|B, w3 = !w2 | 1 0 0 0 | 1 0 0 0 |
| 1 NOR | variant | w2 = !A, w3 = !B, w4 = w2&w3 | 1 0 0 0 | 1 0 0 0 |
| 2 XOR | solution | w2 = A\|B, w3 = A&B, w4 = !w3, w5 = w2&w4 | 0 1 1 0 | 0 1 1 0 |
| 2 XOR | variant | w2 = !A, w3 = !B, w4 = A&w3, w5 = w2&B, w6 = w4\|w5 | 0 1 1 0 | 0 1 1 0 |
| 3 XNOR | solution | XOR rows plus w6 = !w5 | 1 0 0 1 | 1 0 0 1 |
| 3 XNOR | variant | w2 = A&B, w3 = !A, w4 = !B, w5 = w3&w4, w6 = w2\|w5 | 1 0 0 1 | 1 0 0 1 |
| 4 A and not B | both | w2 = !B, w3 = A&w2 | 0 0 1 0 | 0 0 1 0 |
| 5 not A, or B | both | w2 = !A, w3 = w2\|B | 1 1 0 1 | 1 1 0 1 |

All row counts are 2 to 5 (limit 6). The checks' simulator (`run`) reads a row as {code, in1, in2}, writes wire 2 + i, NOT uses only in1, output is the last wire, A is `row / 2` and B is `row % 2` (so 00, 01, 10, 11): this is exactly the briefing's definition. `wiring-valid` also requires a NOT row's in2 to be an existing wire; the briefing says "in1 and in2 are wires that already exist" and "write 0", and 0 always exists, so this is consistent.

Extra point 3 (truth-board row order): briefing, starter comment, hint 1, solution (nested loops a, b, c, row counter), variant (`row / 4`, `row / 2 % 2`, `row % 2`) and checks (`column`, `inputs`) all use A as the left-most bit, rows 000 to 111. Pinned cases traced: table(0, 0) = {0,0,0,0,0,0,0,1}; table(1, 1) = {0,1,1,1,1,1,1,1}; table(4, 4) = {0,1,1,0,1,0,0,1}; same pinned pairs (0,1) v (1,0) false, (4,5) v (5,4) true, (4,4) v (5,5) true: all agree with the reference. Pass.

## ones-and-zeros — verdict: pass
- [minor] lesson.md, Output block: "8 has 1 ones" is correct output but ungrammatical in a lesson. -> print `numbers[i] + " -> " + countOnes(numbers[i])` and change the Output block to "5 -> 2", "6 -> 2", "7 -> 3", "8 -> 1".
- [minor] spec.json hint 3: the blanks hide only 0, 2 and 2 of toBinary; the skeleton is otherwise the whole method. -> blank the `bits = (rest % 2) + bits;` placement as well, or hide the `if (number == 0)` guard.

Checks, solution and variant traced on 0, 255, powers of two 2..128, 129..255 odd, 16/256/4096, 171 ("AB"), 65535 ("FFFF"), "0A", "00010000", "FFFF": all agree. Starter fails `to-binary-right` at round 0 on every seed. Worked example Output traced line by line: correct (5, 6, 7, 8 have 2, 2, 3, 1 ones).

## signal-codes — verdict: pass
No findings.

Traced encode/decode on "A", "", "7", 6-letter mixed words (codes 48 to 122, so the top bit is always 0 and 8 digits are enough); imageBytes on 1x1x2 (1), 8x8x2 (8), 3x3x2 (2), 256 colours (8 bits), 3 colours (2 bits), 16 colours (4 bits): checks, solution and variant agree. Starter fails `encode-right` at round 0. Worked example Output ("D has code 68", "o has code 111", "g has code 103", "3 bytes") is exactly right.

## signal-lamp — verdict: pass
- [minor] lesson.md line 13 says "Build each one from Java's AND (&&), OR (||) and NOT (!)", but the approved variant writes xor as `a != b` and xnor as `a == b`, and nothing in the checks forbids it. -> add "You may also compare two booleans with == and !=" to the briefing, or leave as is if the instruction is meant as advice only.

All 8 rows of lampOn and all 4 rows of each gate are judged on every seed (rounds 0 to 7 and 0 to 3 are in counting order). Solution, variant and reference agree on every row. Truth table in Explain checked cell by cell: correct. Worked example Output (true, false, false, true) is correct. Starter fails `nand-right` at round 0 (nand(false, false) should be true).

## truth-board — verdict: pass
No findings.

Solution and variant traced on all six codes (variant's XOR `either && !both` and XNOR `!either || both` match the reference). Worked example Output ("0 0 -> false", "0 1 -> false", "1 0 -> true", "1 1 -> false") is correct. Starter fails `table-right` at round 0 (last row should be 1).

## wire-it-up — verdict: changes needed
- [major] lesson.md line 9, starter/Strategy.java line 5 (and the solution and variant comments): "Targets: ... 4 A and not B, 5 not A or B." Without the brief's comma, "not A or B" can be read as NOT (A OR B), which is NOR (target 1) and fails the check. The checks use (NOT A) OR B. -> write "4 A and (not B), 5 (not A) or B" in the briefing and every program comment, matching the failure message's "not A, or B".
- [minor] lesson.md worked example: the wiring {{2, 1, 0}, {1, 0, 2}} for "A or not B" is the mirror image of the answer for target 5 ({{2, 0, 0}, {1, 2, 1}}), so it nearly gives that answer away. The brief asked for this example, so this is only a warning. -> if the brief may change, pick a function that is not an A/B mirror of a target, for example "(A and B) or (not A)" written as {{0, 0, 1}, {2, 0, 0}, {1, 2, 3}} (re-trace the Output block if so).
- [minor] Checks `problem`: a negative wire number is reported as "does not exist yet". -> say "is not a wire" when the number is below 0.

Worked example (25 lines, the limit) traced: Output "0 0 -> true", "0 1 -> false", "1 0 -> true", "1 1 -> true" is correct, and the Walk through table matches. Starter fails `wiring-valid` on every case (empty list).
