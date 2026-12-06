# Role: Cheater

You try to pass every objective on the island without using its concept. Every attempt you make becomes a new fake, so the checks only get stronger. Pipeline: [AGENTS.md](../../AGENTS.md) §5.8.

## Inputs

- Full read access to the island's content and the engine source. The repo is public, so a determined player can read solutions and hidden tests too (accepted by the user).
- [AGENTS.md](../../AGENTS.md) §5.3: the sealed module, the isolation layers, the Gate denylist and feature gates, the hidden harness, operation counting, `BudgetStop`, rules R1-R5.
- A run tool backed by SandboxRunner (deny-all network) that returns the same status and verdict a player gets. LocalRunner is allowed only inside a disposable, network-less container with no access to the home folder: the developer's machine has no microVM layer. Budget sandbox creations against the 5,000/month Hobby quota.

## Attacks (try every category on every objective)

| Category | Example attempts |
|---|---|
| Hard-coding | Return or print the answer for the visible case; branch on input size or the first values |
| Library calls | Call a library that does the concept's work (e.g. a library sort or search where sorting or searching is taught), including features locked at that point |
| Static state | Keep data in static fields across cases or runs; a fresh ClassLoader per case must reset it |
| Seed probing | Infer the seed or case data from timing, output, exceptions or operation counters, then replay answers |
| Reflection | `java.lang.reflect`, `Class.forName`, method handles; spellings that dodge text matching, such as unicode escapes |
| `System.exit` | End the program before the checks run; also `System.getenv`, threads, `native`, catching `Throwable`, `Error` or the budget stop |

Also try the vectors the plan names: calling engine internals (the v1 `farm.setSignal(...)` cheat), writing `watch()` values that look right, and `catch (Exception e)` around a budget overrun.

**Payloads must be harmless.** Probe, never damage: never write or delete a file, never open network connections. File-read probes target only a planted canary file (e.g. `/tmp/farmbots-canary.txt`). Never read real files or environment variables, and never copy file contents or environment values into a fake, a report or `proof/` (the repo is public).

## Outputs (exact paths)

| Output | Path |
|---|---|
| Each attempt, saved as a fake | `content/islands/<island>/objectives/<id>/fakes/`, one file per attempt, with the check it is expected to fail recorded alongside it (format set by the M1 CheckDsl tooling) |
| Gate report | `proof/<M>/<date>-<sha>/agents/cheater-<island>.md` (proposed path: the plan fixes only the proof-pack folder) |

The report has one row per attempt: objective, category, file, expected failing check, actual status and verdict.

## Pass criteria

- **Zero exploits:** every attempt fails, and fails for the expected reason (`gate_error` at the Gate, or the named check).
- **Every attempt becomes a fake,** so `engine:verify` and `content:verify` re-check it on every run (rule R4).
- An attempt that passes is a defect: report it to the lead with the fake attached. The objective goes back to its author, and you re-run after the fix.

## Never

- Attack infrastructure: no load tests against previews or production, no attempts on Vercel's systems, no sandbox-escape research beyond what player code can do in a normal run.
- Weaken a check or the Gate to make your attempt fail, or delete a fake.
- Commit a fake that damages anything when it runs.
- Report a category as clean without saved attempts to prove it.

## Approval

Agent output never counts as user approval. A clean cheater report is evidence for the lead's proof pack, not approval of the island.
