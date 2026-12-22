# 1 Fact in Every Row

The Archive keeps 3 tables. `crop_list` says what each patch grows, `picking` records each picking by patch and day, and `sale` records each sale with its crop and price.

2 of these tables repeat a fact. In `sale`, the price of a crop sits in every sale of that crop. In `picking`, the acres of a patch sit in every picking row of that patch. When the fact changes, every row that holds it must change.

Repeated facts cause missing data too. A new crop with no sale cannot be saved with its price. Deleting the last sale of a crop deletes its price.

Normalization splits a table so each fact is stored once. It has levels, and each level adds a rule:

- **1NF**: every cell is atomic, so it holds 1 value. Every row also has a unique key.
- A **functional dependency** means 1 column decides another: crop decides price.
- **2NF**: no partial dependency. A column must not depend on only part of a key. In `picking`, the key is patch and day, but the acres depend on the patch alone.
- **3NF**: no transitive dependency. A column must not depend on the key through a non-key column. In `sale`, the price depends on the key only through the crop.

1. Corn costs 5 now. Change the price in every Corn sale.
2. Creek Bend grew to 20 acres. Change the acres in every Creek Bend picking row.

Write 2 statements, each ending with a semicolon.

## Lesson: Normal Forms (A3.2.5)

### Why here

A table that repeats facts goes wrong in 3 ways. The normal forms are the rules that stop this, 1 step at a time.

### Explain

**Normalization** splits tables so that each fact is stored once. An unnormalized table has these issues:

- **Data duplication**: a fact sits in many rows. When it changes, every copy must change. A missed copy leaves 2 versions of the truth.
- **Missing data**: a fact cannot be saved alone. A new crop with a price has no row until a sale exists. Deleting the last sale of a crop also deletes its price.
- **Dependency problems**: columns depend on the wrong things, as the terms below show.

Terms:

- **Atomicity**: a cell holds 1 value, not a list.
- **Unique identification**: every row has a key that no other row shares.
- **Functional dependency**: 1 column decides another. The crop decides its price.
- **Partial-key dependency**: a column depends on only part of a composite key. In a table keyed by patch and day, the acres of a patch depend on the patch alone.
- **Non-key dependency**, also called a transitive dependency: a column depends on a column that is not the key. The key decides the crop, and the crop decides the price.

The 3 forms build on each other:

- **1NF**, first normal form: every cell is atomic, and every row has a unique key. A cell with the list `Wheat, Corn` breaks it. Two independent lists in 1 table, such as the crops and the helpers of a patch, form a multi-valued dependency. Every crop must then pair with every helper, so rows multiply. Keep each list in its own table.
- **2NF**: the table is in 1NF, and no column has a partial-key dependency.
- **3NF**: the table is in 2NF, and no column has a non-key dependency. Every column depends on the key, the whole key and nothing but the key.

### Worked example

```sql
SELECT patch FROM crop_list WHERE crop = 'Corn';

UPDATE sale SET price = 6 WHERE id = 1;
SELECT id, crop, price FROM sale WHERE crop = 'Corn';
```

Table `crop_list`:

```text
id | patch      | crop
---+------------+------------
1  | Low Meadow | Corn
2  | Hill Top   | Wheat, Corn
```

Table `sale`:

```text
id | crop  | price
---+-------+------
1  | Corn  | 5
2  | Corn  | 5
3  | Wheat | 3
```

Output of the 2 `SELECT` statements:

```text
patch
----------
Low Meadow

id | crop | price
---+------+------
1  | Corn | 6
2  | Corn | 5
```

### Walk through it

| Form | Rule | What breaks it here | Result |
|---|---|---|---|
| 1NF | 1 value in each cell | Hill Top has `Wheat, Corn` in 1 cell | The test `crop = 'Corn'` misses Hill Top |
| 2NF | No partial-key dependency | A table keyed by patch and day that also holds the patch acres | The acres repeat in every day of a patch |
| 3NF | No non-key dependency | `sale`: the price depends on the crop, not on the sale | The price was changed in 1 row of 2, so Corn has 2 prices |

### Watch out

- 2NF only matters when the key has 2 or more columns. A table with a single-column key that is in 1NF is already in 2NF.
- A table must pass 1NF before 2NF, and 2NF before 3NF.
- The fix for a broken form is to split the table. It is never to leave the repeats and hope nobody forgets a copy.
- Fixing the table does not change the facts. The same questions still get the same answers.
