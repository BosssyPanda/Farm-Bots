# Season Cleanup

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

The season is over, and the books need 3 changes:

1. Add a new patch named Reed Bank with 9 acres. Leave out the id: the table makes the next one itself.
2. Double the bushels of every Pumpkin harvest.
3. Delete every Wheat harvest.

Write 3 statements, each ending with a semicolon. UPDATE and DELETE always need a WHERE line, or they change every row.
