# SQL content and the SQL runtime

For content authors and reviewers. Design source: AGENTS.md §5.7 (the in-browser SQL runtime) and §5.8 (content tooling). Style rules (voice, word counts, Title Case, digits for numbers): [steps.md](steps.md) and [STYLE.md](STYLE.md); they apply here unchanged.

SQL concepts and challenges live apart from the Java content. `content:gen` never puts them in `catalog.generated.json`, `registry.generated.json`, `ContentIndex.java` or `StepIndex.java`: those stay byte-identical (checked on 2026-12-22: the catalog, registry, challenges and ContentIndex hashes equal the ones on the base commit).

## Layout

```
content/islands/<island>/
  sql/
    database.json                 the tables, row generators, visible seed, variant pool
    <code>/concept.json           { "code": "A3.3.2", "steps": [ ...one of the 3 walks of steps.md ] }
    <code>/steps/<kind>/          one folder per step in the walk
    <code>/challenge/             challenge.json, starter.sql, reference.sql, lesson.md
  sql-keys.lock.json              answer keys; content:verify writes it; commit it
lib/content/sql/<island>.generated.json   what the browser loads; content:gen writes it; gitignored
```

## database.json

```json
{
  "v": 1,
  "visibleSeed": 23,
  "variantPool": [12, 13, 14, 16, 18, 37, 59, 89],
  "tables": [
    { "name": "patch", "ddl": "CREATE TABLE patch (id INTEGER PRIMARY KEY, name TEXT NOT NULL, acres INTEGER NOT NULL)",
      "count": [5, 6],
      "columns": [ { "name": "id", "kind": "seq" }, { "name": "name", "kind": "unique", "pool": ["North Field", "..."] }, { "name": "acres", "kind": "int", "min": 2, "max": 20 } ] }
  ]
}
```

| Field | Rule |
|---|---|
| `ddl` | one `CREATE TABLE`. The runtime appends `STRICT`, so a column's type is enforced. Foreign keys are ON |
| `count` | rows: one number or `[min, max]` |
| column `kind` | `seq` (1, 2, 3...), `int` (`min`, `max`), `pick` (`pool`, repeats allowed), `unique` (`pool`, no repeats), `ref` (`table`, `column`: a value of an earlier table, so a foreign key holds) |
| `visibleSeed` | the database the player sees and the Tables panel shows |
| `variantPool` | at least 8 different seeds, none equal to `visibleSeed`. Every grade draws 3 of them from the run's seed |

A grade runs the reference and the player's query on 4 databases: the visible one and the 3 drawn. It passes only when all 4 results match (column names are ignored; the column count, the row count and every value are not). A query that hard-codes the visible answer fails on a variant; the failure message says it is the other copy of the data that fails.

Order: a step or challenge lists `orderBy` as `[{ "col": 1, "dir": "desc" }]` (column numbers from 0). The player's rows must be the same rows, and their order must match the reference on those columns only, so rows that tie may come in any order. An empty list means the order is free. Do not name a table `field`: the IB calls a column a field.

## Steps

Every step has `id` (`<code>/<kind>`), `kind`, `concept`, `title` (at most 30 characters, Title Case) and `goal` (at most 40 words, no "I"). Hints are at most 40 words and a blank is exactly 8 underscores.

| Kind | Files | Fields | Checked |
|---|---|---|---|
| watch | `query.sql` | `beats`: `[{ "mark": text inside the query, "say": at most 40 words }]`, at least 2 | no input; the key holds the visible result's size |
| predict | `query.sql` | `question` (`text`, `measure.kind` = `row-count`, 3 or 4 `choices` each with `text`, `value` and, for a wrong one, a `slip`); optional `visibleRows` (`{ "harvest": 15 }`) that content:verify checks against the text | the key is the real row count, from running the query |
| tweak | `scaffold.sql`, `reference.sql` | 1 hint; `orderBy`. One `/*<edit>*/token/*</edit>*/` pair in each file; they must agree outside it | the player's query is graded on 4 databases |
| fill | `query.sql` with `________` blanks | `blanks`: `[{ "accepted": [words], "otherwise": line }]`, one per blank | each accepted word must give a query equal to the reference |
| fix | `scaffold.sql`, `reference.sql` (same line count) | 3 hints, `symptom`, `bugLines` (1 to 3 lines, equal to the real diff), `orderBy` | graded on 4 databases |
| write | `scaffold.sql` (comment lines only), `reference.sql` | 3 hints, `orderBy` | graded on 4 databases |

