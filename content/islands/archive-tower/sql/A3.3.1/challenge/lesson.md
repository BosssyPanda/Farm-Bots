# Season Setup

SQL statements come in 2 groups.

- DDL, data definition language, defines the shape of the database: CREATE TABLE builds a table, ALTER TABLE changes a table, and DROP TABLE removes a table.
- DML, data manipulation language, works with the rows: SELECT reads them, INSERT INTO adds a row, UPDATE changes rows and DELETE removes rows.

The season is starting, and the Archive needs 3 changes:

1. Build a new table `barn`: `id` is the key and `name` is text.
2. Add the barn Red Barn.
3. Add a column `barn_id` to the table `patch`. It is a whole number.

Write 3 statements, each ending with a semicolon. Two of them are DDL, and one is DML.
