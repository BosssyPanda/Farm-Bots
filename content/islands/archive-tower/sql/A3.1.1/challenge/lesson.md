# Record and Rename

A relational database keeps its facts in tables, and the tables link to each other. The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

The column `patch_id` is a foreign key: it holds the `id` of a patch. The Archive refuses a harvest whose `patch_id` points at a patch that is not there.

Write 2 statements, each ending with a semicolon:

1. Add a Corn harvest on day 12 with 40 bushels. It belongs to patch 2.
2. Rename the patch Low Meadow to Fern Hollow. Pick the patch by its name.

The name of a patch is stored once, in the patch table, so renaming it takes 1 UPDATE and 1 row. Every harvest of that patch shows the new name through its link.

Why a relational database? Each fact is stored once, the Archive keeps the links true, and 1 query can read both tables. The price: every row of a table has the same columns, the tables must be planned first, and photos or long free text do not fit a table well.
