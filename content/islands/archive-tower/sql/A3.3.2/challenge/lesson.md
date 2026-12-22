# Corn Report

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

A harvest does not hold a patch name. It holds the patch's `id` in the column `patch_id`. A JOIN uses that match to put each harvest next to its patch.

Write a query that shows each Corn harvest with its patch name and its bushels. The biggest harvest comes first.
