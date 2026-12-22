# Build the Crop Table

A schema is the design of a database, written at 3 levels:

- The conceptual schema holds the ideas: the things and how they relate. Bossy sells crops, and a crop has a name, a price and the days it takes to grow.
- The logical schema turns the ideas into a table design: the tables, their columns, their keys and their links. It is the same for any database program.
- The physical schema is the real table in 1 database, with the exact type of each column.

Here is the logical design of the crop table:

- `id` is the key.
- `name` is text.
- `price` has decimals, such as 2.75.
- `days` is a whole number: the days the crop takes to grow.

Write the `CREATE TABLE` statement that builds the physical table. Each column needs the type that fits its facts.

## Lesson: Database Schemas (A3.2.1)

### Why here

People talk about 1 database in different ways. The owner talks about crops, the designer about tables, and the database program about types. A schema names each way.

### Explain

A **schema** is the design of a database: what it holds and how the data is organized. A schema is written at 3 levels. Each level is an **abstract definition**: it leaves out the detail of the level below.

- The **conceptual schema** holds the ideas, in plain words. It lists the things the database is about, the facts kept about them and how they relate. It has no tables and no types. Example: Bossy sells crops, and a crop has a name, a price and the days it takes to grow.
- The **logical schema** turns the ideas into a design of tables. It lists the tables, their columns, their keys and their links. It names the kind of each fact, such as text or whole number. It is the same for any database program.
- The **physical schema** is the real thing in 1 database program. It gives the exact type of each column. It also holds storage details, such as how the rows are kept on disk. In SQL it is the `CREATE TABLE` statement.

Each level suits a different reader. The owner checks the conceptual schema. The designer builds the logical schema. The database program runs the physical schema.

Levels keep changes small. A move to another database program changes only the physical schema. The same price may be `REAL` in 1 program and `DECIMAL(6,2)` in another. A new fact, such as the soil of a patch, changes all 3 levels.

### Worked example

The 3 levels of 1 table. A line that starts with `--` is a comment: a note for people that the database skips. The first 2 levels are written as comments.

```sql
-- Conceptual: Bossy sells crops. A crop has a name, a price and growing days.
-- Logical: crop (id is the key, name is text, price has decimals,
--          days is a whole number)
CREATE TABLE crop (id INTEGER PRIMARY KEY, name TEXT, price REAL, days INTEGER);
INSERT INTO crop (name, price, days) VALUES ('Corn', 2.75, 12);
SELECT * FROM crop;
```

Output:

```text
id | name | price | days
---+------+-------+-----
1  | Corn | 2.75  | 12
```

### Walk through it

| Level | Question it answers | In the example | Reader |
|---|---|---|---|
| Conceptual | What is this database about? | Crops, with a name, a price and growing days | Owner |
| Logical | Which tables, columns and keys? | Table `crop` with 4 columns and `id` as key | Designer |
| Physical | How does this program store it? | `INTEGER`, `TEXT` and `REAL` in `CREATE TABLE` | Database program |

Only the physical schema holds rows. The `INSERT` and the `SELECT` work on it.

### Watch out

- The 3 levels describe 1 design, not 3 databases. They must agree.
- Do not put types in the conceptual schema. Types belong to the logical and physical levels.
- The logical schema stays the same when the database program changes. The physical schema does not.
- A key is part of the logical schema. The statement that declares it, `PRIMARY KEY`, is physical.
