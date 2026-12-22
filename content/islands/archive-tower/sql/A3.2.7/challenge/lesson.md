# Keep Every Copy True

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `patch_name`, `crop` and `bushels`.

`patch_name` in `harvest` is a copy of the name in `patch`. The copy makes reports fast, because they need no JOIN. It also means that every change to a name must reach every copy. Only the name is copied: the acres live in `patch` alone. Copy a fact only when it is read very often and changes rarely.

Patch 4 changes:

1. Patch 4 is now called Pond Edge and has 12 acres.
2. Every harvest of patch 4 keeps a copy of the name. Change it.
3. Patch 4 harvested 30 bushels of Corn. Add the row, with the copy of the name.

Write 3 statements, each ending with a semicolon.
