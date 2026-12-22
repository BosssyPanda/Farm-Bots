# Patch Averages

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

The foreman wants 1 row for each patch that had a harvest. Each row shows the patch name, the number of harvests of that patch, and the average bushels of those harvests. The patch with the best average comes first.

Aggregate functions such as COUNT and AVG turn the many rows of a patch into 1 value. GROUP BY says which rows belong together.

## Lesson: Aggregate Functions (A3.3.4)

### Why here

The foreman does not want 200 harvest rows. The foreman wants a few numbers to decide where to plant. Aggregate functions turn many rows into the numbers that matter.

### Explain

An **aggregate function** reads many rows and gives back 1 value. SQL has 5 main ones:

- `COUNT` counts rows. `COUNT(*)` counts every row.
- `SUM` adds up a number column.
- `AVG` gives the average: the sum divided by the number of values. The IB calls it AVERAGE, and SQL spells it `AVG`.
- `MIN` gives the smallest value.
- `MAX` gives the biggest value.

Used alone, an aggregate reads the whole table and gives 1 row.

`GROUP BY` splits the rows into groups first. The aggregate then works on each group and gives 1 row for each group. A report can then show 1 line for each patch, crop or day.

`HAVING` keeps only the groups that pass a test on an aggregate. `WHERE` cannot do this, because it works on single rows before the groups exist.

A column in `SELECT` that is not inside an aggregate should also appear in `GROUP BY`. Many programs refuse the query otherwise. The Archive shows the value of 1 row, which misleads.

Reports built this way support decisions. The best average per patch shows where to plant more. The smallest harvest of a crop shows where something went wrong.

### Worked example

Patch 1 is Low Meadow and patch 2 is Hill Top. Table `harvest`:

```text
patch_id | crop  | bushels
---------+-------+--------
1        | Corn  | 40
1        | Wheat | 25
1        | Corn  | 32
2        | Corn  | 55
2        | Wheat | 20
```

`ROUND(x, 1)` keeps 1 digit after the point, so the output is short. `AS` gives a column a name.

```sql
SELECT COUNT(*) AS harvests, SUM(bushels) AS total,
  ROUND(AVG(bushels), 1) AS average,
  MIN(bushels) AS smallest, MAX(bushels) AS biggest
FROM harvest;

SELECT patch.name, COUNT(*) AS harvests,
  ROUND(AVG(harvest.bushels), 1) AS average
FROM harvest
JOIN patch ON harvest.patch_id = patch.id
GROUP BY patch.name
HAVING COUNT(*) > 1
ORDER BY average DESC;
```

Output:

```text
harvests | total | average | smallest | biggest
---------+-------+---------+----------+--------
5        | 172   | 34.4    | 20       | 55

name       | harvests | average
-----------+----------+--------
Hill Top   | 2        | 37.5
Low Meadow | 3        | 32.3
```

### Walk through it

| Step | Rows | Result |
|---|---|---|
| First query | All 5 rows | 5 harvests, total 172, average 34.4, smallest 20, biggest 55 |
| `GROUP BY patch.name` | 2 groups | Low Meadow with 3 rows, Hill Top with 2 |
| `COUNT(*)` and `AVG` | Each group | Low Meadow: 3 and 32.3. Hill Top: 2 and 37.5 |
| `HAVING COUNT(*) > 1` | Both groups pass | Both patches stay |
| `ORDER BY average DESC` | Sorted | Hill Top first, with the best average |

### Watch out

- In the Archive, `AVG` of whole numbers can have decimals. Some programs round it down.
- The best average is not the biggest total. Hill Top averages more, and Low Meadow holds more bushels.
- Test on rows with `WHERE`. Test on groups with `HAVING`.
