# Views on Views

The Archive keeps 2 tables. `patch` lists each patch with its `id`, `name` and `acres`. `harvest` lists each harvest with its `patch_id`, `crop`, `day` and `bushels`.

Reports always need the patch name next to the harvest, which means a JOIN every time. A view saves that JOIN once, and everyone reads it like a table. A view can even be read by another view.

A normal view is a virtual view: it stores the query, not the rows. A materialized view, or snapshot, stores a copy of the rows. It reads fast but can be out of date until it is refreshed, which means copied again from the tables.

A view keeps every report using the same query, so results stay consistent. If a table is reshaped, the view can be rewritten and the reports that read it keep working. That is data independence. A view can be read only, or sometimes updatable, which means you can change rows through it.

1. Save the view `harvest_report`. It shows, for each harvest, the patch name, the crop and the bushels, with the columns `name`, `crop` and `bushels`.
2. Save the view `patch_total`, built on `harvest_report`, not on the 2 tables. It shows each patch with its total bushels, with the columns `patch_name` and `total`.

Write 2 statements, each ending with a semicolon.
