# Build the Crop Table

A schema is the design of a database, written at 3 levels:

- The conceptual schema holds only the ideas. Bossy sells crops, and a crop has a name, a price and the days it takes to grow.
- The logical schema turns the ideas into a table design: the tables, their columns and their keys, with no types yet.
- The physical schema is the real table in 1 database, with a type for each column.

Here is the logical design of the crop table:

- `id` is the key.
- `name` is text.
- `price` has decimals, such as 2.75.
- `days` is a whole number: the days the crop takes to grow.

Write the `CREATE TABLE` statement that builds the physical table. Each column needs the type that fits its facts.
