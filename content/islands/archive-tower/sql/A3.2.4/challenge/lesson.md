# Helpers and Shifts

A primary key names each row of a table, and its value is different in every row. A foreign key is a column that holds the primary key of a row in another table. That is how tables are linked. The Archive refuses a row whose foreign key points at a row that does not exist, so the table that is pointed at always comes first.

A helper works on many patches, and a patch has many helpers. A link table, `shift`, links them: each row is 1 helper on 1 patch on 1 day, so `shift` holds 2 foreign keys.

A **composite key** joins 2 or more columns into 1 primary key. A **concatenated key** is another name for it. A link table can use its foreign keys as its key. Here `shift` has its own `id`, but `helper_id`, `patch_id` and `day` together would also find exactly 1 row: `PRIMARY KEY (helper_id, patch_id, day)`.

Build 2 new tables and add 2 rows:

1. `helper`: `id` is the key, `name` is text.
2. `shift`: `id` is the key, `helper_id` points at `helper.id`, `patch_id` points at `patch.id`, and `day` is a whole number.
3. Add the helper Pip.
4. Add a shift of Pip (helper 1) on patch 2 on day 14.

The table `patch` is already in the Archive. Write the statements in an order that the keys allow, each ending with a semicolon.
