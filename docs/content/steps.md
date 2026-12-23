# Authoring lesson steps (Tweak, Fix, Write; Watch, Predict, Fill)

For content authors (backend item U8) and reviewers. Design and reasons: [docs/design/u2-step-runs.md](../design/u2-step-runs.md). Brief rules: universe brief v2 section 3.1. Style rules (IB-style Java 17, reading grade, Bossy's voice): [STYLE.md](STYLE.md).

The engine runs Tweak, Fix and Write steps (U2 stages 1 to 3), and `content:verify` checks them: the reference passes 50 seeds twice, the program the player first sees fails (the visible case too), variants pass, and each fake fails exactly the way its `fails` says. Call a step verified only when `content:verify` passes it.

## What a step is

A concept's lesson is a walk of steps. Three kinds run on the server in the sandbox "drill" mode and are checked by comparing the player's program with your reference program on 3 seeded mini-cases (same end state, same return values, same counted operations):

| Kind | The player edits | Hints |
|---|---|---|
| tweak | one highlighted token (a name, a number or one sign; any one run of sign characters such as `=>` counts as one sign, and `- 1` as one number, so javac answers what is typed) | 1 |
| fix | any part of a program that has one planted bug | 3 |
| write | one line, or a block of at most 3 code lines, where a comment sits | 3 |

Watch, Predict and Fill are checked in the browser: their format is the second half of this page, "Browser-checked steps". They sit in the same concept folder and the same `concept.json` walk.

**Voice and writing rules (founder rulings 2026-12-13).** Every step's text reads like the challenge signs: no "I", numbers as digits, titles in Title Case ("This code plants wheat on 2 tiles. Change 1 word so the second one gets corn."). This overrides the wording of the brief's scripts where they differ. Three teaching rules apply to every step: one small win per step; recall over recognition; answer choices of about equal length, with the right one moved around. Tailored notes for each likely mistake come in the second pass: the first pass has no field for them. Say "returns" for what a method gives back, never "hands back" ("The method works out 6 / 2 and returns 3."), the word the results board and Java use. A flowchart step writes its chart as comment lines above the code in the first pass; a drawn chart comes in a later pass.

## Layout

```
content/islands/<island>/concepts/<code>/
  concept.json
  steps/<kind>/               one folder per server-run step in the walk: tweak, fix, write
    step.json
    scaffold/Strategy.java    the program as the player first sees it, with edit markers
    reference/Strategy.java   your full correct program
    variants/<name>/...       optional: other correct answers (must pass)
    fakes/<name>/...          optional: wrong answers (must fail); list each in step.json
```

`<code>` is the IB code of the concept, such as `B2.3.3`. The concept lives under the island whose gate challenge it is: some objective on that island has `ib.primary` equal to the code, and the first such objective in curriculum order is the gate challenge. The step id is `<code>/<kind>`, such as `B2.3.3/tweak`; it is the key in the save (`steps.records`, `xp.paid` as `step:<id>`).

`concept.json`:

```json
{ "code": "B2.3.3", "steps": ["watch", "predict", "tweak", "fill", "fix", "write"] }
```

`steps` is exactly one of the three walks of the brief: `watch, predict, tweak, fill, write` (5 steps); `watch, predict, tweak, fill, fix, write` (6 steps, Fix before Write); `watch, predict, fill, write` (4 steps, no Tweak). Any of the three walks may also list `watch-2` right before `fill`: the 2nd acted-out example, a Watch (`kind: "watch"`, id `<code>/watch-2`, folder `steps/watch-2/`, written like the first Watch; it pays Watch XP). A concept without it stays valid, so topics get theirs one after the other. A player who finished the lesson before it existed stays finished.
Every Tweak, Fix and Write in the walk needs its folder.

## Edit markers

Markers are Java comments, so you can compile the scaffold as it stands. `content:gen` removes them to make the text the player sees and records where the edit goes.

Tweak, one inline pair on one line, around the token:

```java
drone.plant(Crop./*<edit>*/CORN/*</edit>*/);
```

Write, two marker lines with the placeholder comment lines between them:

```java
drone.plant(Crop.WHEAT);
//<edit>
// Move east and plant wheat once more.
//</edit>
```

Fix has no marker: the whole program is editable.

The reference file carries the same markers around its answer. Outside the marked edit it must equal the scaffold byte for byte (content:gen refuses a reference that drifts); the same holds for every variant and fake of a Tweak or Write. The server enforces the same rule on the player: any change outside the edit is refused with "Only the marked part is yours to change".

## step.json

```json
{
  "id": "B2.3.3/tweak",
  "kind": "tweak",
  "concept": "B2.3.3",
  "title": "Pick the Crop",
  "wrapper": "strategy-body",
  "goal": "Plant wheat on all 3 tiles.",
  "hints": ["Look at the crop on the last plant line."],
  "features": [],
  "compare": { "ops": "equal", "position": false, "ticks": false },
  "cases": {
    "call": { "run": true },
    "plot": { "width": [5, 8], "height": [1, 3] },
    "tickLimit": 600
  }
}
```

| Field | Rule |
|---|---|
| `id`, `kind`, `concept` | must agree with the folders (`B2.3.3/tweak` in `concepts/B2.3.3/steps/tweak/`) |
| `title` | plain words in Title Case, like the challenge titles, at most 30 characters |
| `goal` | one field: the step's instruction, in the challenge signs' voice (no "I", numbers as digits). It must state what success looks like. At most 40 words (the step screen holds at most 40 words of step text) |
| `wrapper` | `strategy-body` (the files hold only `Strategy.java`, the body of `run`) or `none` (whole files, as for method challenges) |
| `hints` | tweak 1, fix 3, write 3; each at most 40 words; each blank is exactly 8 underscores (`________`). Tweak's one hint follows STYLE section 7's hint 1 rule: what to look at, no answer |
| `symptom` | fix only, required: what the player sees going wrong now, in plain words (at most 40 words); never the fix or the faulty line. A Fix's goal states what right looks like; the symptom states what goes wrong |
| `bugLines` | fix only, required: the scaffold's line numbers the reference changes, 1 to 3 of them, equal to the real line diff. Use one file in a fix step |
| `maxLines` | write only, optional: 1 to 3 (default 3). Comment-only and blank lines and a lone `{` or `}` do not count |
| `features` | extra Java feature ids the step may use (such as `java.arraylist`) beyond the default |
| `compare.ops` | `equal` (the default), `atMost` or `ignore`: how counted operations (compares, swaps, probes) are compared |
| `compare.position`, `compare.ticks` | `true` to also require the same final drone position, or the same tick count |
| `fakes` | optional `[{ "name", "why", "fails" }]`, one folder under `fakes/` each. `fails` is required: how the fake is wrong, one of `matches-goal` (a wrong end state or return), `compile` (it does not compile), `too-long` (over `maxLines`) or `gate` (the Gate refuses it). Lint refuses a missing or unknown value. content:verify (stage 3) reads it as `fakes[].fails` of each loaded step and checks the fake fails that way |

Unlocks: a step may use any crop, command or machine it names, unlocked or not (user ruling 2026-12-13). The Java features a step may use are the ones unlocked up to and including its concept's gate challenge, plus `features`, so a step can use the feature its own concept teaches.

## Mini-cases: the `cases` vocabulary

No Java per step. The engine draws the 3 mini-cases from `cases`, seeded: case 0 is fixed (the case the player watches replay, so make it typical) and cases 1 and 2 change every run. Each range is `[min, max]` inclusive, or one number.

| Key | Meaning |
|---|---|
| `call` | `{ "run": true }`, or a method the harness calls: `{ "method": "packs", "params": ["int"], "returns": "int", "args": [ { "kind": "int", "min": 0, "max": 40 } ] }`. A method call needs `wrapper: "none"` |
| `args[].kind` | `int` (`min`, `max`), `boolean`, `String` (`pool`: strings of at most 40 characters), `int[]` (`length`, `min`, `max`), `int[][]` (`rows`, `cols`, `min`, `max`) |
| `returns` | `void`, `int`, `long`, `boolean`, `double`, `String`, `int[]`, `String[]` or `int[][]` |
| `plot.width`, `plot.height` | required; the field, at most 16 x 12. If the goal names the field ("a 5 by 1 strip"), give both as single numbers, so the replay matches the text. Case 0 is never pinned |
| `plot.crops` | `{ "density": 0..1, "kinds": ["WHEAT", ...], "ripe": 0..1 }`: how many tiles start planted, with which crops, and how many of those are ripe |
| `plot.moisture` | per-tile moisture, `[0, 100]` at most |
| `plot.moistureReadings` | `{ "length", "min", "max" }`: the readings array `farm.moisture()` returns |
| `plot.files` | the Archive folder's starting files (Archive Tower, docs/content/files.md): `{ "log.txt": ["Total: 31"], "crates.txt": { "oneOf": [["5", "8"], ["12"]] } }`. Each name is a plain file name; the value is its lines, or `oneOf` lines drawn by the seed (an empty list is an empty file). A step whose cases have files also compares the folder's files at the end. The player's code may use the file types once the island's gate challenge unlocks `java.files` |
| `tickLimit` | ticks per case, 1 to 5000 (default 600) |
| `pinned` | `{ "1": { "plot": {...}, "args": [...] } }`: fix an edge case at index 1 or 2. Index 0, the case the player watches, may be pinned only in a Fix step, so that the bug shows there |

Everything else (prices, crop names, grids, shelves, ledgers, `compare.calls`, `judgesThrows`, other argument kinds) is refused with "not supported yet". The vocabulary grows per island: ask the backend lane when a step needs more.

A step needs one observable answer under its `compare` rules. If "plant at least three tiles" admits several end states, narrow the goal or list the other accepted answers as variants.

## Checks

`npm run content:gen` stops on a schema or marker problem and names the file. `npm run content:lint` adds the content rules: hint counts and blanks (and, for browser steps, that a listed step has its folder: lint refuses a walk that is not whole; `content:gen` still builds a partial one); the goal and symptom word limits; the scaffold at most 25 lines and the step's engine payload at most 16 KB; the title at most 30 characters and each hint at most 40 words; the tweak token and the reference token are each one Java token and differ, and a number token is written plainly (no leading zero, since 010 is octal 8, and no `L` suffix); the write placeholder is comments only and the reference fits `maxLines`; the fix `bugLines` equal the line diff. Output: `content:lint: <step id>: <problem>` and a `N steps, M problems` line.

`npm run content:verify` (U2 stage 3, 2026-12-13) then runs the programs: the reference passes all 3 mini-cases on every seed, twice with byte-identical verdicts and within 1 s; the program as given fails (the token for a Tweak and the placeholder for a Write fail the visible case too; a Fix, whose symptom hides which case failed, is checked to fail on every seed); variants pass; each fake fails exactly as its `fails` says; and verdicts match across 2 JVMs.

# Browser-checked steps (Watch, Predict, Fill)

Backend items U3 and U4: the format, `content:gen` and `content:lint` (authoring half) and the answer keys that `content:verify` makes by running the engine (engine half, 2026-12-13) are built. A body's `key` is `null` until `content:verify` has run on the step's current version; while it is `null` the browser cannot check a Predict or a Fill, so do not call these steps "verified".

These three kinds never go to the server. The browser checks them against an answer key that the real engine makes at build time, so **you never write an answer key**: you write the program, the question and the words Bossy says; the engine works out what is true.

| Kind | The player | Checked by | You write |
|---|---|---|---|
| watch | Watches Bossy act out a program; every line that runs lights up, with a small tag that says what it did ("0 < 3 is true", "count = 2"); taps "Got it" | Nothing: not graded | the program and the field |
| predict | Picks an answer before the run, then presses Run to see the truth | The key: the engine's real result | the program, the field, the question, the 4 choices (or a grid) and a slip line for each wrong answer |
| fill | Types 2 or 3 blanks | The key: whitespace-insensitive match against your accepted forms; each form is run through the engine at build time | the program with blanks, each blank's accepted forms, wrong forms with reasons |

XP, the "Show me" button and the hint timing are not in the step: the game derives them (brief section 3.1). Fill has no hints. The reference card is the concept's lesson, one tap away.

## Layout

```
content/islands/<island>/concepts/<code>/
  concept.json                  the walk, as for the server-run steps
  steps/<watch|predict|fill>/
    step.json
    program/Strategy.java       the program the player sees (the files of the wrapper, as a challenge starter)
content/islands/<island>/step-keys.lock.json     GENERATED answer keys (see below); never edit
```

The step id is `<code>/<kind>`, such as `B2.3.1/predict`. A step folder holds only `step.json` and `program/`. The program has no edit markers (those belong to Tweak and Write). With `wrapper: "strategy-body"` the folder holds only `Strategy.java`, the body of `run`; with `wrapper: "none"` it holds whole files. A concept's walk always lists watch, predict and fill: a listed step with no folder yet counts as "not written yet" and `content:lint` says how many (`content:gen` builds without it, but `content:lint` refuses it: a concept lands only whole).

## step.json: the keys all three share

| Field | Rule |
|---|---|
| `id`, `kind`, `concept` | must agree with the folders (`B2.3.1/watch` in `concepts/B2.3.1/steps/watch/`) |
| `title` | plain words in Title Case, like the challenge titles |
| `goal` | the step's instruction, in the challenge signs' voice (no "I", numbers as digits): at most 40 words. For a Predict the goal and the question text together stay within 40 words, since both show on one screen, and the goal describes the code without giving away what the question asks the player to work out (founder ruling 2026-12-13): "This code moves Bossy, then plants corn.", not "This code moves Bossy 2 times, then plants corn." |
| `wrapper` | `strategy-body` or `none`, as for the server-run steps |
| `field` | the one fixed field the program runs on (below). Required |
| `call` | optional. `{ "run": true }` (the default), or a method the engine calls with literal values: `{ "method": "factorial", "params": ["int"], "returns": "int", "args": [3] }`. A method call needs `wrapper: "none"`. `params` and `returns` use the types of the server steps' `cases.call` |
| `tickLimit` | optional, 1 to 5000 (default 600) |
| `features` | extra Java feature ids the step may use, as for the server steps. The Java a program may use is what is unlocked up to its concept's gate challenge, plus these |

Browser steps have no `hints`, `symptom`, `bugLines`, `maxLines`, `compare`, `cases` or `fakes`; those keys are refused with a message saying so.

### field

One literal field, no ranges, no randomness: the same field every time.

```json
"field": {
  "width": 5, "height": 1,
  "crops": [ { "x": 0, "y": 0, "crop": "WHEAT", "ripe": true } ],
  "moisture": [ { "x": 0, "y": 0, "value": 40 } ],
  "moistureReadings": [ 10, 55, 80 ]
}
```

`files` (Archive Tower) is `{ "harvest.txt": ["12", "7"] }`: file names to their lines, no ranges. `width` (1 to 16) and `height` (1 to 12) are required. `crops` lists tiles that start planted; `ripe` is required: `true` starts the crop ripe, `false` just planted. `moisture` sets tile moisture (0 to 100; other tiles start at 0). `moistureReadings` is the array `farm.moisture()` returns. A tile appears once. Prices, crop-name boards, grids, shelves and ledgers are "not supported yet".

## Watch

Bossy acts out the program; the line behind each move lights up as Bossy acts, and the inspector shows `drone.x()`, `drone.y()` and every `drone.watch(...)` value. Put `drone.watch("x", drone.x());` lines in the program when you want a value on screen. Pick a program that does something visible (at least one action).

`content/islands/home-farm/concepts/B2.3.1/steps/watch/step.json`:

```json
{
  "id": "B2.3.1/watch",
  "kind": "watch",
  "concept": "B2.3.1",
  "title": "Lines Run in Order",
  "wrapper": "strategy-body",
  "goal": "Watch Bossy run each line in order, top to bottom.",
  "field": { "width": 5, "height": 1 }
}
```

`.../watch/program/Strategy.java`:

```java
drone.moveEast();
drone.plant(Crop.WHEAT);
```

One program per Watch. Two programs side by side (the binary-search Watch of Script B) is "not supported yet" (`programs` is refused).

## Predict

The player picks an answer before the run. Two forms:

**choices**: exactly 4 choices. Each has the `text` shown, a machine `value` (the answer that choice claims) and, on the 3 wrong choices, a `slip`: the one line naming the exact mistake ("You counted 1 move."). The right choice has no `slip`. You do not say which choice is right in any other way: the engine reads the finished run and picks the choice whose `value` equals it, and the build stops if none does, or if the choice you left without a slip is not that one. Choices keep the order you write them, so move the right one around yourself: rising order ("1 short, right, 1 over" plus one more) puts it third every time, and lint's 40% rule speaks only from an island's fifth Predict on. A tile choice must be a tile on the field, so make the field wide enough to offer the tile 1 past the answer.

```json
{
  "id": "B2.3.1/predict",
  "kind": "predict",
  "concept": "B2.3.1",
  "title": "Count the Moves",
  "wrapper": "strategy-body",
  "goal": "This code moves Bossy, then plants corn.",
  "field": { "width": 5, "height": 1 },
  "question": {
    "text": "Where does the corn land?",
    "form": "choices",
    "measure": { "kind": "tile-with", "crop": "CORN" },
    "choices": [
      { "text": "(0, 0)", "value": { "x": 0, "y": 0 }, "slip": "plant runs after the moves, not before." },
      { "text": "(1, 0)", "value": { "x": 1, "y": 0 }, "slip": "You counted 1 move. Count both moveEast lines." },
      { "text": "(2, 0)", "value": { "x": 2, "y": 0 } },
      { "text": "(3, 0)", "value": { "x": 3, "y": 0 }, "slip": "That is 1 move too many." }
    ]
  }
}
```

`program/Strategy.java`:

```java
drone.moveEast();
drone.moveEast();
drone.plant(Crop.CORN);
```

**grid**: the player clicks a tile of the field. The measure must be a tile (`tile-with` or `position`). List the tiles you have a specific slip for, and an `otherSlip` for every other wrong tile:

```json
"question": {
  "text": "Where does the corn land?",
  "form": "grid",
  "measure": { "kind": "tile-with", "crop": "CORN" },
  "slips": [ { "x": 1, "y": 0, "slip": "You counted one move. Count both moveEast lines." } ],
  "otherSlip": "Count the moveEast lines again."
}
```

### measure: what the engine reads from the finished run

| `measure` | The answer is | A choice's `value` is |
|---|---|---|
| `{ "kind": "tile-with", "crop": "CORN" }` | the one tile that holds that crop at the end | a tile `{ "x": 2, "y": 0 }` on the field |
| `{ "kind": "position" }` | the drone's final tile | a tile |
| `{ "kind": "crop-at", "x": 2, "y": 0 }` | the crop on that tile at the end | a crop name, or `"NONE"` for an empty tile |
| `{ "kind": "planted-count" }` | how many tiles hold a crop at the end | a whole number, 0 to the field's tile count |
| `{ "kind": "ticks" }` | the world tick at the end | a whole number |
| `{ "kind": "watch", "name": "total" }` | the last value the program gave `drone.watch("total", ...)` | a whole number, `true` or `false`, or text; all choices the same type |
| `{ "kind": "file-lines", "name": "log.txt" }` | how many lines the named file holds at the end (the file must be in `field.files`) | a whole number, 0 to 64 |
| `{ "kind": "returns" }` | the value the called method returns (needs `call.method`; `int`, `boolean` or `String`) | a value of that type |

Not supported yet (refused): how many times a method was called (`calls`), counted operations such as probes (`ops`), and any statement-by-statement trace (`trace`). Script C's "how many times is factorial called" and Script B's "which indexes are still in play" need them: ask the backend lane before writing such a Predict.

## Fill

2 or 3 blanks, each exactly 8 underscores (`________`), standing alone (not touching a letter or digit). `blanks` has one entry per blank, in program order. The browser matches what the player typed against `accepted`, ignoring all spaces (`mid+1` equals `mid + 1`) but not case (Java is case-sensitive: `carrot` is not `CARROT`), so list real alternatives (`1 + mid`), not spacing variants. Each blank is judged on its own, with the other blanks at their first accepted form, so pick blanks whose answers stand alone: two answers that only work as a pair (start at 1 and stop at 5) cannot both be accepted.

```json
{
  "id": "B2.3.1/fill",
  "kind": "fill",
  "concept": "B2.3.1",
  "title": "Plant Carrot",
  "wrapper": "strategy-body",
  "goal": "Plant carrot on (2, 0). Fill the blanks.",
  "field": { "width": 5, "height": 1 },
  "blanks": [
    {
      "accepted": ["moveEast"],
      "wrong": [ { "form": "moveSouth", "reason": "South goes down a row. Stay in row 0." } ],
      "otherwise": "Bossy needs a move here. Which way is (2, 0)?"
    },
    {
      "accepted": ["CARROT"],
      "wrong": [ { "form": "WHEAT", "reason": "Wheat is planted already. The goal asks for carrot." } ],
      "otherwise": "Name the crop the goal asks for."
    }
  ]
}
```

`program/Strategy.java`:

```java
drone.moveEast();
drone.plant(Crop.WHEAT);
drone.________();
drone.plant(Crop.________);
```

| Field | Rule |
|---|---|
| `accepted` | 1 to 6 forms. The first is the canonical one: it makes the program the player sees when "Show me" is used and the run that plays on success |
| `wrong` | optional, at most 4 `{ form, reason }`: mistakes you expect, each with a one-line reason shown on the amber blank |
| `otherwise` | required: the one line for any wrong text you did not list |
| every form | at most 40 characters, one expression or name: no line break, `;`, `{` or `}`, no blank inside; no two forms equal once spaces are removed |

At build time the engine half runs the program with every accepted form in each blank (the others at their first form) and requires the same end state as the canonical program, and runs every wrong form and requires a different one (a form that does not compile, stops with a runtime error or runs out of ticks counts as different). So an accepted form that is really wrong, or a "wrong" form that works, stops the build.

## Answer keys (generated, never authored)

`content/islands/<island>/step-keys.lock.json` is written by the engine half of U3 and U4 (`content:verify`), committed like `verify.lock.json`, and never edited by hand:

```json
{ "keysVersion": 1, "steps": { "B2.3.1/predict": { "contentHash": "<the step's hash>", "key": { } } } }
```

`content:verify` runs each selected browser step's programs once in the engine on the step's field (the content tool's keys mode, `scripts/content/keys.mjs`, built 2026-12-13) and writes one line per step. Every `key` holds `run`, the run to replay in the same shape as a run reply's `run` (`start`, `frames` with each frame's `w` watch values, the end frame last, ticks, output), and `lines`, one entry per frame of `run.frames`: `{ "file": "Strategy.java", "line": 3 }`, the editor line of the player code behind that action (the innermost line of the player's own code when a helper method acts), and `null` for the end frame. A Watch adds `path` (`scripts/content/path.mjs`, 2026-12-24): the lines the program runs between 2 actions, each as `[after, line, tag, file]`. `after` is the index of the frame the line follows (-1 before the first), `tag` says what the line did (a test with its numbers such as `0 < 3 is true`, a new value such as `count = 2`, or `gives back 3`; left out for nothing to say), and `file` is named only in a program of several files. The engine makes it in a second run with the step debugger's probes. A Predict adds `choice`, the 0-based index of the choice that claims the engine's answer, or, for a grid, `tile`, `{ "x", "y" }`. A Fill's key is the run of its canonical program (each blank at its first accepted form). The engine never makes a key for a program that does not run to its end, a Watch with no action, a Predict whose answer no choice claims (or whose right choice or tile carries a slip), or a Fill whose accepted forms end differently from the canonical program, or whose wrong forms end the same way; `content:verify` names each of these as a problem. `content:gen` copies a step's `key` into its body in `lib/content/steps/<island>.generated.json` when the entry's `contentHash` equals the step's current hash, and writes `"key": null` otherwise. Editing a browser step changes its hash, so its key goes stale until `content:verify` is re-run; `content:lint` reports a stale key, a key for a step that is gone, and a step with no key (`BROWSER_KEYS_REQUIRED`, on since 2026-12-14).

## Generated output

`content:gen` writes every written step of an island, server-run and browser-checked, into `lib/content/steps/<island>.generated.json`, each concept's steps in walk order. A browser step's body holds: id, kind, concept, title, goal, wrapper, `files` (the program), `field`, `key`, and by kind `question` (the text, the form and, for choices, each choice's text and slip; never a choice's machine value) or `blanks` (accepted, wrong, otherwise). It never holds `call`, `tickLimit` or `features`. Browser steps are not in `StepIndex.java`, the catalog or the engine hash: the engine never runs them at play time, and a lesson edit must not change the engine.

## Checks

`content:gen` stops on a schema problem and names the file: unknown keys, a missing field, a bad `value` for the `measure`, a grid with a non-tile measure, a program folder with the wrong files. `content:lint` adds the content rules, as `content:lint: <step id>: <problem>`:

| Rule | Limit |
|---|---|
| Title | at most 30 characters |
| Goal | at most 40 words (Predict: goal plus question text) |
| Program | at most 25 lines; no `var`, lambdas, method references, streams, records, text blocks, `instanceof` patterns or sealed types (the engine's Gate settles the rest: unlocked Java only) |
| Watch, Predict programs | no blanks |
| Predict choices | exactly 4, texts distinct, values distinct, each text at most 60 characters; exactly 3 carry a slip |
| Predict across an island | once it has 5 choices-form Predicts, the right answer sits in one position at most 40 percent of the time (the right answer is the choice without a slip) |
| Feedback lines | each slip, reason and otherwise line at most 25 words |
| Fill blanks | 2 to 3, each exactly 8 underscores standing alone, as many entries as blanks |
| Fill forms | the counts and shapes in the table above |

`content:verify` adds the engine's checks (the keys run): each program compiles under the Gate with the step's features and runs to its end; a Watch has at least one action; a Predict's answer is claimed by exactly the choice without a slip (or, for a grid, a tile with no slip); every accepted Fill form ends exactly as the canonical program does (end state, output and counted operations), and every wrong form does not (a form that does not compile, stops with a runtime error or runs out of ticks counts as different).
