# Review: windmill-works, hedge-maze, 2026-12-13

Desk-check only. Nothing was compiled or run. Read: every spec.json, lesson.md, starter, solution and variant (blind-solver folders skipped), the eight checks classes under `engine/src/farmbots/islands/{windmillworks,hedgemaze}/`, and the harness API (Call, CaseState, CaseRng, Values).

Extra points, result:
1. mill-governor division: reference `(target - speed) / 2`, solution `correction` returns `(target - speed) / 2`, variant inlines `(target - current) / 2`. Same expression shape, same truncation for negatives. govern reference calls the same rule. OK.
2. spot-the-attack and guard-the-gate: no `toLowerCase`/`toUpperCase` on a String and no `String.format` in the checks, solutions, variants or lessons (checks use only `Character.toUpperCase(char)` and `regionMatches(true, ...)`). Lessons give no recipe beyond `' OR '1'='1` and `<script`. The pinned test strings `x; DROP TABLE crops` and `<script>alert(1)</script>` appear in failure labels, but both are pinned by the brief. OK.
3. millers-cipher: products in `seal` stay below 437 * 437 (modulus at most 23 * 19 = 437, result and message below modulus), so no long overflow; key at most 395 loops. Message `rng.nextInt(2, (int) modulus)` gives 2 to modulus-1 (modulus at least 35). Sealed-number messages (`original^e mod n`) stay in 2 to n-1 because x -> x^e is a bijection when gcd(e, phi) = 1, so only 0 and 1 map to 0 and 1. Keys: public e in {3,5,7,11,13,17} with gcd 1 (7, 13, 17 always qualify; phi at least 24), private d in 1..phi-1, equal chance of either use. lock/unlock keys 1..25, `26 - key` stays 1..25. All generated values are in the stated ranges.

## squeeze-the-sacks — verdict: pass
No findings.

## mill-schedule — verdict: pass
No findings.

## millers-cipher — verdict: pass
- [minor] content/islands/windmill-works/objectives/millers-cipher/lesson.md: the briefing never says how large seal's inputs are (the message is below the modulus; modulus at most 437; key under 400), yet the Watch out line says the long form "overflows for large keys". -> add one sentence to the briefing: "The modulus is at most 437, the message is smaller than the modulus, and the key is under 400."

## mill-governor — verdict: pass
No findings.

## greenhouse-thermostat — verdict: pass
- [minor] spec.json hint 3: the skeleton is the whole `mode` if-chain with three constants blanked (26, 22, 2), all of which the briefing already states. It hides almost nothing. -> blank the conditions instead, e.g. `if (________ < 18)` and `if (lastMode == 1 && ________)`, or drop the `return` values on two branches.

## spot-the-attack — verdict: pass
- [minor] lesson.md briefing: `script: return true when the input has <script, in any mix...` and the Watch out lines write `<script` and `'` raw, outside code spans. If the lesson is rendered as Markdown/HTML, `<script` can be swallowed as a tag. safe-reading uses no code spans either, so this matches the house habit, but here the literal text is the whole task. -> wrap `<script`, `'`, `;` and `--` in backticks in the briefing (or confirm the renderer escapes raw text).

## guard-the-gate — verdict: changes needed
- [major] lesson.md briefing and Watch out: "Replace & with &amp;, < with &lt;, > with &gt;, " with &quot; and ' with &#39;" and "the & in &lt; gets replaced again" are written as plain Markdown. A Markdown/HTML renderer turns `&amp;`, `&lt;`, `&gt;`, `&quot;` and `&#39;` into the characters they stand for, so the player may read "Replace & with &, < with <". The task's key rule becomes unreadable. Same risk in Explain ("< becomes &lt;"). -> put every such token in backticks (code spans show entities literally), e.g. `&` with `&amp;`; or confirm the lesson renderer escapes raw text. The starter and solution comments are Java comments and are fine.
- [minor] spec.json hint 3: the escape skeleton gives the whole if / else-if chain and hides only `&lt;`, the apostrophe test and `&#39;`, all listed in the briefing. -> blank the structure instead: `out.append(________)`, `else if (c == ________)`.

## hedge-cutter — verdict: changes needed
- [major] spec.json structureRules: has `requiresRecursion` for cutCost and layers, which neither the author kit nor the brief lists (kit: one `requiresMethod` per method). The starter (`return 0;`) has no self-call, so the Gate's recursion rule would reject it before any case runs, and `"starter": { "fails": "cost-right" }` could never be reached (the starter would fail with a gate error, not that check). R1 (the starter fails) is then judged on the wrong failure. -> either remove both `requiresRecursion` rules (the checks cannot prove recursion; only the gate can, so this loses R3), or keep them and set `starter.fails` to `gate:requires-recursion` (the id the fake uses), after confirming how `content:verify` reads that value.
- [minor] spec.json `fakes` and folder `fakes/loop-instead/`: the kit said "No fakes/ folder (leave `"fakes": []`)". STYLE.md section 5 allows fakes in the first pass if they fail their named check, and the fake does look right (iterative to-do list, array of 64 is enough for depth about 18, `layers` follows the larger piece, so it passes every check and fails only the gate). -> keep only if the lane lead accepts an extra file; otherwise delete it with the `fakes` entry.
- [minor] spec.json hint 3 gives the full cutCost recursive line with two small blanks (`2`, `length / 2`). -> blank the combining expression instead, e.g. `return ________ + cutCost(length / 2) + cutCost(________);`.
- Note (not a defect): cutCost(100000) makes about 200,000 calls in the reference and in the player's code. Fast on a JVM, but the 250 ms case limit is only desk-checked here; worth watching in `content:verify`.
- Verified correct: the briefing examples (cutCost(5) = 8, layers 5/4/3 = 2/1/1), the right-piece-only variant (layers is monotone because layers(n) = 1 + layers(ceil(n / 2))), and the lesson's ruler example output (`mark 1`, `mark 2`, `mark 1`, `done`).
