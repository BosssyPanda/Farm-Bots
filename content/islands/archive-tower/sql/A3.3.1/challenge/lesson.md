# Season Setup

SQL statements come in 2 groups.

- DDL, data definition language, defines the shape of the database: CREATE TABLE builds a table, ALTER TABLE changes a table, and DROP TABLE removes a table.
- DML, data manipulation language, works with the rows: SELECT reads them, INSERT INTO adds a row, UPDATE changes rows and DELETE removes rows.

The season is starting, and the Archive needs 3 changes:

1. Build a new table `barn`: `id` is the key and `name` is text.
2. Add the barn Red Barn.
3. Add a column `barn_id` to the table `patch`. It is a whole number.

Write 3 statements, each ending with a semicolon. 2 of them are DDL, and 1 is DML.

## Lesson: DDL and DML Statements (A3.3.1)

### Why here

The Archive can be asked 2 different kinds of thing. It can be asked to change its shape, or to work with the facts inside. SQL keeps these apart.

### Explain

SQL statements come in groups, named by the job they do. The IB asks you to **outline** (give the main points of) the differences between them, with at least 2 groups.

**DDL**, data definition language, defines the data structures: the tables and their columns. It decides what can be stored. The main statements are:

- `CREATE TABLE` builds a new, empty table.
- `ALTER TABLE` changes an existing table, for example by adding a column.
- `DROP TABLE` removes a whole table, with every row in it.

**DML**, data manipulation language, works with the data inside the structures: the rows. The main statements are:

- `SELECT` reads rows and changes nothing.
- `INSERT INTO` adds a row.
- `UPDATE` changes facts in rows.
- `DELETE FROM` removes rows and leaves the empty table.

A test tells them apart. If the statement changes what a table can hold, it is DDL. If it changes or reads the facts, it is DML.

A 3rd group, transaction control, runs a job of several steps as 1 unit. It uses `BEGIN`, `COMMIT` and `ROLLBACK`. A later topic covers it.

### Worked example

In the example below, `INTEGER` is a whole number and `TEXT` is words.

```sql
CREATE TABLE barn (id INTEGER PRIMARY KEY, name TEXT);
INSERT INTO barn (name) VALUES ('Red Barn'), ('Old Barn');
ALTER TABLE barn ADD COLUMN bushels INTEGER;
UPDATE barn SET bushels = 40 WHERE name = 'Red Barn';
SELECT * FROM barn;
DELETE FROM barn;
SELECT COUNT(*) AS rows_left FROM barn;
DROP TABLE barn;
SELECT * FROM barn;
```

The 3 answers, in order:

```text
id | name     | bushels
---+----------+--------
1  | Red Barn | 40
2  | Old Barn | NULL

rows_left
---------
0

There is no table named barn. Check the Tables panel for the names.
```

### Walk through it

| Statement | Group | Effect |
|---|---|---|
| `CREATE TABLE barn` | DDL | An empty table with 2 columns |
| `INSERT INTO barn` | DML | 2 rows |
| `ALTER TABLE barn ADD COLUMN` | DDL | A 3rd column. The 2 rows get NULL in it, which means no value yet |
| `UPDATE barn` | DML | Red Barn gets 40 |
| `DELETE FROM barn` | DML | 0 rows left, but the table is still there |
| `DROP TABLE barn` | DDL | The table is gone, so the last `SELECT` fails |

The counts show the key difference. `DELETE` empties the table, so the count answers 0. `DROP` removes the table, so even a count fails.

### Watch out

- `ALTER TABLE` changes the shape, so it is DDL. `UPDATE` changes facts, so it is DML. Their names sound alike.
- `DELETE` removes rows. `DROP` removes the table. Check the word before you run it.
- `SELECT` is DML even though it changes nothing. It works with the data, not with the shape.
- Syntax may differ a little between database programs, but the 2 groups stay the same.
