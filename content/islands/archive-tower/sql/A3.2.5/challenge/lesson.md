# One Fact in Every Row

The Archive keeps 3 tables. `crop_list` says what each patch grows, `picking` records each picking by patch and day, and `sale` records each sale with its crop and price.

Two of these tables repeat a fact. In `sale`, the price of a crop sits in every sale of that crop. In `picking`, the acres of a patch sit in every picking row of that patch. When the fact changes, every row that holds it must change.

1. Corn costs 5 now. Change the price in every Corn sale.
2. Creek Bend grew to 20 acres. Change the acres in every Creek Bend picking row.

Write 2 statements, each ending with a semicolon.
