# Typed Sale Table

Every column of a table holds 1 type of data, and a row only fits if each value has its column's type.

The types you have met are INTEGER, REAL, TEXT, BOOLEAN and DATE.

The Archive stores BOOLEAN as INTEGER and DATE as TEXT, and it tells you when it does. VARCHAR(20) is stored as TEXT, and the size is not checked.

Build the table `sale`:

- `id` is the key.
- `crop` is text.
- `bushels` is a whole number.
- `price` has decimals.
- `sold_on` is a day.

Then add 1 sale: Corn, 12 bushels, price 2.75, day 2026-06-02. The row must fit your types.
