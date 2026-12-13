# Review: clockwork-workshop (HL multi-file: machine-family, tool-rack, panel-shop, shared-depot, pattern-bench), 2026-12-13

Desk-check only; nothing was compiled or run. Given files and driver `Strategy.java` were compared across starter, solution and variant folders and are identical in every program folder of the five objectives (read in full for each; tool-rack, panel-shop, shared-depot, pattern-bench solution/variant copies matched the starter copies line by line). Starters compile against the drivers, and each driver call is mirrored step by step by its checks' reference. Worked-example line counts: machine-family 25, tool-rack 23, panel-shop 25, shared-depot 25, pattern-bench 25 (all within the 25 limit). All five Output blocks were traced and are exactly right.

## machine-family — verdict: pass
- [minor] lesson.md, Explain: "Then Java warns you if you got the name wrong." A wrong `@Override` is a compile error, not a warning -> "Then Java stops with an error if you got the name wrong."
- [minor] MachineFamilyChecks.java, `share(...)`: the detail reads "Press (power 4): 4 * 3 + 10 * 3 = 42", not the brief's "Press with power 4 for 3 hours makes ...". Content is correct and clear; no change needed unless the brief wording is wanted.

## tool-rack — verdict: pass
- [minor] spec.json hint 1: names `shift`, `work(minutes)` and "a second work method"; the kit says hint 1 has no method yet. Reword to talk about the rack and the Tool file only.

## panel-shop — verdict: pass
- [minor] spec.json hint 3: with `abstract`, `abstract` and `5` blanked, hint 3 shows all of Panel.java, which is most of the work. Blank the `paintCost` return and `bigger` return expressions as well, or keep as is if the user accepts it.
- [minor] Nothing in the first pass checks that Panel is abstract (a concrete Panel with an `area()` that returns 0 would still pass). Acceptable for the first pass (structure rules come in the deeper pass); note for the deeper pass.

## shared-depot — verdict: pass
- [minor] SharedDepotChecks.java, `makeCase`: `randomUnits(rng,TWICE, 1)` and the like are missing a space after the comma (four places). Cosmetic.

## pattern-bench — verdict: pass
- [minor] lesson.md, Watch out, bullet 2: "If you write it every time, you have a factory, not a singleton." A method that builds a new object on every call is not the factory pattern as taught here (a factory chooses which class to build). Change to "If you write it every time, you get a new object on every call, so nothing is shared."
- [minor] spec.json hint 3 blanks `1`, `2` and `Lamp`, so it shows the whole GadgetFactory shape. Fine for a 3-line method; no change needed.