Queries are plain SQL with one statement each; a `--` or `/* */` comment is fine.

## Challenge

`challenge.json`: `id` (kebab-case, never a Java objective's id), `title`, `goal` (one sentence, at most 80 characters), `ib` (`primary` is the concept's code), `orderBy`, 3 `hints`. `starter.sql` is what the player first sees and must fail. `lesson.md` is the briefing. The challenge is the concept's gate challenge: the registry adds it to its island (`lib/runtimes/sql/progress.ts`).

## Commands

| Command | SQL part |
|---|---|
| `npm run content:gen` | writes `lib/content/sql/<island>.generated.json` |
| `npm run content:lint` | runs `sqlLintProblems` on the whole repo (the SQL checks run with the Java ones) |
| `npm run content:verify` | runs `sqlVerify` on the whole repo and writes `sql-keys.lock.json` when it passes |
| `node scripts/content/sql.mjs lint\|verify\|keys\|gen` | the SQL part alone: no JVM, a few seconds |

`content:verify` checks, for each graded step and the challenge: the reference runs without an error on the visible seed, the 8 pool seeds and 50 more, and returns rows on the visible and pool seeds; the reference passes; the scaffold or starter fails; a hard-coded copy of the visible answer passes the visible database and fails a variant; the reference in the reverse order fails (when an order is required); and rows that tie in another order pass. Predict: exactly 1 choice equals the real answer and it carries no slip. Fill: every accepted word gives a query that passes, and nonsense words fail.

## The runtime

`lib/runtimes/sql/`:

| File | What |
|---|---|
| `core.mjs` (+ `core.d.mts`) | no imports, no DOM; the same code runs in the browser worker, a node worker, the scripts and the tests. Statement splitter and guard, STRICT, friendly errors, the seeded database generator, result comparison, `handleRequest` |
| `server.mjs` | the worker's message loop, shared by the browser worker and the test worker |
| `worker.ts` | the browser worker: loads sql.js with the wasm at `wasmUrl` |
| `runner.ts` | the page's end: one warm worker, requests one at a time, `worker.terminate()` at 2 s (a wasm loop cannot be interrupted from inside); the next request starts a new worker. A stop is `time_limit`, a dead worker is `engine_error`; neither is ever a result |
| `progress.ts` | the registry with the SQL challenges, and the synthetic `ok` v2 response `applyRun` reads. Mastery credit needs a new code and a new seed on every pass: use `freshRunSeed()` for every grade |

The guard: read mode lets only `SELECT` and `WITH` through, one statement at a time; write mode (for A3.3.1 and A3.3.3 later) also lets `CREATE`, `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER` and read-only PRAGMAs. In both modes `ATTACH`, `DETACH`, `VACUUM`, `load_extension`, `readfile`, `writefile`, `edit`, `fts3_tokenizer`, `randomblob` and `zeroblob` are refused, and every PRAGMA that is not a layout read (`table_info`, `table_xinfo`, `table_list`, `foreign_key_list`, `index_list`, `index_info`) is refused. A database holds at most 2000 pages (about 8 MB). Words inside quotes and comments never trip a rule.

Not built yet: the SQL screen (editor, result table, Tables panel, message line), serving the wasm at `wasmUrl`, and the Archive Tower island page. Each needs the founder's look approval first (AGENTS.md §2).
