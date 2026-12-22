# Season Cleanup

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

The season is over, and the books need 3 changes:

1. Add a new patch named Reed Bank with 9 acres. Leave out the id: the table makes the next one itself.
2. Double the bushels of every Pumpkin harvest.
3. Delete every Wheat harvest.

An index is a sorted list that finds rows fast. Each INSERT, UPDATE or DELETE on an indexed column must change the index too, so it is slower. After many changes, the index may need to be rebuilt to stay quick.

Write 3 statements, each ending with a semicolon. Without a WHERE line, UPDATE and DELETE change every row.

## Lesson: Inserting, Updating and Deleting (A3.3.3)

### Why here

The books of the Archive change all season. New patches appear, harvest numbers are corrected, and old rows must go. 3 statements do this work.

### Explain

- `INSERT INTO` adds a new row. The brackets list the columns to fill, and `VALUES` gives the facts in the same order. A key column that is left out gets the next id from the table.
- `UPDATE ... SET` changes facts in rows that are already there. `SET` names the column and its new value.
- `DELETE FROM` removes whole rows.

`UPDATE` and `DELETE` use a `WHERE` line to pick the rows. Without it, every row changes or goes.

An **index** is a sorted list of the values of a column, kept beside the table. It lets the database find rows fast, like the index of a book. One line builds it:

```sql
CREATE INDEX harvest_crop ON harvest (crop);
```

That index sorts the values of `crop` in the table `harvest`.

An index has a price. Each change to the table must change the list too:

- Every `INSERT` adds an entry to each index of the table.
- Every `DELETE` removes an entry.
- An `UPDATE` of an indexed column moves its entry to a new place in the sorted list.

So an index makes reading quicker and writing slower. The more indexes a table has, the more work each change costs.

After many changes, the list can become untidy, and searches slow down. The database then rebuilds the index, which makes it again from scratch, or reorganises it, which tidies it in place. A big batch of changes is a good time to do this.

### Worked example

The table `harvest` has the index on `crop`. It holds 3 rows:

```text
id | crop   | bushels
---+--------+--------
1  | Corn   | 40
2  | Wheat  | 25
3  | Carrot | 30
```

3 statements change it, and a `SELECT` reads the result:

```sql
INSERT INTO harvest (crop, bushels) VALUES ('Pumpkin', 18);
UPDATE harvest SET crop = 'Maize' WHERE id = 1;
DELETE FROM harvest WHERE crop = 'Wheat';

SELECT * FROM harvest ORDER BY id;
```

Output:

```text
id | crop    | bushels
---+---------+--------
1  | Maize   | 40
3  | Carrot  | 30
4  | Pumpkin | 18
```

### Walk through it

| Statement | Rows changed | Work on the index of `crop` |
|---|---|---|
| `INSERT` | 1 added, id 4 made by the table | 1 entry added |
| `UPDATE` | 1 changed: Corn becomes Maize | the entry moves to its new place |
| `DELETE` | 1 removed: the Wheat row, id 2 | 1 entry removed |

The row with id 2 is gone, so the ids left are 1, 3 and 4.

### Watch out

- Run `UPDATE harvest SET bushels = 0;` with no `WHERE` and every row changes. The same goes for `DELETE`.
- Write `WHERE` first when you plan a change. Test it with a `SELECT` that has the same `WHERE`.
- An index on a column that is read rarely and changed often costs more than it saves.
- Text in `VALUES` goes in single quotes. A number does not.
