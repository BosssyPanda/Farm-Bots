# Patch Report

A relational database keeps its facts in tables, and the tables link to each other. The Archive keeps 2 tables here. `patch` has 1 row for each patch, with the columns `id`, `name` and `acres`. `harvest` has 1 row for each harvest, with the columns `id`, `patch_id`, `crop`, `day` and `bushels`.

The column `id` is the primary key of `patch`: no 2 patches share a value, so an id finds exactly 1 row. The column `patch_id` is a foreign key: it holds the `id` of a patch, and that is the link between a harvest and its patch.

Write a query that lists the crop, the day and the bushels of every harvest from patch 2. Use 3 lines:

- `SELECT` names the columns to show.
- `FROM` names the table to read.
- `WHERE` keeps only the rows that fit.

Why a relational database? Each fact is stored once, so a new name changes 1 row. The Archive keeps the links true, and 1 query can read both tables. The price: every row of a table has the same columns, and the tables must be planned first. Photos and long free text do not fit a table well.
