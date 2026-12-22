# Patch Report

A relational database keeps its facts in tables, and the tables link to each other. The Archive keeps 2 tables here. `patch` has 1 row for each patch, with the columns `id`, `name` and `acres`. `harvest` has 1 row for each harvest, with the columns `id`, `patch_id`, `crop`, `day` and `bushels`.

The column `id` is the primary key of `patch`: no 2 patches share a value, so an id finds exactly 1 row.

A **composite key** is a primary key made of 2 or more columns. Together they find exactly 1 row. For example, a table with 1 row for each crop on each patch can use `patch_id` and `crop` together as its key.

The column `patch_id` is a foreign key: it holds the `id` of a patch, and that is the link between a harvest and its patch.

Write a query that lists the crop, the day and the bushels of every harvest from patch 2. Use 3 lines:

- `SELECT` names the columns to show.
- `FROM` names the table to read.
- `WHERE` keeps only the rows that fit.

Why a relational database? Each fact is stored once, so a new name changes 1 row. The Archive keeps the links true, and 1 query can read both tables. Many people can use the database at once without clashes: that is concurrency control. Keys and rules keep the data correct: that is data integrity. Permissions let each person see only the tables they may use: that is security. A database can grow to very many rows: that is scalability. Many people use SQL, so help and tools are close at hand: that is community support.

The price: every row of a table has the same columns, and the tables must be planned first. Photos and long free text do not fit a table well. Very big data can be slow to spread over many computers. Data in levels, such as a family tree, is awkward in tables: that is hierarchical data. Objects in code must be flattened into rows, which is awkward too: that is the object-relational impedance mismatch.

## Lesson: Relational Databases (A3.1.1)

### Why here

The Archive keeps every record of the farm. Before asking it questions, learn how it stores facts, why that suits the farm, and where it struggles.

### Explain

A **database** is a place that keeps facts so a program can find them again. A **relational database** keeps its facts in **tables**.

A table is a grid. This table is `patch`:

```text
id | name       | acres
---+------------+------
1  | Low Meadow | 10
2  | Hill Top   | 14
```

Each **row** is 1 record, such as 1 patch. Each **column** holds 1 kind of fact, such as the name.

Keys:

- A **primary key** is a column whose value differs in every row, so it names the row. In `patch`, `id` is the key: id 2 always means Hill Top.
- A **foreign key** is a column that holds the primary key of a row in another table. In `harvest` below, that is `patch_id`. Harvests 2 and 3 both point at patch 2.
- A **relationship** is the link a foreign key makes: 1 patch has many harvests.
- A **composite key** is a primary key made of 2 or more columns. Together they find 1 row. For example, `patch_id` and `crop` could be the key of `harvest`.

```text
id | patch_id | crop  | bushels
---+----------+-------+--------
1  | 1        | Corn  | 40
2  | 2        | Wheat | 25
3  | 2        | Corn  | 31
```

Benefits:

- **Data retrieval**: 1 query can read facts from several tables. A query is a question written in SQL, the language of databases.
- **Reduced duplication and redundancy**: redundancy is a fact stored again. Each fact is stored once, so a new name changes 1 row.
- **Data consistency**: every reader sees the same fact, because it lives in 1 place.
- **Data integrity**: keys and rules refuse wrong data.
- **Concurrency control**: many users work at the same time without clashes.
- **Reliable transaction processing**: a transaction is a job of several steps. It happens fully or not at all.
- **Security features**: permissions let each user see only some tables.
- **Scalability**: it can grow to many rows and users.
- **Community support**: many people know SQL, so help is close.

Limitations:

- **Rigid schema**: the schema is the design of the tables. Changing it later costs work.
- **Design complexity**: tables, keys and links must be planned first.
- **Unstructured data**: photos, sound and long free text do not fit in cells.
- **Hierarchical data**: levels, such as a family tree, need extra links.
- **Object-relational impedance mismatch**: a Java object can hold other objects, but a row is flat. Converting costs effort.
- **Big data scalability issues**: with huge data on many computers, combining tables gets slow.

### Worked example

A query has 3 lines. `SELECT` picks the columns to show. `FROM` names the table. `WHERE` keeps only the rows that fit.

```sql
SELECT name, acres
FROM patch
WHERE id = 2;

SELECT crop, bushels
FROM harvest
WHERE patch_id = 2;
```

Output:

```text
name     | acres
---------+------
Hill Top | 14

crop  | bushels
------+--------
Wheat | 25
Corn  | 31
```

### Walk through it

| Part | What happens | Idea |
|---|---|---|
| `id` of patch | Names each patch | Primary key |
| `patch_id` of harvest | Finds the harvests of patch 2 | Foreign key, relationship |
| A harvest for patch 9 | No patch 9 exists: refused | Data integrity |

### Watch out

- A foreign key can only point at a row that exists. Add the row that is pointed at first.
- Store each fact once. Copies bring the duplication back.
- Relational is not always best. Photos and family trees may suit another type.
