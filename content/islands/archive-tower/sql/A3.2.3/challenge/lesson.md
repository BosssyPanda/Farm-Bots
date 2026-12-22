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

## Lesson: Data Types in Relational Tables (A3.2.3)

### Why here

Every fact has a kind: a count, a price, a name, a day. The Archive needs to know the kind of each column, or sums, sorting and checks go wrong.

### Explain

A **data type** says what kind of value a column holds. You write it after the column name. The IB asks you to **outline** (give the main points of) the types:

- `INTEGER`: whole numbers, such as 12.
- `REAL` or `DECIMAL(6,2)`: numbers with decimals, such as 2.75. `(6,2)` allows 6 digits in all, with 2 after the point.
- `TEXT` or `VARCHAR(20)`: words, up to 20 characters.
- `BOOLEAN`: true or false.
- `DATE`: a day, such as 2026-06-02.

The Archive stores `DECIMAL` as `REAL`, `VARCHAR` as `TEXT` and `DATE` as `TEXT`. It stores `BOOLEAN` as `INTEGER`, with 1 for true and 0 for false. It tells you when it does this.

**Type consistency** means every value in a column has the type of that column. Then the database can compare, sort and add the values in 1 way. A column of mixed types would break these jobs.

Choosing the wrong type has effects:

- **A refused row**: the Archive will not store a word in a `REAL` column.
- **A wrong sum**: a whole-number type drops decimals, so 13 / 5 gives 2, not 2.6. A price column of `INTEGER` cannot hold cents. The Archive refuses 2.75, and other programs may round it.
- **A wrong order**: numbers stored as `TEXT` sort like words, letter by letter. The text `100` comes before `9`.
- **Lost meaning**: dates typed as free text may be written in many styles, and they cannot be sorted by day.

Other programs may quietly convert a wrong value. The mistake hides until a wrong answer shows up.

### Worked example

The table uses the types the Archive stores. The first query shares 13 bushels between 5 stalls and finds the total price.

```sql
CREATE TABLE sale (id INTEGER PRIMARY KEY, crop TEXT, bushels INTEGER,
  price REAL, paid INTEGER, sold_on TEXT);
INSERT INTO sale (crop, bushels, price, paid, sold_on)
VALUES ('Corn', 13, 2.75, 1, '2026-06-02');
SELECT crop, bushels / 5 AS per_stall, price * bushels AS total FROM sale;

INSERT INTO sale (crop, bushels, price, paid, sold_on)
VALUES ('Corn', 13, 'two', 1, '2026-06-02');

CREATE TABLE load_text (bushels TEXT);
CREATE TABLE load_int (bushels INTEGER);
INSERT INTO load_text (bushels) VALUES ('9'), ('40'), ('100');
INSERT INTO load_int (bushels) VALUES (9), (40), (100);
SELECT bushels FROM load_text ORDER BY bushels;
SELECT bushels FROM load_int ORDER BY bushels;
```

Output:

```text
crop | per_stall | total
-----+-----------+------
Corn | 2         | 35.75

sale.price holds REAL values, and TEXT does not fit.

bushels
-------
100
40
9

bushels
-------
9
40
100
```

### Walk through it

| Part | Type | Effect |
|---|---|---|
| `price` 2.75 | REAL | The total 2.75 times 13 is 35.75 |
| `bushels` 13 | INTEGER | 13 / 5 drops the part after the point, so 2 |
| `paid` 1 | BOOLEAN stored as INTEGER | 1 means true |
| `sold_on` | DATE stored as TEXT | The year comes first, so the days sort in order |
| `'two'` in `price` | TEXT in a REAL column | Row refused |
| `load_text` | TEXT | Sorted as words, so 100 comes first |

### Watch out

- Choose the type from what you do with the value. Add it up or sort it by size, and it needs a number type.
- Write a date as year, month, day. Then sorting the text also sorts the days.
- Quotes make text. `'13'` is text, and `13` is a number.
- The size in `VARCHAR(20)` is not checked by the Archive, but other programs may refuse longer text.
