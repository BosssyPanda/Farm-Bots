# Views on Views

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

Reports always need the patch name next to the harvest, which means a JOIN every time. A view saves that JOIN once, and everyone reads it like a table. A view can even be read by another view.

A normal view is a virtual view: it stores the query, not the rows. A materialized view, or snapshot, stores a copy of the rows. It reads fast but can be out of date until it is refreshed, which means copied again from the tables.

A view keeps every report using the same query, so results stay consistent. If a table is reshaped, the view can be rewritten and the reports that read it keep working. That is data independence. A view can be read only, or sometimes updatable, which means you can change rows through it.

1. Save the view `harvest_report`. It shows, for each harvest, the patch name, the crop and the bushels, with the columns `name`, `crop` and `bushels`.
2. Save the view `patch_total`, built on `harvest_report`, not on the 2 tables. It shows each patch with its total bushels, with the columns `patch_name` and `total`.

Write 2 statements, each ending with a semicolon.

## Lesson: Database Views (A3.3.5)

### Why here

Reports ask the same big question again and again, and some readers must not see every column. A view saves the question under a name and controls what readers see.

### Explain

A **view** is a saved query with a name. You read it like a table, with `SELECT * FROM name`. There are 2 kinds.

- A **virtual view** stores only the query, not the rows. Every time it is read, the query runs again, so the rows are always up to date.
- A **materialized view**, also called a **snapshot**, stores a copy of the rows when it is made. Reading it is fast, because the work is done already. It can be out of date until it is refreshed, which means copied again from the tables. The copy also takes space.

The Archive has only virtual views. To get a snapshot there, copy the rows into a table with `CREATE TABLE ... AS SELECT`.

Views help in many ways:

- **Hiding complexity**: a long JOIN is written once, and readers use the short name.
- **Query simplification**: a report on a view is a short query.
- **Data consistency**: every report that uses the view uses the same question, so the numbers agree.
- **Independence**: if a table is reshaped, the view is rewritten, and the reports that read it keep working.
- **Performance**: a materialized view saves the work of running a heavy query each time.
- **Security**: a view shows only some columns or rows. The stall can see the crop and the day, but not the bushels.
- **Read-only or updatable**: many views are read-only, so nobody can change data through them. Some programs allow simple views to be updated, and the change reaches the table.

### Worked example

Table `harvest`:

```text
id | crop  | day | bushels
---+-------+-----+--------
1  | Corn  | 3   | 40
2  | Wheat | 5   | 25
3  | Corn  | 9   | 55
```

The script saves a view, copies the same rows into a table, then adds a 4th harvest.

```sql
CREATE VIEW stall_list AS
SELECT crop, day
FROM harvest;

CREATE TABLE stall_copy AS
SELECT crop, day
FROM harvest;

INSERT INTO harvest (crop, day, bushels) VALUES ('Carrot', 12, 30);

SELECT COUNT(*) AS in_view FROM stall_list;
SELECT COUNT(*) AS in_copy FROM stall_copy;
UPDATE stall_list SET crop = 'Rye' WHERE day = 3;
```

Output:

```text
in_view
-------
4

in_copy
-------
3

SQL says: cannot modify stall_list because it is a view
```

### Walk through it

| Object | Kind | After the new harvest | Why |
|---|---|---|---|
| `stall_list` | Virtual view | 4 rows | The query runs again when it is read |
| `stall_copy` | Snapshot, made by hand | 3 rows | It holds the rows copied at the start, until refreshed |

Both objects show `crop` and `day` only. The `bushels` column stays hidden. The `UPDATE` through the view is refused, so in the Archive a view is read-only.

### Watch out

- A view is not a second copy of the data. Delete the rows in the table, and the view loses them too.
- A snapshot is only as new as its last refresh. Use it when a slightly old answer is fine.
- Hiding a column in a view helps security only if readers get the view and not the table.
- Other programs may allow updates through a simple view. The Archive does not.
