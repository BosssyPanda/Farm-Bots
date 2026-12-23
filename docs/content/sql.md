# SQL content and the SQL runtime

For content authors and reviewers. Design source: AGENTS.md §5.7 (the in-browser SQL runtime) and §5.8 (content tooling). Style rules (voice, word counts, Title Case, digits for numbers): [steps.md](steps.md) and [STYLE.md](STYLE.md); they apply here unchanged.

The finished topics to copy from: `sql/A3.3.2/` (queries that read; every step and the challenge) and `sql/A3.3.3/` (statements that change data: write mode, a rows-changed question, a diagram).

SQL concepts and challenges live apart from the Java content. `content:gen` never puts them in `catalog.generated.json`, `registry.generated.json`, `ContentIndex.java` or `StepIndex.java`: those stay byte-identical (checked on 2026-12-22: the catalog, registry, challenges and ContentIndex hashes equal the ones on the base commit).

## Layout

```
content/islands/<island>/
  sql/
    database.json                 the tables, row generators, visible seed, variant pool
    <code>/concept.json           { "code": "A3.3.2", "steps": [ ...one of the 3 walks of steps.md ] }
    <code>/database.json          optional: this topic's own tables, which replace the island's for this topic only
    <code>/steps/<kind>/          one folder per step in the walk
    <code>/challenge/             challenge.json, starter.sql, reference.sql, lesson.md
  sql-keys.lock.json              answer keys; content:verify writes it; commit it
lib/content/sql/<island>.generated.json   what the browser loads; content:gen writes it; gitignored
```

## database.json

