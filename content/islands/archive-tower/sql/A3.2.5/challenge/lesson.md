# 1 Fact in Every Row

The Archive keeps 3 tables. `crop_list` says what each patch grows, `picking` records each picking by patch and day, and `sale` records each sale with its crop and price.

2 of these tables repeat a fact. In `sale`, the price of a crop sits in every sale of that crop. In `picking`, the acres of a patch sit in every picking row of that patch. When the fact changes, every row that holds it must change.

Repeated facts cause missing data too. A new crop with no sale cannot be saved with its price. Deleting the last sale of a crop deletes its price.

Normalisation splits a table so each fact is stored once. It has levels, and each level adds a rule:

- **1NF**: every cell is atomic, so it holds 1 value. Every row also has a unique key.
- A **functional dependency** means 1 column decides another: crop decides price.
- **2NF**: no partial dependency. A column must not depend on only part of a key. In `picking`, the key is patch and day, but the acres depend on the patch alone.
- **3NF**: no transitive dependency. A column must not depend on the key through a non-key column. In `sale`, the price depends on the key only through the crop.

1. Corn costs 5 now. Change the price in every Corn sale.
2. Creek Bend grew to 20 acres. Change the acres in every Creek Bend picking row.

Write 2 statements, each ending with a semicolon.
