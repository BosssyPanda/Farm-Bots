# Barn Night Shift

The Archive keeps 1 table, `barn`. It lists each barn with its `id`, `name` and `bushels`.

Tonight's work is 3 jobs. Each job is a transaction: all of its steps happen, or none do. COMMIT keeps a job, and ROLLBACK cancels it.

A transaction keeps 4 promises, called ACID: atomicity (all or nothing), consistency (the data stays right, such as the same total of bushels), isolation (other users see none of the job until it is saved) and durability (a saved job stays saved).

1. Job 1: add a barn named Pond Barn with 15 bushels, taken from barn 1. Keep it.
2. Job 2: move 25 bushels from barn 2 to barn 1. The road is closed, so cancel it.
3. Job 3: move 10 bushels from barn 1 to barn 3. Keep it.

Write the 3 transactions in order, each step ending with a semicolon. After the night, the barns must show the effect of jobs 1 and 3 only.

## Lesson: Transactions and ACID (A3.3.6)

### Why here

Moving bushels from 1 barn to another takes 2 steps. If the job stops after step 1, bushels vanish. A transaction makes sure the Archive never rests half-done.

### Explain

A **transaction** is a group of steps that counts as 1 job. It protects **data integrity**: the data stays correct, even when something fails or many users work at once.

**Transaction control language**, TCL, has 3 commands:

- `BEGIN TRANSACTION` starts the job. `BEGIN` alone also works.
- `COMMIT` ends the job and saves every step.
- `ROLLBACK` ends the job and undoes every step.

A good transaction keeps 4 promises, called **ACID**:

- **Atomicity**: all the steps happen, or none do. There is no half-done job.
- **Consistency**: the data follows all its rules before and after the job. When bushels move, the total stays the same.
- **Isolation**: other users see none of the job's changes until it is committed. 2 jobs at the same time cannot trip over each other.
- **Durability**: once committed, the change stays saved, even if the power goes off a moment later.

If the system fails before `COMMIT`, the database undoes the steps. After `COMMIT`, the change is safe.

### Worked example

Table `barn`:

```text
id | name      | bushels
---+-----------+--------
1  | Red Barn  | 50
2  | Old Barn  | 20
3  | Pond Barn | 30
```

Both jobs move 30 bushels from barn 1 to barn 2. The first job is cancelled. The second is kept.

```sql
BEGIN TRANSACTION;
UPDATE barn SET bushels = bushels - 30 WHERE id = 1;
UPDATE barn SET bushels = bushels + 30 WHERE id = 2;
ROLLBACK;
SELECT id, bushels FROM barn;

BEGIN TRANSACTION;
UPDATE barn SET bushels = bushels - 30 WHERE id = 1;
UPDATE barn SET bushels = bushels + 30 WHERE id = 2;
COMMIT;
SELECT id, bushels FROM barn;
SELECT SUM(bushels) AS total FROM barn;
```

Output of the 3 SELECT statements:

```text
id | bushels
---+--------
1  | 50
2  | 20
3  | 30

id | bushels
---+--------
1  | 20
2  | 50
3  | 30

total
-----
100
```

### Walk through it

| Moment | Barn 1 | Barn 2 | What it shows |
|---|---|---|---|
| Start | 50 | 20 | The total is 100 |
| After the steps, before `ROLLBACK` | 20 | 50 | Visible only inside the job: isolation |
| After `ROLLBACK` | 50 | 20 | Atomicity: nothing changed |
| After the 2nd job's `COMMIT` | 20 | 50 | Both steps saved, and durable |
| `SUM` | | | 100 again: consistency |

### Watch out

- Every `BEGIN` must end with `COMMIT` or `ROLLBACK`. An open job holds its changes back.
- `COMMIT` cannot be undone. Check the steps before you commit.
- The 2 steps must go in 1 transaction. In 2 transactions, a failure between them loses the bushels.
- Isolation is about other users. 1 user always sees their own changes inside the job.
