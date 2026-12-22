# Who Worked Where

An entity relationship diagram, or ER diagram, shows a database as a picture:

- An entity is a kind of thing the farm keeps facts about. Each entity is 1 box and 1 table.
- An attribute is 1 fact about an entity. Each attribute is 1 column.
- A relationship is a line between 2 boxes.
- The cardinality of a relationship says how many rows match on each side: one-to-one, one-to-many or many-to-many.
- The modality of a relationship says whether a link must exist: mandatory or optional. Every shift must have a patch, so seen from shift, the link is mandatory. A patch may have no shift yet, so seen from patch, the link is optional.

The Archive keeps 3 tables. `patch` lists the patches, and `helper` lists Bossy's helpers. Many helpers work on many patches, so a third table, `shift`, links them: each row of `shift` is 1 helper on 1 patch on 1 day. A table like this is a link table, and it holds a foreign key for each side.

Write a query that shows each patch name with the name of each helper who worked on it. 1 row for each shift.
