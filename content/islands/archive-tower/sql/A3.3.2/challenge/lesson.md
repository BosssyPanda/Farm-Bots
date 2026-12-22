# Corn Report

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

A harvest does not hold a patch name. It holds the patch's `id` in the column `patch_id`. A JOIN uses that match to put each harvest next to its patch.

Patterns and tests go after WHERE:

- `LIKE` finds a pattern. `%` stands for any letters, or none. `LIKE 'C%'` finds every crop that starts with C.
- `AND` keeps rows that fit both tests. `OR` keeps rows that fit either test. `NOT` flips a test.
- `BETWEEN 5 AND 10` keeps the numbers 5 to 10, ends included.

`HAVING` keeps whole groups after `GROUP BY`. `WHERE` keeps rows before grouping. `COUNT(*)` counts the rows of a group, so `HAVING COUNT(*) > 1` keeps crops with 2 harvests or more. `ASC` sorts the smallest first, and `DESC` the biggest first.

Write a query that shows each Corn harvest with its patch name and its bushels. The biggest harvest comes first.

## Lesson: Queries Across 2 Tables (A3.3.2)

### Why here

A harvest holds the id of its patch, not the patch name. To answer a farm question, a query must read 2 tables and pair their rows.

### Explain

A query on 2 tables:

```sql
SELECT patch.name, harvest.bushels
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
```

`JOIN ... ON` pairs each harvest row with the patch row that passes the `ON` test. Here the test is: the patch `id` equals the harvest's `patch_id`. Write the table, a dot, then the column, as in `patch.name`. It says which table the column comes from.

A longer query has more clauses, always in this order. Each does 1 job:

- `SELECT` lists the columns to show. `DISTINCT` after it drops repeated rows.
- `FROM` names the first table.
- `JOIN ... ON` adds the second table.
- `WHERE` keeps the rows that pass a test.
- `GROUP BY` makes 1 group for each different value of a column.
- `HAVING` keeps only some groups.
- `ORDER BY` sorts the answer. `ASC` puts the smallest first, and `DESC` puts the biggest first. `ASC` is the default.

Tests use these tools:

- **Relational operators** compare 2 values: `=`, `<>` (not equal), `<`, `>`, `<=` and `>=`.
- `AND` needs both tests to pass. `OR` needs 1 test to pass. `NOT` flips a test.
- `BETWEEN 25 AND 55` keeps values from 25 to 55, with both ends included.
- `LIKE` matches a pattern. `%` stands for any letters, or none. `'C%'` matches every text that starts with C.

`WHERE` works on single rows, before grouping. `HAVING` works on whole groups, after grouping. `COUNT(*)` counts the rows of a group, so only `HAVING` can test it.

Syntax differs between programs. Some write `!=` for not equal.

### Worked example

Table `patch`:

```text
id | name        | acres
---+-------------+------
1  | Low Meadow  | 10
2  | Hill Top    | 14
3  | Mill Corner | 12
```

Table `harvest`:

```text
patch_id | crop   | bushels
---------+--------+--------
1        | Corn   | 40
2        | Carrot | 25
2        | Corn   | 55
3        | Wheat  | 70
1        | Corn   | 30
3        | Carrot | 45
```

```sql
SELECT patch.name, harvest.crop, harvest.bushels
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
WHERE harvest.crop LIKE 'C%'
AND harvest.bushels BETWEEN 25 AND 55
ORDER BY harvest.bushels DESC;

SELECT crop, COUNT(*) AS harvests
FROM harvest
GROUP BY crop
HAVING COUNT(*) > 1;

SELECT DISTINCT patch.name
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
WHERE NOT harvest.crop = 'Wheat'
ORDER BY patch.name ASC;
```

`AS harvests` gives the counted column a name. The 3 answers:

```text
name        | crop   | bushels
------------+--------+--------
Hill Top    | Corn   | 55
Mill Corner | Carrot | 45
Low Meadow  | Corn   | 40
Low Meadow  | Corn   | 30
Hill Top    | Carrot | 25

crop   | harvests
-------+---------
Carrot | 2
Corn   | 3

name
-----------
Hill Top
Low Meadow
Mill Corner
```

### Walk through it

Steps of the first query:

| Clause | Rows left |
|---|---|
| `FROM harvest JOIN patch` | 6 pairs, each harvest beside its patch |
| `LIKE 'C%'` | 5 pairs: the Wheat pair goes |
| `BETWEEN 25 AND 55` | 5 pairs: every value fits |
| `ORDER BY ... DESC` | the same 5 pairs, with 55 first |
| `SELECT` | 3 columns shown |

The second query makes 3 groups: Carrot 2, Corn 3, Wheat 1. `HAVING` drops Wheat.

### Watch out

- `WHERE` cannot test `COUNT(*)`, because the groups do not exist yet. Use `HAVING`.
- A `JOIN` without a good `ON` test pairs the wrong rows. Match a foreign key to its primary key.
- `BETWEEN` includes both ends. `<` and `>` leave the end out.
- Text goes in single quotes. A number does not.
