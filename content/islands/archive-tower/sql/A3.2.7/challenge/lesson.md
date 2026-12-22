# Keep Every Copy True

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `patch_name`, `crop` and `bushels`.

`patch_name` in `harvest` is a copy of the name in `patch`. The copy makes reports fast, because they need no JOIN. It also means that every change to a name must reach every copy. Only the name is copied: the acres live in `patch` alone. Copy a fact only when it is read very often and changes rarely.

Patch 4 changes:

1. Patch 4 is now called Pond Edge and has 12 acres.
2. Every harvest of patch 4 keeps a copy of the name. Change it.
3. Patch 4 harvested 30 bushels of Corn. Add the row, with the copy of the name.

Write 3 statements, each ending with a semicolon.

## Lesson: When to Denormalise (A3.2.7)

### Why here

Normal tables are safe, but they need JOINs to answer questions. Sometimes the safe design is too slow or too awkward. Then a designer may copy a fact on purpose.

### Explain

**Denormalising** means storing a fact more than once, or merging tables, to make reading quicker and simpler. The IB asks you to **evaluate** it: weigh both sides, then give a judgement.

Normalised tables:

- Advantage: each fact is stored once, so a change touches 1 row and the copies cannot disagree.
- Advantage: the tables are small, and the rules stop wrong data.
- Disadvantage: a report that needs facts from 2 tables needs a JOIN.
- Disadvantage: on very large tables, many JOINs take time, and the queries are longer.

Denormalised tables:

- Advantage: a copy of the fact sits beside the data that needs it, so the query needs no JOIN. It is shorter and quicker.
- Advantage: this helps most in **read-intensive** work, where data is read very often and changed rarely. A report page, a price board or a monthly summary are examples.
- Disadvantage: the redundancy is back. A change must reach every copy, so each write, which means a change to the data, costs more work.
- Disadvantage: a missed copy leaves 2 versions of the truth. The table also takes more space.

The balance is simple queries against the risk of redundancy. A denormalised table keeps the question short and makes the answer risky. A normalised table does the reverse.

Judgement: normalise first. Copy a fact only when 3 things hold. The data is read far more often than it changes. A measured JOIN is too slow. Someone has a plan that updates every copy.

### Worked example

Patch 1 is Hill Top. Table `harvest` holds a copy of the name in `patch_name`:

```text
id | patch_id | patch_name | bushels
---+----------+------------+--------
1  | 1        | Hill Top   | 30
2  | 1        | Hill Top   | 45
```

The script renames patch 1 in the table `patch` only. Then 2 reports read the data.

```sql
UPDATE patch SET name = 'Pond Edge' WHERE id = 1;

SELECT patch.name, harvest.bushels
FROM harvest
JOIN patch ON harvest.patch_id = patch.id;

SELECT patch_name, bushels
FROM harvest;
```

Output of the 2 reports:

```text
name      | bushels
----------+--------
Pond Edge | 30
Pond Edge | 45

patch_name | bushels
-----------+--------
Hill Top   | 30
Hill Top   | 45
```

### Walk through it

| Report | Reads from | Shows after the rename | Cost |
|---|---|---|---|
| With a JOIN | `patch` and `harvest` | Pond Edge, the true name | A JOIN each time |
| Without a JOIN | `harvest` only | Hill Top, a stale copy | An extra `UPDATE` to keep it true |

The fix is a second statement: `UPDATE harvest SET patch_name = 'Pond Edge' WHERE patch_id = 1;`. Every copy costs 1 more row to change.

### Watch out

- A copy that is not kept true is worse than no copy. The report looks right and is wrong.
- Copy only the fact the report needs. Here that is the name, and the acres stay in `patch`.
- Denormalising is a choice made after normalising. Skipping the normal forms from the start is not denormalising.
- Do not copy a fact that changes often. Each change multiplies the work.
