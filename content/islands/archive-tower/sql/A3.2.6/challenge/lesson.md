# Split the Job Book

The Archive keeps `job_book`, a list of jobs done by the helpers. Each row has an `id`, the `helper`, the `helper_barn` where that helper sleeps, the `task`, the `task_pay` for that task, and the `hours` worked.

2 columns repeat a fact. Every row of 1 helper holds the same barn, and every row of 1 task holds the same pay. A table is in 3NF when every cell holds 1 value, no column depends on part of the key, and no column depends on a non-key column. Each repeated fact needs a table of its own.

For each repeated fact:

1. Make a table named after the key column plus `_info`, such as `patch_info` for the key `patch`. It holds the key column and the fact column, with their original names and types. The key column is the PRIMARY KEY. Declare the columns plainly, as TEXT or INTEGER.
2. Copy each key with its fact into the new table, once.
3. Drop the fact column from `job_book`.

Write the statements for both facts. End each one with a semicolon.
