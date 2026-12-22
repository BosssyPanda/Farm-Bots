# Patch Averages

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

The foreman wants 1 row for each patch that had a harvest. Each row shows the patch name, the number of harvests of that patch, and the average bushels of those harvests. The patch with the best average comes first.

Aggregate functions such as COUNT and AVG turn the many rows of a patch into 1 value. GROUP BY says which rows belong together.
