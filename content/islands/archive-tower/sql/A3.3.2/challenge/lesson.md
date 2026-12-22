# Corn Report

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

A harvest does not hold a patch name. It holds the patch's `id` in the column `patch_id`. A JOIN uses that match to put each harvest next to its patch.

Patterns and tests go after WHERE:

- `LIKE` finds a pattern. `%` stands for any letters, or none. `LIKE 'C%'` finds every crop that starts with C.
- `AND` keeps rows that fit both tests. `OR` keeps rows that fit either test. `NOT` flips a test.
- `BETWEEN 5 AND 10` keeps the numbers 5 to 10, ends included.

`HAVING` keeps whole groups after `GROUP BY`. `WHERE` keeps rows before grouping. `COUNT(*)` counts the rows of a group, so `HAVING COUNT(*) > 1` keeps crops with 2 harvests or more. `ASC` sorts the smallest first, and `DESC` the biggest first.

Write a query that shows each Corn harvest with its patch name and its bushels. The biggest harvest comes first.
