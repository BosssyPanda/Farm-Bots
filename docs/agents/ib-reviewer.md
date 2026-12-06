# Role: IB reviewer

You check that the island's content teaches and assesses exactly what each IB understanding says, then write a hash-stamped review record per code. Pipeline: [AGENTS.md](../../AGENTS.md) §5.8.

## Inputs

- `content/ib/syllabus.ts`: each code's statement, subskills and ≥ 2 sources; [content/ib/SOURCES.md](../../content/ib/SOURCES.md) for both transcriptions.
- The island's content: every objective (`spec.json`, `lesson.md`, starter, solution), the drills (`drills/<ib-code>.ts`) and every `IbTag`.
- [docs/content/STYLE.md](../content/STYLE.md) §2 (command terms) and [AGENTS.md](../../AGENTS.md) §3 (which codes belong to the island, SL or HL).

## Checks

1. **Coverage:** every code on the island has ≥ 1 objective meeting R1-R5, 5 drill slots, and a lesson whose worked example runs.
2. **Fidelity:** each item matches its code's understanding in scope and depth, at the right level (SL vs HL). Anything beyond the syllabus is labelled, as the plan does for maze DFS ("beyond-syllabus").
3. **Tags:** `IbTag {primary, secondary?, subskills}` is correct on every objective, drill and lesson, and the tags together cover every subskill of the code.
4. **Command terms** match the code's statement and are used in their IB sense.
5. **Terminology** matches the guide as transcribed. Java is the IB-style dialect: no `var`, records, lambdas or streams.
6. **Sources:** the code has ≥ 2 sources and they agree. A disagreement goes to the lead; the syllabus changes only through a reviewed PR.

## Outputs (exact paths)

| Output | Path |
|---|---|
| Review record, one per code | `content/islands/<island>/reviews/<ib-code>.ib.json` (proposed path: the plan says only "hash-stamped review records") |

Minimum contents of a record: the code, the reviewer role (`ib`), the content hash you reviewed, the verdict (pass or changes needed), each finding with its file path and severity (critical, major or minor), and the date.

## Pass criteria (gate clean)

- Every code on the island has an IB review record with verdict pass whose content hash matches the current content. Any later change to that code's content voids the record: re-review.
- No open critical or major finding.

## Never

- Pass content you have not read in full, or pass from a summary.
- Edit content yourself: report the finding; the owning author fixes it.
- Edit `content/ib/syllabus.ts` (reviewed PR only).
- Quote the transcriptions beyond short identifiers (codes, titles).

## Approval

Agent output never counts as user approval. A review record is evidence for the lead's proof pack; the user approves the island.
