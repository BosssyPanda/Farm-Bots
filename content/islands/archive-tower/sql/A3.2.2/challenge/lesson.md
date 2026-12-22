# Who Worked Where

An entity relationship diagram, or ER diagram, shows a database as a picture:

- An entity is a kind of thing the farm keeps facts about. Each entity is 1 box and 1 table.
- An attribute is 1 fact about an entity. Each attribute is 1 column.
- A relationship is a line between 2 boxes.
- The cardinality of a relationship says how many rows match on each side: one-to-one, one-to-many or many-to-many.
- The modality of a relationship says whether a link must exist: mandatory or optional. Every shift must have a patch, so seen from shift, the link is mandatory. A patch may have no shift yet, so seen from patch, the link is optional.

The Archive keeps 3 tables. `patch` lists the patches, and `helper` lists Bossy's helpers. Many helpers work on many patches, so a third table, `shift`, links them: each row of `shift` is 1 helper on 1 patch on 1 day. A table like this is a link table, and it holds a foreign key for each side.

Write a query that shows each patch name with the name of each helper who worked on it. 1 row for each shift.

## Lesson: Entity Relationship Diagrams (A3.2.2)

### Why here

A database is easier to build right when it is drawn first. An ER diagram shows what the Archive must keep and how the parts connect, before any table exists.

### Explain

An **entity relationship diagram**, or ERD, is a picture of a database design. It matters because the owner and the designer can check the plan together on 1 page. Missing links and repeated facts show up in the picture, where fixing them is cheap. Each application needs its own diagram, because each keeps different things.

The parts of an ERD:

- An **entity** is a kind of thing the farm keeps facts about. It is drawn as a box and becomes a table.
- An **attribute** is 1 fact about an entity. It becomes a column.
- A **relationship** is a line between 2 entities. It becomes a foreign key.

Each relationship has 2 labels.

**Cardinality** says how many rows on 1 side match a row on the other side:

- **One-to-one**: 1 patch has 1 soil report, and 1 report belongs to 1 patch.
- **One-to-many**: 1 helper has many shifts, but a shift has 1 helper.
- **Many-to-many**: a patch has many helpers, and a helper works on many patches.

A many-to-many relationship cannot be stored directly. A **link table** sits between the 2 entities and holds 1 foreign key for each side. It turns 1 many-to-many line into 2 one-to-many lines.

**Modality** says whether the link must exist. It is mandatory or optional. A shift must have a patch, so the link is mandatory from the shift. A new patch may have no shifts yet, so the link is optional from the patch.

```text
+-------+ 1      many +-------+ many      1 +--------+
| patch |------------| shift |------------| helper |
+-------+            +-------+            +--------+
```

To construct an ERD, follow 5 steps. List the entities. List the attributes of each. Choose a key for each. Draw the lines. Label cardinality and modality.

### Worked example

```sql
SELECT helper.name AS helper, patch.name AS patch, shift.day
FROM shift
JOIN helper ON shift.helper_id = helper.id
JOIN patch ON shift.patch_id = patch.id
ORDER BY helper.name, shift.day;
```

The patches are 1 Low Meadow, 2 Hill Top and 3 Mill Corner. The helpers are 1 Pip and 2 Juno. Table `shift`:

```text
helper_id | patch_id | day
----------+----------+----
1         | 1        | 4
1         | 2        | 9
2         | 2        | 9
2         | 1        | 11
```

`ORDER BY helper.name, shift.day` sorts by helper first, then by day. Output:

```text
helper | patch      | day
-------+------------+----
Juno   | Hill Top   | 9
Juno   | Low Meadow | 11
Pip    | Low Meadow | 4
Pip    | Hill Top   | 9
```

### Walk through it

| Fact in the output | Relationship it shows |
|---|---|
| Pip appears 2 times, Juno 2 times | One-to-many: each helper has many shifts |
| Hill Top appears with Juno and with Pip | A patch has many helpers |
| Pip works on 2 patches, Juno on 2 | A helper has many patches, so the whole link is many-to-many |
| Mill Corner never appears | Modality: a patch can exist with no shifts, so the link is optional from the patch |

The 2 foreign keys of `shift` are what make the diagram real.

### Watch out

- Do not draw a many-to-many line and stop. Add the link table, or the tables cannot hold the facts.
- Cardinality is read in both directions. Check each side before you label the line.
- Modality is not cardinality. Cardinality counts rows. Modality asks if a row must exist.
- Every entity needs a key, or its rows cannot be told apart.
