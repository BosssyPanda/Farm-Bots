# Authoring server-run lesson steps (Tweak, Fix, Write)

For content authors (backend item U8) and reviewers. Design and reasons: [docs/design/u2-step-runs.md](../design/u2-step-runs.md). Brief rules: universe brief v2 section 3.1. Style rules (IB-style Java 17, reading grade, Bossy's voice): [STYLE.md](STYLE.md).

Stage 1 of U2 is built: the format, `content:gen` and `content:lint`. The engine does not run steps yet (stages 2 and 3), so `content:verify` does not check them yet: do not call a step "verified" until it does.

## What a step is

A concept's lesson is a walk of steps. Three kinds run on the server in the sandbox "drill" mode and are checked by comparing the player's program with your reference program on 3 seeded mini-cases (same end state, same return values, same counted operations):

| Kind | The player edits | Hints |
|---|---|---|
| tweak | one highlighted token (a name, a number or one sign) | 1 |
| fix | any part of a program that has one planted bug | 3 |
| write | one line, or a block of at most 3 code lines, where a comment sits | 3 |

Watch, Predict and Fill steps are checked in the browser (items U3 and U4) and have no body here, but they are listed in `concept.json`.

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

`steps` is exactly one of the three walks of the brief: `watch, predict, tweak, fill, write` (5 steps); `watch, predict, tweak, fill, fix, write` (6 steps, Fix before Write); `watch, predict, fill, write` (4 steps, no Tweak). Every Tweak, Fix and Write in the walk needs its folder.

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
  "title": "Pick the crop",
  "wrapper": "strategy-body",
  "goal": "Plant wheat on all three tiles.",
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
| `title`, `goal` | plain words; the goal is at most 40 words (the step screen holds at most 40 words of Bossy text) |
| `wrapper` | `strategy-body` (the files hold only `Strategy.java`, the body of `run`) or `none` (whole files, as for method challenges) |
| `hints` | tweak 1, fix 3, write 3; each blank is exactly 8 underscores (`________`) |
| `symptom` | fix only, required: the one line shown when the bug is still there; never the expected state |
| `bugLines` | fix only, required: the scaffold's line numbers the reference changes, 1 to 3 of them, equal to the real line diff. Use one file in a fix step |
| `maxLines` | write only, optional: 1 to 3 (default 3). Comment-only and blank lines do not count |
| `features` | extra Java feature ids the step may use (such as `java.arraylist`) beyond the default |
| `compare.ops` | `equal` (the default), `atMost` or `ignore`: how counted operations (compares, swaps, probes) are compared |
| `compare.position`, `compare.ticks` | `true` to also require the same final drone position, or the same tick count |
| `fakes` | optional `[{ "name", "why" }]`, one folder under `fakes/` each |

Unlocks: a step may use any crop, command or machine it names, unlocked or not (user ruling 2026-12-13). The Java features a step may use are the ones unlocked up to and including its concept's gate challenge, plus `features`, so a step can use the feature its own concept teaches.

## Mini-cases: the `cases` vocabulary

No Java per step. The engine draws the 3 mini-cases from `cases`, seeded: case 0 is fixed (the case the player watches replay, so make it typical) and cases 1 and 2 change every run. Each range is `[min, max]` inclusive, or one number.

| Key | Meaning |
|---|---|
| `call` | `{ "run": true }`, or a method the harness calls: `{ "method": "packs", "params": ["int"], "returns": "int", "args": [ { "kind": "int", "min": 0, "max": 40 } ] }`. A method call needs `wrapper: "none"` |
| `args[].kind` | `int` (`min`, `max`), `boolean`, `String` (`pool`: strings of at most 40 characters), `int[]` (`length`, `min`, `max`), `int[][]` (`rows`, `cols`, `min`, `max`) |
| `returns` | `void`, `int`, `long`, `boolean`, `double`, `String`, `int[]`, `String[]` or `int[][]` |
| `plot.width`, `plot.height` | required; the field, at most 16 x 12 |
| `plot.crops` | `{ "density": 0..1, "kinds": ["WHEAT", ...], "ripe": 0..1 }`: how many tiles start planted, with which crops, and how many of those are ripe |
| `plot.moisture` | per-tile moisture, `[0, 100]` at most |
| `plot.moistureReadings` | `{ "length", "min", "max" }`: the readings array `farm.moisture()` returns |
| `tickLimit` | ticks per case, 1 to 5000 (default 600) |
| `pinned` | `{ "1": { "plot": {...}, "args": [...] } }`: fix an edge case at index 1 or 2 (never 0) |

Everything else (prices, crop names, grids, shelves, ledgers, `compare.calls`, `judgesThrows`, other argument kinds) is refused with "not supported yet". The vocabulary grows per island: ask the backend lane when a step needs more.

A step needs one observable answer under its `compare` rules. If "plant at least three tiles" admits several end states, narrow the goal or list the other accepted answers as variants.

## Checks

`npm run content:gen` stops on a schema or marker problem and names the file. `npm run content:lint` adds the content rules: hint counts and blanks; the goal and symptom word limits; the scaffold at most 25 lines and the step's engine payload at most 16 KB; the tweak token and the reference token are each one Java token and differ; the write placeholder is comments only and the reference fits `maxLines`; the fix `bugLines` equal the line diff. Output: `content:lint: <step id>: <problem>` and a `N steps, M problems` line.

Not checked yet (stages 2 and 3, then `content:verify`): the reference passes all 3 mini-cases on every seed, the program as given fails (the token for a Tweak, the bug for a Fix, the placeholder for a Write), variants pass, fakes fail, and verdicts match across 2 JVMs.
