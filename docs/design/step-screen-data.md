# Lesson steps on the step screen: the data and the step run

For the play lane, which builds the step screen (founder ruling 2026-12-13: Option A, the clipboard under the code). The backend lane owns every file named here; ask it for a change. Authoring rules for the same data: [docs/content/steps.md](../content/steps.md). Run design: [u2-step-runs.md](u2-step-runs.md).

## Where a page reads a step

`lib/content/steps/<island>.generated.json` holds `{ island, steps }`: every written step of the island in walk order. Concepts come in the order `content:gen` loads them (code order on Home Farm: B1.1.1 to B2.3.4), and each concept's steps in its `concept.json` order (watch, predict, tweak, fill, then fix where there is one, then write). `content:gen` writes it from `content/islands/<island>/concepts/`. It is gitignored and byte-identical across runs. `build`, `test`, `lint` and `typecheck` run `content:gen` first; `dev` does not, so run `npm run content:gen` after pulling new steps.

Home Farm has 62 steps: 36 checked in the browser (Watch, Predict, Fill), all with answer keys, and 26 run on the server (Tweak, Fix, Write). They need `m1-foundation` at 765ca95 or later; at ed6c7bf the branch had only the pilot's 11 steps and no keys.

Every step has:

| Field | What it is |
|---|---|
| `id` | `<concept>/<kind>`, for example `B2.3.1/watch` |
| `kind` | `watch`, `predict`, `fill`, `tweak`, `fix` or `write` |
| `concept`, `title` | the IB concept code; the step's title in Title Case |
| `goal` | the instruction, at most 40 words (for a Predict, the goal and the question together) |
| `wrapper` | `strategy-body` (the editor holds the run() body) or `none` (the whole `Strategy.java`, whose methods are called) |
| `files` | `[{name, content}]`: what the editor shows |

## Watch, Predict and Fill: checked in the browser

These never go to the server; everything the page needs is in the step.

- `field` `{width, height, crops, moisture, moistureReadings}`: the plot the program runs on. The replay carries its own start state (`key.run.start`), so `field` is only for drawing the plot before the replay starts.
- `key`: made by `content:verify`, which runs the step's programs in the engine. Every Home Farm browser step has one; `content:lint` fails a missing or stale key.
  - `key.run`: the replay, in the same shape as a run reply's `run` (`start`, `frames`, `ticks`, `stdout`, `ops`, `runtimeError`, `call` and the rest). Play it with the challenge replay player.
  - `key.lines`: one entry per frame, `{file, line}`, the editor line (counted from 1) whose call made that frame; `null` for the end frame.
  - Predict only: `key.choice`, the right choice's index in `question.choices` (counted from 0); for the grid form, `key.tile` `{x, y}` instead (no grid Predict exists on Home Farm yet).

**Watch.** Show `files`, replay `key.run`, and mark line `key.lines[i]` as running while frame `i` plays. Not graded: "Got it" completes it.

**Predict.** `question` is `{text, form: "choices", choices: [{text, slip}]}`. A pick is right when its index equals `key.choice`. A wrong pick shows that choice's `slip`; only the right choice has a `null` slip. Then replay `key.run` to show what really happens. A method Predict (`wrapper: "none"`) also has `key.run.call` = `{method, args, returned, expected: null}`, with the arguments and the returned value written as Java prints them (B1.1.1/predict: `packs` with `"4"` returned `"0"`).

**Fill.** Each blank in `files` is 8 underscores (`________`), in reading order, and `blanks[i]` is `{accepted: [form, ...], wrong: [{form, reason}], otherwise}`.
- A typed form that equals an accepted form exactly is right. Case matters: B2.3.1/fill lists `carrot` as a wrong form of `CARROT`, with its own reason.
- A listed wrong form shows its `reason`; any other text shows `otherwise`.
- Trim spaces at both ends before comparing (recommended).
- When every blank is right, replay `key.run`: the run of the program with each blank's first accepted form.

**Completing.** Call `completeStep(save, {stepId, kind, solvedOnTry, answerShown}, now, offsetMinutes)` from `lib/game/steps.ts`, through the save store. The XP (`content/economy/params.ts`):

| Watch | Predict | Fill | Tweak | Fix | Write | Shown answer |
|---|---|---|---|---|---|---|
| 2 | 5, 2, 1 by try | 8 | 6 | 10 | 12 | 1 |

Finishing a step that is already done again pays 0.

## Tweak, Fix and Write: run on the server (the step run)

The extra fields:

| Field | What it is |
|---|---|
| `region` | What the player may edit. Tweak: `{file, kind: "token", line, column, length}`, one token; `line` is counted from 1 and `column` is the number of characters before the token on that line. Write: `{file, kind: "lines", firstLine, lastLine}`. Fix: `{kind: "all"}`. Lock everything else in the editor: the server refuses an edit outside the region with `gate_error` and a diagnostic |
| `hints` | Tweak 1; Fix and Write up to 3 |
| `symptom` | Fix only: the sentence a failed run shows ("Bossy plants the wrong number of tiles.") |
| `bugLines` | Fix only: the bug's lines, counted from 1 |
| `shown` | The "Show me" answer. Tweak and Write: `{edit}`, the text for the region. Fix: `{files}`, the whole files |

A Write's starting program does not compile, on purpose: the gap is the player's to write. Running it as given answers `compile_error`, and that never counts as a wrong run.

**Running.** Create the session with `createStepSession({controller, saveStore, now, offsetMinutes})` (`lib/client/stepSession.ts`). Then `session.run({id, kind, wrapper}, files)` posts `{v: 2, mode: "drill", objectiveId: <step id>, wrapper, files, save: null}` to `/api/run` through the RunController. It never rejects, and resolves to `{kind: "done", response, passed, wrong, reward, view}`, or `refused` or `aborted`.

- `response.run`: the replay of case 0, played with the same player as challenges. On a crash, `run.runtimeError` is `{type, message, file, line}`, in editor lines.
- `response.verdict`: `{passed, checks, cases: {passed, total}}`, where `checks` holds `completes` and `matches-goal`. When `matches-goal` fails, its message is:
  - for a Tweak or Write, the first difference in words ("Wrong result. For the 6 by 2 field your code left corn at (1, 0); the goal has wheat there.");
  - for a Fix, the step's `symptom`.
- `runNote(response)` (`lib/client/runNote.ts`) gives the line to show for every status.
- `view`:
  - `wrongRuns`;
  - `hintLevel`: show `hints[0]` up to `hints[hintLevel - 1]`;
  - `canShowMe`: open after the 2nd wrong run;
  - `answerShown` and `done`.
- `session.showMe(step)` completes the step with the shown answer (1 XP); then put `shown` in the editor. A passing run completes the step itself and reports what it paid in `reward`.
- A wrong run is one that ran the program and did not pass: a failed verdict, a crash, a time limit or a memory limit. None of these count: a compile error, a refused edit, a busy server, a network failure, or a repeat of the last wrong program. The counts live in memory, so a reload starts the hints again but never loses XP or a done step.

Statuses (contract v2): `ok`, `gate_error`, `compile_error`, `runtime_error`, `time_limit`, `memory_limit`, `objective_locked`, `runner_busy`, `quota_exhausted`, `infra_error`. A gap left: runNote's `locked` line still says "challenge" for a step. The fix is one block in `lib/client/runNote.ts`; send backend the wording you want.
