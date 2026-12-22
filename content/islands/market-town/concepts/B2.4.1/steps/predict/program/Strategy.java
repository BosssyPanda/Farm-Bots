// Big O notation names how the steps grow as n grows. It keeps the fastest-growing part
// and drops constant multipliers. The worst case is the most steps the code can take.
// log n is about how many times n can be halved before it reaches 1.
// This loop halves items on each turn, so its work grows as O(log n).
int items = 20;
int steps = 0;
while (items > 0) {
    steps = steps + 1;
    items = items / 2;
}
drone.watch("steps", steps);
