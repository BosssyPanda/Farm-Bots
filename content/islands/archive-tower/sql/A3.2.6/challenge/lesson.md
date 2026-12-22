# Split the Job Book

The Archive keeps `job_book`, a list of jobs done by the helpers. Each row has an `id`, the `helper`, the `helper_barn` where that helper sleeps, the `task`, the `task_pay` for that task, and the `hours` worked.

2 columns repeat a fact. Every row of 1 helper holds the same barn, and every row of 1 task holds the same pay. A table is in 3NF when every cell holds 1 value, no column depends on part of the key, and no column depends on a non-key column. Each repeated fact needs a table of its own.

For each repeated fact:

1. Make a table named after the key column plus `_info`, such as `patch_info` for the key `patch`. It holds the key column and the fact column, with their original names and types. The key column is the PRIMARY KEY. Declare the columns plainly, as TEXT or INTEGER.
2. Copy each key with its fact into the new table, once.
3. Drop the fact column from `job_book`.

Write the statements for both facts. End each one with a semicolon.

## Lesson: Normalising to 3NF (A3.2.6)

### Why here

Knowing the rules of 3NF is not enough. A designer takes a real, messy list of facts and builds tables that follow them. The method is the same for every scenario.

### Explain

A database is in **third normal form**, 3NF, when it follows 3 rules. Every cell holds 1 value. No column depends on part of a key. No column depends on a non-key column. To build such a database, follow these steps:

1. Write every fact of the scenario in 1 flat table.
2. Choose a key, and make each cell atomic. That gives 1NF.
3. Move each column that depends on part of a composite key to its own table, keyed by that part. That gives 2NF.
4. Move each column that depends on a non-key column to its own table, keyed by that column. That gives 3NF.
5. Join the new tables with foreign keys, and check that a JOIN gives back the original facts.

The same steps work in any scenario. Each fact that repeats gets its own table:

| Scenario | Tables after the split |
|---|---|
| Library management | member, book, loan |
| Hospital management | patient, doctor, appointment |
| E-commerce platform | customer, product, order, order line |
| School management | student, course, enrolment |
| Employee management | employee, department |
| Inventory management | item, supplier, stock |
| Police crime reporting | officer, crime, report |

### Worked example

A library keeps 1 flat table, `loan_book`. A member's name repeats for each loan, and a book's title and author repeat for each loan of that book. The key is `loan_id`. The names depend on `member_id`, and the title and author depend on `book_id`.

```text
loan_id | member_id | member_name | book_id | title | author
--------+-----------+-------------+---------+-------+--------
1       | 1         | Ana         | 1       | Dune  | Herbert
2       | 1         | Ana         | 2       | Emma  | Austen
3       | 2         | Ben         | 1       | Dune  | Herbert
```

`INSERT INTO ... SELECT` copies rows from the old table into a new table.

```sql
CREATE TABLE member (member_id INTEGER PRIMARY KEY, member_name TEXT);
CREATE TABLE book (book_id INTEGER PRIMARY KEY, title TEXT, author TEXT);
CREATE TABLE loan (loan_id INTEGER PRIMARY KEY,
  member_id INTEGER REFERENCES member(member_id),
  book_id INTEGER REFERENCES book(book_id));

INSERT INTO member SELECT DISTINCT member_id, member_name FROM loan_book;
INSERT INTO book SELECT DISTINCT book_id, title, author FROM loan_book;
INSERT INTO loan SELECT loan_id, member_id, book_id FROM loan_book;

SELECT loan.loan_id, member.member_name, book.title, book.author
FROM loan
JOIN member ON loan.member_id = member.member_id
JOIN book ON loan.book_id = book.book_id
ORDER BY loan.loan_id;
```

The last query gives back the 3 loans of the flat table:

```text
loan_id | member_name | title | author
--------+-------------+-------+--------
1       | Ana         | Dune  | Herbert
2       | Ana         | Emma  | Austen
3       | Ben         | Dune  | Herbert
```

### Walk through it

| Step | In the library |
|---|---|
| 1 and 2 | `loan_book` holds every fact, and `loan_id` is the key |
| 3 | Nothing moves, because the key has only 1 column |
| 4 | `member_name` moves to `member`. `title` and `author` move to `book` |
| 5 | `loan` keeps 2 foreign keys, and the JOIN rebuilds the 3 rows |

Dune and Herbert are now stored once, and Ana's name too. The old table can be dropped.

### Watch out

- Copy each key with `DISTINCT`, or the new table gets repeats and the key refuses them.
- Build the tables that are pointed at first, and fill them before `loan`.
- Check the JOIN before you drop the old table. The output must match the old facts.
- Do not split further than the rules ask. Every extra table costs a JOIN.