```json
{
  "v": 1,
  "visibleSeed": 213,
  "variantPool": [3, 8, 11, 12, 23, 51, 59, 64],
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
| `count` | rows: one number or `[min, max]`. **At most 8 on every seed**: the island's stage shows each row as a real block tray, 8 rows per table. A task that adds rows must leave room (content:verify checks that no table ends with more than 8 rows) |
| column `kind` | `seq` (1, 2, 3...), `int` (`min`, `max`), `pick` (`pool`, repeats allowed), `unique` (`pool`, no repeats, so the pool needs at least as many values as the largest `count`), `ref` (`table`, `column`: a value of an earlier table, so a foreign key holds), `follow` (`column`, `map`: the value is looked up by the value of an earlier column of the same row, so a fact that depends on another column always agrees with it; `"map": { "Corn": 4, "Wheat": 3 }`; lint needs an entry for every value the earlier column can hold. For a table that is badly made on purpose) |
| `visibleSeed` | the database the player sees and the Tables panel shows. Pick it by looking at the data: the rows your steps talk about must be there, and its row counts are the numbers your texts may name (a predict's `visibleRows` checks them) |
| `variantPool` | at least 8 different seeds, none equal to `visibleSeed`. Every grade draws 3 of them from the run's seed. Every reference must find its rows (and, for a task that changes data, change something) on all 8 |

A grade runs the reference and the player's answer on 4 databases: the visible one and the 3 drawn. It passes only when all 4 match. A query that hard-codes the visible answer fails on a variant; the failure message says it is the other copy of the data that fails.

**A topic's own tables.** `sql/<code>/database.json` has the same format and replaces the island's database for that topic: steps, challenge, diagrams and checks of that topic use it, and nothing else does. Use it when a topic needs tables of its own (a normal form needs a table that is badly made on purpose). The 8-row rule, the seeds and the pool rules hold for it too.

Order (read mode): a step or challenge lists `orderBy` as `[{ "col": 1, "dir": "desc" }]` (column numbers from 0). The player's rows must be the same rows, and their order must match the reference on those columns only, so rows that tie may come in any order. An empty list means the order is free. Do not name a table `field`: the IB calls a column a field.

## Tasks that change data

Add `"mode": "write"` to a step's `step.json` or to `challenge.json`. Without it the mode is `"read"`: exactly 1 statement, and only SELECT or WITH.

```json
{ "id": "A3.3.3/tweak", "kind": "tweak", "concept": "A3.3.3", "title": "Pick the Crop to Delete", "mode": "write", "goal": "...", "hints": ["..."], "orderBy": [] }
```

In write mode a `.sql` file may hold several statements (end each with a semicolon) and may use INSERT, UPDATE, DELETE, CREATE and DROP (tables and views), ALTER, BEGIN, COMMIT and ROLLBACK. Read-only PRAGMAs stay allowed; everything the guard refused before stays refused (see The runtime).

How a grade works: the reference and the player's statements each run on their own copy of the 4 databases. Then the end states are compared:

- the same tables and the same views, by name (upper and lower case do not matter);
- the same columns of each table: name, kind of type (INTEGER, REAL, TEXT, BLOB), primary key, and foreign keys (NOT NULL is not compared: no lesson teaches it);
- the same rows in each table and view, in any order;
- the result of the last statement, when the reference ends with a SELECT (the player must end with a SELECT too; `orderBy` works as in read mode).

A failure says in 1 plain sentence what differs and where, for example: `The table patch still has the row Sunny Slope.` / `The table patch is missing the row Reed Bank.` / `In the table harvest, the row with id 3 has bushels 74, and the goal needs another value.` / `The column price in the table crop is TEXT, and the goal needs REAL.` / `The view big is missing.` A row is named by its text value when no other row shares it, else by its primary key.

Write the task so that the end state does not depend on the order of the statements, or say the order in the goal. A new row's id comes from the highest id at that moment, so a DELETE before an INSERT can change it. Give an INSERT's values in the goal: typing values in is the answer to an INSERT, and the check for typed-in answers skips tasks that only insert or create.

A `write` step's `scaffold.sql` and a write challenge's `starter.sql` may be comment lines only.

## School type names

`VARCHAR(20)`, `CHAR(3)`, `DATE`, `DECIMAL(6,2)`, `FLOAT`, `BOOLEAN` and `INT` work in CREATE TABLE, and so do `BOOL`, `BIGINT`, `DOUBLE` and `NUMERIC`. The Archive stores them as TEXT (VARCHAR, CHAR, DATE), REAL (DECIMAL, FLOAT, DOUBLE, NUMERIC) or INTEGER (BOOLEAN, BOOL, INT, BIGINT), and the answer carries a note for each change, never silently: `VARCHAR(20) is stored as TEXT. The size is not checked.` The notes come back in `notes` of a run or a grade for the screen to show. A reference may use either form; both give the same table. Any other type name still gets the friendly error that names INTEGER, REAL, TEXT and BOOLEAN.

## Steps

Every step has `id` (`<code>/<kind>`), `kind`, `concept`, `title` (at most 30 characters, Title Case) and `goal` (at most 40 words, no "I"). Optional on every kind: `mode` (above) and `diagram` (below). Hints are at most 40 words and a blank is exactly 8 underscores.

| Kind | Files | Fields | Checked |
|---|---|---|---|
| watch | `query.sql` | `beats`: `[{ "mark": text inside the query, "say": at most 40 words }]`, at least 2 | no input; the key holds the visible result's size (write mode: the rows the last statement changed and the size of each table afterwards) |
| predict | `query.sql` | `question` (`text`, `measure`, 3 or 4 `choices` each with `text`, `value` and, for a wrong one, a `slip`); optional `visibleRows` (`{ "harvest": 7 }`) that content:verify checks against the text | the key is the real answer, from running the query: never typed in |
| tweak | `scaffold.sql`, `reference.sql` | 1 hint; `orderBy`. One `/*<edit>*/token/*</edit>*/` pair in each file; they must agree outside it | the player's answer is graded on 4 databases |
| fill | `query.sql` with `________` blanks | `blanks`: `[{ "accepted": [words], "otherwise": line }]`, one per blank | each accepted word must give a query equal to the reference |
| fix | `scaffold.sql`, `reference.sql` (same line count) | 3 hints, `symptom`, `bugLines` (1 to 3 lines, equal to the real diff), `orderBy` | graded on 4 databases |
| write | `scaffold.sql` (comment lines only), `reference.sql` | 3 hints, `orderBy` | graded on 4 databases |

`measure` of a predict, 3 kinds. The answer is always made by running `query.sql` on the visible database:

| `measure` | The question asks | `choices[].value` | Example |
|---|---|---|---|
| `{ "kind": "row-count" }` | how many rows the result has | whole numbers | `SELECT crop FROM harvest GROUP BY crop`: 4 |
| `{ "kind": "cell", "row": 0, "col": 1 }` | the value in that row and column of the result (numbers from 0; the result of the last statement that gave one) | numbers or text | `"value": "Corn"`, `"value": 62` |
| `{ "kind": "rows-changed" }` | how many rows the statement changes; needs `"mode": "write"` and a `query.sql` of exactly 1 INSERT, UPDATE or DELETE | whole numbers | `UPDATE harvest SET bushels = bushels + 5 WHERE crop = 'Corn'`: 2 |

Exactly 1 choice must equal the real answer, and it carries no `slip`. Example of the question block of a rows-changed predict:

```json
"question": {
  "text": "How many rows does this statement change?",
  "form": "choices",
  "measure": { "kind": "rows-changed" },
  "choices": [
    { "text": "0 rows", "value": 0, "slip": "WHERE finds the Corn harvests, so some rows do change." },
    { "text": "2 rows", "value": 2 },
    { "text": "7 rows", "value": 7, "slip": "7 is every harvest. WHERE keeps the change to the Corn rows." }
  ]
}
```

Queries are plain SQL; a `--` or `/* */` comment is fine. Read mode: 1 statement per file. Write mode: 1 or more.

## Pictures of tables

An optional `diagram` on a step or a challenge: the tables with their columns and keys, and the lines between them. The screen draws it as an entity relationship diagram. content:lint checks it against the real tables (the topic's own `database.json` when it has one), so it can never say anything false.

```json
"diagram": {
  "tables": [
    { "name": "patch", "columns": [{ "name": "id", "key": "primary" }, { "name": "name" }, { "name": "acres" }] },
    { "name": "harvest", "columns": [{ "name": "id", "key": "primary" }, { "name": "patch_id", "key": "foreign" }, { "name": "crop" }] }
  ],
  "lines": [{ "from": "harvest.patch_id", "to": "patch.id" }]
}
```

Rules: every table and column must exist; a table or column may be left out. `key` is `"primary"`, `"foreign"` or `"both"` and must match the real tables exactly, and a column with no key has no `key` field. `lines` is always there (an empty list when no line applies); each line goes from a foreign key column to the column it points at, both shown in the diagram; and every real foreign key whose 2 columns are both shown needs its line. The diagram shows the database the player starts from, not the result of the task.

## Challenge

`challenge.json`: `id` (kebab-case, never a Java objective's id), `title`, `goal` (one sentence, at most 80 characters), `ib` (`primary` is the concept's code), `orderBy`, 3 `hints`; optional `mode` and `diagram` as for a step. `starter.sql` is what the player first sees and must fail. `lesson.md` is the briefing. The challenge is the concept's gate challenge: the registry adds it to its island (`lib/runtimes/sql/progress.ts`).

## Commands

| Command | SQL part |
|---|---|
| `npm run content:gen` | writes `lib/content/sql/<island>.generated.json` |
| `npm run content:lint` | runs `sqlLintProblems` on the whole repo (the SQL checks run with the Java ones) |
| `npm run content:verify` | runs `sqlVerify` on the whole repo and writes `sql-keys.lock.json` when it passes |
| `node scripts/content/sql.mjs lint\|verify\|keys\|gen` | the SQL part alone: no JVM, a few seconds |

`content:verify` checks, for each graded step and the challenge (read mode first, then write mode):

- the reference runs without an error on the visible seed, the 8 pool seeds and 50 more; it returns rows on the visible and pool seeds (write mode: it changes something there, and when it ends with a SELECT, that returns rows; and on every seed no table ends with more than 8 rows);
- the reference passes and the scaffold or starter fails;
- an answer typed in by hand passes the visible database and fails a variant. Read mode: the visible result as typed-in values. Write mode: the visible changes as typed-in DELETE, UPDATE and INSERT statements, by primary key; this must fail a variant whenever the task uses UPDATE or DELETE (a task that only INSERTs or creates is exempt);
- the reference in the reverse order fails (read mode, when an order is required), and rows that tie in another order pass (read mode).

Predict: exactly 1 choice equals the real answer (row count, cell or rows changed, made by running the query) and it carries no slip. Fill: every accepted word gives a query that passes, and nonsense words fail. Watch and predict keys go to `sql-keys.lock.json`.

content:lint also checks the database specs (counts up to 8, pools large enough, `ref` tables first), `mode`, the `measure` of a predict and every diagram.

## The runtime

`lib/runtimes/sql/`:

| File | What |
|---|---|
| `core.mjs` (+ `core.d.mts`) | no imports, no DOM; the same code runs in the browser worker, a node worker, the scripts and the tests. Statement splitter and guard, STRICT, friendly errors, the seeded database generator, result comparison, `handleRequest` |
| `server.mjs` | the worker's message loop, shared by the browser worker and the test worker |
| `worker.ts` | the browser worker: loads sql.js with the wasm at `wasmUrl` |
| `runner.ts` | the page's end: one warm worker, requests one at a time, `worker.terminate()` at 2 s (a wasm loop cannot be interrupted from inside); the next request starts a new worker. A stop is `time_limit`, a dead worker is `engine_error`; neither is ever a result |
| `progress.ts` | the registry with the SQL challenges, and the synthetic `ok` v2 response `applyRun` reads. Mastery credit needs a new code and a new seed on every pass: use `freshRunSeed()` for every grade |

The guard: read mode lets only `SELECT` and `WITH` through, one statement at a time; write mode (a step or challenge with `"mode": "write"`) also lets `CREATE`, `INSERT`, `UPDATE`, `DELETE`, `DROP`, `ALTER`, `BEGIN`, `COMMIT`, `ROLLBACK` and read-only PRAGMAs, so CREATE VIEW and DROP VIEW work. In both modes `ATTACH`, `DETACH`, `VACUUM`, `load_extension`, `readfile`, `writefile`, `edit`, `fts3_tokenizer`, `randomblob` and `zeroblob` are refused, `SAVEPOINT` and `REPLACE` are not allowed, and every PRAGMA that is not a layout read (`table_info`, `table_xinfo`, `table_list`, `foreign_key_list`, `index_list`, `index_info`) is refused. A database holds at most 2000 pages (about 8 MB). Words inside quotes and comments never trip a rule.

A run (`{ kind: "run", mode, setup, query }`) answers with `columns`, `rows`, `rowCount` and `notes`; a write run also answers with `state`: every table (columns, keys, rows) and view after the statements, which the screen draws as block trays. A grade (`{ kind: "grade", mode, ... }`) answers with `passed`, `cases`, `shown` (the player's last result), `failure`, `notes` and, in write mode, `state` of the visible copy.

Not built yet: the SQL screen (editor, result table, Tables panel, message line), serving the wasm at `wasmUrl`, and the Archive Tower island page. Each needs the founder's look approval first (AGENTS.md §2).
