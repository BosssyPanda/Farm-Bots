# Barn Night Shift

The Archive keeps 1 table, `barn`. It lists each barn with its `id`, `name` and `bushels`.

Tonight's work is 3 jobs. Each job is a transaction: all of its steps happen, or none do. COMMIT keeps a job, and ROLLBACK cancels it.

A transaction keeps 4 promises, called ACID: atomicity (all or nothing), consistency (the data stays right, such as the same total of bushels), isolation (other users see none of the job until it is saved) and durability (a saved job stays saved).

1. Job 1: add a barn named Pond Barn with 15 bushels, taken from barn 1. Keep it.
2. Job 2: move 25 bushels from barn 2 to barn 1. The road is closed, so cancel it.
3. Job 3: move 10 bushels from barn 1 to barn 3. Keep it.

Write the 3 transactions in order, each step ending with a semicolon. After the night, the barns must show the effect of jobs 1 and 3 only.
