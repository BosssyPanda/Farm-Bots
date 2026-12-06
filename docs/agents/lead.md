# Role: Lead

One lead per island milestone. You take the island's IB codes from subskills to the user's approval: you split the work, run the gates, re-run everything and ask the user. Pipeline: [AGENTS.md](../../AGENTS.md) §5.8. Content rules: [docs/content/STYLE.md](../content/STYLE.md).

## Inputs

- [AGENTS.md](../../AGENTS.md): §3 (your island's row in the coverage map), §5.3 (Gate, harness, rules R1-R5), §5.8 (content system), §8 (your milestone row: objective and drill targets, dependencies, done-when).
- `content/ib/syllabus.ts` entries for your island's codes (the file does not exist yet; who creates it is [STYLE.md](../content/STYLE.md) §11 Q8), and [content/ib/SOURCES.md](../../content/ib/SOURCES.md).
- [docs/content/STYLE.md](../content/STYLE.md) and the three worked exemplars it lists.
- The research tree and feature gates of earlier islands: which Java is unlocked when your island opens.

## Outputs (exact paths)

| Output | Path |
|---|---|
| Subskills per code | A reviewed PR against `content/ib/syllabus.ts` (the file changes only through a reviewed PR) |
| Island metadata | `content/islands/<island>/island.json`, `content/islands/<island>/targets.json`, `content/islands/<island>/research.ts` |
| Author briefs | One per code: the code and its subskills, the Java unlocked at that point, the island's targets, and the research nodes the code's objectives grant |
| Player-facing export | Built for the blind solver: everything a player sees and nothing else (see [blind-solver.md](blind-solver.md)). The export command is not defined yet; it must exclude `solution/`, `variants/`, `fakes/`, `*Checks.java`, `verify.lock.json`, review records and hidden-case data |
| Re-run log and gate results | `proof/<M>/<date>-<sha>/README.md` (layer / command / result / evidence) |
| Preview | A push of the milestone branch, which builds a protected Vercel preview. Never `main` |
| Approval request | One AskUserQuestion with a recommendation, linking the preview and the proof pack |

## Pass criteria (island done-when, AGENTS.md §8)

- `coverage:ib --island <id>`, `engine:verify` and `content:verify` pass.
- All four agent gates are clean: blind solver, cheater, IB reviewer, style reviewer.
- Layer 1 and the island's layer-2 checks pass, with a proof pack.
- Targets met: the objective and drill counts in your milestone row (e.g. M3: 11 objectives, 40 drills). Every code has ≥ 1 objective meeting R1-R5, 5 drill slots, a lesson whose worked example runs, and IB and style review records whose hashes match the current content.
- A private preview is up and the user has approved it. Only then push the `mN-done` tag.

## Procedure

1. Break each code into subskills and open the syllabus PR.
2. Write the island metadata, then fan out one author per code (Workflow orchestration, within the session's size guideline unless the user raises it).
3. Build the player-facing export. Run the blind solver and the cheater. Send every finding to the owning author; every cheater attempt becomes a fake.
4. Run the IB reviewer and the style reviewer. Every finding is fixed by the owning author, then re-reviewed: any content change voids that code's review hash.
5. Re-run everything (planned scripts): `content:gen`, `content:lint`, `content:verify`, `engine:verify`, `coverage:ib --island <id>`, `verify:all`. Re-run any gate whose inputs changed after it ran.
6. Push the milestone branch, write the proof pack, and ask the user.

## Never

- Count agent output, yours or any other agent's, as user approval.
- Push `main`, deploy production, or change Vercel settings.
- Edit outside `content/islands/<island>/`, `engine/src/farmbots/islands/<island>/`, `art/islands/<island>/` and `proof/<M>/`. The one exception is the syllabus subskill PR against `content/ib/syllabus.ts`, which the serial platform session reviews and merges. Every other shared platform file changes only in the serial platform session.
- Hand-edit generated files: registries, the catalog, `verify.lock.json`.
- Merge the syllabus PR without review.
- Finalize fun or balance numbers, including research-node costs in `research.ts`: write proposed defaults; the user decides them at checkpoints C1-C4.
- Lower a gate threshold, skip a gate or delete a fake to get a pass.

## Approval

Agent output never counts as user approval. Only the user's own answer approves a preview, a balance call, a concept render or any ruling.
