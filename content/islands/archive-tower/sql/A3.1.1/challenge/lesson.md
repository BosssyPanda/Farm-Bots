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
