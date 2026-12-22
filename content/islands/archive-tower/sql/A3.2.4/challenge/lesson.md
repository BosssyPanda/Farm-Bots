# Helpers and Shifts

A primary key names each row of a table, and its value is different in every row. A foreign key is a column that holds the primary key of a row in another table. That is how tables are linked. The Archive refuses a row whose foreign key points at a row that does not exist, so the table that is pointed at always comes first.

A helper works on many patches, and a patch has many helpers. A link table, `shift`, links them: each row is 1 helper on 1 patch on 1 day, so `shift` holds 2 foreign keys.

A **composite key** joins 2 or more columns into 1 primary key. A **concatenated key** is another name for it. A link table can use its foreign keys as its key. Here `shift` has its own `id`, but `helper_id`, `patch_id` and `day` together would also find exactly 1 row: `PRIMARY KEY (helper_id, patch_id, day)`.

Build 2 new tables and add 2 rows:

1. `helper`: `id` is the key, `name` is text.
2. `shift`: `id` is the key, `helper_id` points at `helper.id`, `patch_id` points at `patch.id`, and `day` is a whole number.
3. Add the helper Pip.
4. Add a shift of Pip (helper 1) on patch 2 on day 14.

The table `patch` is already in the Archive. Write the statements in an order that the keys allow, each ending with a semicolon.

## Lesson: Tables Linked by Keys (A3.2.4)

### Why here

A plan on paper does nothing until it becomes real tables. The keys you declare are what link the tables, and they stop wrong rows from getting in.

### Explain

Keys are declared when the table is built with `CREATE TABLE`:

- A **primary key** names each row. No 2 rows share its value. Write `id INTEGER PRIMARY KEY`.
- A **foreign key** is a column that holds the primary key of a row in another table. Write `REFERENCES patch(id)` after it. Its values may repeat: many shifts can point at 1 patch.
- A **composite key** is a primary key made of 2 or more columns. Each column alone may repeat. The combination may not. Write `PRIMARY KEY (helper_id, patch_id, day)`.
- A **concatenated key** is another name for a composite key: the columns are joined into 1 key.

Keys give the relationships between tables. The foreign key sits on the "many" side. A shift points at its helper and its patch, so 1 helper can have many shifts.

A **link table** holds 2 foreign keys, 1 for each side of a many-to-many relationship. A helper works on many patches, and a patch has many helpers. Its own key can be these 2 foreign keys plus the day, because the same pair may meet again.

Build the tables that are pointed at first, and fill them first. A foreign key can only point at a row that exists.

Well-defined tables protect data integrity:

- The primary key stops the same row from being stored twice.
- The foreign key stops a row from pointing at something that is not there.
- The column types refuse values of the wrong kind.

The database checks these rules on every change, so no program or person has to remember them.

### Worked example

```sql
CREATE TABLE helper (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE patch (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE shift (
  helper_id INTEGER REFERENCES helper(id),
  patch_id INTEGER REFERENCES patch(id),
  day INTEGER,
  PRIMARY KEY (helper_id, patch_id, day)
);
INSERT INTO helper (name) VALUES ('Pip');
INSERT INTO patch (name) VALUES ('Hill Top');
INSERT INTO shift (helper_id, patch_id, day) VALUES (1, 1, 14);
INSERT INTO shift (helper_id, patch_id, day) VALUES (1, 1, 15);
INSERT INTO shift (helper_id, patch_id, day) VALUES (1, 1, 14);
INSERT INTO shift (helper_id, patch_id, day) VALUES (1, 7, 16);
SELECT * FROM shift;
```

The 3rd and 4th `INSERT INTO shift` lines are refused:

```text
shift.helper_id, shift.patch_id, shift.day must be different for every row, and this value is already used.

That row points at a row in another table that does not exist.
```

The final SELECT:

```text
helper_id | patch_id | day
----------+----------+----
1         | 1        | 14
1         | 1        | 15
```

### Walk through it

| Statement | Result | Why |
|---|---|---|
| Shift (1, 1, 14) | Stored | Helper 1 and patch 1 exist |
| Shift (1, 1, 15) | Stored | Same helper and patch, but a new day, so the combination is new |
| Shift (1, 1, 14) again | Refused | The composite key would repeat |
| Shift (1, 7, 16) | Refused | There is no patch 7 |

Removing patch 1 while its shifts exist is refused too, so no shift is left without a patch.

### Watch out

- Order matters. Build and fill `helper` and `patch` before `shift`.
- A foreign key column and the key it points at should have the same type.
- A composite key counts the combination, not each column. Here 1, 1, 15 is allowed because the day differs.
- A refusal means the key is doing its job. Read the message, then fix the row.
