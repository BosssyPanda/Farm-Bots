# Review: harbor-warehouse, 2026-12-13

Nothing was compiled or run. All Java was desk-checked against `engine/src/farmbots/harness/*`, `AllowList.java` and the briefs. Round-by-round traces done for every checks class, every solution and every variant, including the four multi-file drivers. Given files (Strategy, Node, DNode, TreeNode) are byte-identical in starter, solution and variant folders (checked by eye and `diff` for carousel; by eye for the rest). All spec.json blanks are exactly 8 underscores; hints are 3 each; no exclamation marks or non-ASCII in lessons or specs.

Island-specific points:
1. Feature order is clean. `HashSet` appears only in manifest-match (and in one sentence of the pigeonhole lesson, after its unlock). `HashMap` appears only in pigeonhole-prices. `ArrayList` appears only in the crate-stacker variant, crate-bag and the chain lesson table, all after Market Town.
2. Driver vs checks reference agree step by step in crate-bag, chain-of-crates, crate-carousel and crate-ledger (ops codes, size counting, wrap-around via floorMod, pre-order, successor delete). No driver loop can run forever: chain build is capped at ops.length nodes, carousel walks are capped at size and null-guarded, bag is straight-line. Only crate-ledger's driver recurses (count, fill); a player tree with a cycle gives a StackOverflowError, which the check reports as "stopped with an error" (acceptable, matches the brief).

## crate-stacker — verdict: pass
No findings.

## dock-queue — verdict: pass
No findings.

## manifest-match — verdict: pass
- [minor] lesson.md, Worked example: the example solves `shared` and `covers` with `retainAll` and `containsAll`, which is exactly the `set-operations` variant, so it gives the challenge's answer away (kit: "different task"). The brief asked for shared crops, so this is brief-conformant; if you want a stricter reading, swap `retainAll` for a manual loop or print `either`-style counts only.
- [minor] lesson.md, Explain: "Here it is not. B is then a **superset** of A when A is a subset of B." is hard to parse. -> "Here A is not a subset of B. B is a **superset** of A when A is a subset of B."
- [minor] spec.json hint 3: the three blanks hide `contains`, `add`, `size`, all already named in hints 1 and 2, so with hint 2 the whole `shared` method is given. Hide something the player must think about (for example `both.add(________)` and the loop condition).

## pigeonhole-prices — verdict: pass
- [minor] spec.json hint 3: the blanks hide `put`, `containsKey`, `get`, which hint 2 already names; hints 2 and 3 together are the full `orderTotal`. -> blank an argument or the `total + ...` expression instead.
- [minor] spec.json hint 1 names `label.charAt(i)` although hint 1 is "what to look at, no method yet". -> say "each letter of the label is also a number (its character code)".
- [minor] Concept coverage (first pass, no structure rules): `orderTotal` is also passable with two nested loops over the arrays, so only `bucket` truly needs the lesson. Acceptable for the first pass (R3 is deferred); note for the deeper pass: add `requiresSymbol`-style or `forbids` evidence that a HashMap is used.

## crate-bag — verdict: pass
- [minor] CrateBagChecks.java, `bagRight` fail text: "operation 4, count(3), gave 1; the right answer is 2" has no short reason (kit asks for one). -> append e.g. ": every add puts one crate in, every remove takes one out".
- [minor] CrateBagChecks.java, `describe`: a remove is shown as "remove(3), gave 0; the right answer is 1", but the player's method returns true/false and the driver turns it into 1/0. -> "remove(3) gave 0 (false); the right answer is 1 (true)".

## chain-of-crates — verdict: pass
- [minor] lesson.md, Explain: "A **linked list** is a set of **nodes**." "Set" has a different meaning one objective earlier (manifest-match). -> "A linked list is a row of **nodes** joined by links."
- [minor] ChainOfCratesChecks.java, `chainRight` message gives no hint about where the chain went wrong. Optional: name the first position that differs.

## crate-carousel — verdict: pass
No findings. (Traced pinned rounds 0-7 on checks, solution, swap-order variant and driver; all agree. Starter passes round 0 as the brief expects and fails round 1.)

## crate-ledger — verdict: changes needed
- [major] lesson.md, Worked example: the two code blocks hold 26 lines counting the two blank lines (9 in TreeNode.java, 17 in Example.java), 24 without them. STYLE.md section 3 and the kit say "at most 25 lines over all blocks". If the lint counts blank lines it fails. -> delete the blank line before the `TreeNode` constructor and the blank line between `show` and `main` (24 lines either way).
- [minor] lesson.md, Why here: "A tree lets the clerk skip half of what is left at every step." is only true for a balanced tree, and Explain later says a leaning tree is as slow as a list. -> "A balanced tree lets the clerk skip about half of what is left at every step."
- [minor] lesson.md, briefing: "shape inserts every value, removes the remove values" reads oddly. -> "shape inserts every value in inserts, then removes every value in removes".
- [minor] lesson.md, Worked example: the brief said "insert four or five values and print them in-order"; the example links four nodes by hand instead. Fine for the 25-line limit, but note the departure.
