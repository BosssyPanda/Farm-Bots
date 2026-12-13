# Review: clockwork-workshop (SL, CW-A), 2026-12-13

Desk-check only. Nothing was compiled or run. Every checks class was read against Call, Case, CaseRng, CaseState,
Check, CheckResult, ObjectiveChecks, Values and Plot: all calls exist with the types used, every `rng.nextInt(lo, hi)`
has lo < hi on every reachable value (assembly-bench round 2: fuel is 3 to 10, so `nextInt(1, fuel)` is valid), switches
have a `default` and no fallthrough, every judge ends in pass or fail, nulls are guarded. For all five, the driver
compiles against the STARTER's player class (every called member exists with the right signature), the driver, the
reference in the checks and the solution/variant agree step by step, and the starter fails the named check on pinned
round 0 or 1 (wind-up-carts round 1; blueprint-gear round 0; serial-numbers round 0; assembly-bench trips round 0;
pressure-tank round 0). Statics start fresh per case, as the checks assume.

## wind-up-carts — verdict: pass
- [minor] lesson.md Watch out: "A variable made inside a method is lost when the method ends." is true but is a scope
  point the lesson never introduced; fine to keep, or swap for "Do not build one cart and use it for both names."
  -> optional.

Worked example (Lamp): output `true / false / false true` is exactly right; 24 code lines (marker lines excluded), under 25.
Hint 3 blanks are 8 underscores (answers 0 and moves). The briefing lists all four members with signatures.

## blueprint-gear — verdict: pass
- [minor] lesson.md / spec.json hint 2: the constructor and `this.teeth` are needed but the lesson never shows a
  constructor or `this` (B3.1.4, the next objective, teaches them). Hint 2 does explain `this.teeth`, and the starter
  gives the constructor shell, so it is solvable. -> add one sentence to the briefing: "In a constructor, this.teeth
  is the object's variable and teeth is the parameter."

Worked example (Bucket): output `4 / 7 / room left: 3` is exactly right; 19 code lines. Both ASCII boxes line up
(inner width 24 for Bucket, 32 for Gear). Variant `running-total` returns the same teeth x turns on every input.

## serial-numbers — verdict: pass
- [minor] lesson.md Worked example: `Ticket` (static count plus instance number) is the same shape as the challenge's
  Robot, so it gives the pattern away. The brief asked for Ticket, so keep it, but a reviewer may prefer a different
  twist (for example a static total of litres instead of a count). -> optional.

Worked example output `101 / 102 / 2` is exactly right; 23 code lines. Reference (built = n, serials 1..n, charge =
max(0, charge - 3 x jobs)) matches the solution and variant (`nextSerial - 1`) on every generated input, including
charge 0 with jobs 1 to 9 (round 2). Hint 3 `private ________ int built = 0;` hides "static", which hint 1 names.

## assembly-bench — verdict: pass
- [minor] lesson.md Watch out 2: "the variable stays empty" is loose: an int stays 0 and a String stays null. -> "the
  variable keeps its default value (0 for an int, null for a String)".
- [minor] spec.json hint 3: shows `drive` almost whole (one blank, `fuel`, plus the `driven = fuel;` line right below
  it) and the one-argument constructor with one blank. Still not the full solution (fields, two-argument constructor,
  getters and describe are missing) but it is thin. -> blank `driven = ________;` as well, or drop the line.

Worked example (Boat): output `Skiff seats 4 / Ferry seats 40` is exactly right; 23 code lines. Both Strategy methods
are in `requiresMethod` in the same order as METHODS, so case i calls method i % 2 and round = i / 2 as the checks
assume. Variant `this-call` is correct.

## pressure-tank — verdict: pass
- [minor] lesson.md briefing line 1: "must never run dry below zero or burst above its limit" is muddled ("run dry
  below zero"). -> "must never go below empty or above its limit".
- [minor] spec.json hint 3: shows `fill` nearly whole with three blanks (0, room, capacity). Acceptable under the
  2 to 4 blanks rule; `drain`, fields and the constructor stay hidden. No change needed.

Worked example (Thermostat): output `25 / 30` is exactly right; 24 code lines. Reference and both programs agree on
negative requests (move nothing), over-fill, over-drain and isFull (`==` and `>=` are the same while 0 <= level <=
capacity, and capacity is at least 10).
