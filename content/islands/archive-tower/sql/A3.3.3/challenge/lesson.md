# Season Cleanup

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

The season is over, and the books need 3 changes:

1. Add a new patch named Reed Bank with 9 acres. Leave out the id: the table makes the next one itself.
2. Double the bushels of every Pumpkin harvest.
3. Delete every Wheat harvest.

An index is a sorted list that finds rows fast. Each INSERT, UPDATE or DELETE on an indexed column must change the index too, so it is slower. After many changes, the index may need to be rebuilt to stay quick.

Write 3 statements, each ending with a semicolon. Without a WHERE line, UPDATE and DELETE change every row.
