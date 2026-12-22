# Count the Steps

The market grows every season, and Bossy wants to know which jobs will still be quick with a million items. The farm calls your 3 methods with n from 1 to 1,000,000. Each returns the exact worst-case number of checks (the most checks the code can make) that piece of code makes for n items.

- scanChecks: one loop looks at every price once. scanChecks(5) is 5.
  `for (int i = 0; i < n; i++) { /* check price i */ }`
- halvingChecks: a halving search on n sorted prices. halvingChecks(1) is 1, halvingChecks(7) is 3, halvingChecks(8) is 4.
  `while (items > 0) { /* check once */ items = items / 2; }` with items starting at n.
- pairChecks: compare every stall with every other stall once. pairChecks(1) is 0 and pairChecks(4) is 6.
  `for (i = 0; i < n; i++) { for (j = i + 1; j < n; j++) { /* compare i and j */ } }`

n goes up to a million, so running the loops to count them is far too slow for pairs. Work out a formula. The pair answer can pass 400 billion, which does not fit in an int, so use long. The code you start with returns 0 for every n.

## Lesson: How work grows: Big O (B2.4.1)

### Why here

A stall with 20 items can use any method. A market with a million items cannot. Bossy picks the method by how its work grows, not by a stopwatch.

### Explain

A stopwatch depends on the machine. Instead, **count the steps**: how many times the busiest line runs, as a formula in n, the number of items.

**Big O notation** describes how that count grows when n grows. 2 rules turn a formula into Big O:

- Keep only the fastest-growing part. In n * n + 5 * n + 9, the n * n part wins for large n.
- Drop constant multipliers. 3 * n and n grow the same way.

These classes come up most. Steps are counted for 3 sizes of n.

| Class | Name | n = 10 | n = 100 | n = 1000 |
|---|---|---|---|---|
| O(1) | constant | 1 | 1 | 1 |
| O(log n) | logarithmic | about 4 | about 7 | about 10 |
| O(n) | linear | 10 | 100 | 1000 |
| O(n squared) | quadratic | 100 | 10,000 | 1,000,000 |

An algorithm also has a **space** cost: the extra memory it needs. Time is how long it runs; space is how much extra memory it uses. Often you can trade one for the other.

Big O is usually quoted for the **worst case**: the most steps the code can take for n items.

This is why Big O guides the choice of algorithm. For a small n every method is quick, but at a million items an O(n squared) method is hopeless and an O(log n) one is instant.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] sizes = {10, 20, 40};
        for (int s = 0; s < sizes.length; s++) {
            int n = sizes[s];
            int single = 0;
            int nested = 0;
            for (int i = 0; i < n; i++) {
                single++;
                for (int j = 0; j < n; j++) {
                    nested++;
                }
            }
            System.out.println(n + ": " + single + " and " + nested);
        }
    }
}
```

Output:

```text
10: 10 and 100
20: 20 and 400
40: 40 and 1600
```

### Walk through it

| n | single (outer loop turns) | nested (inner body runs) |
|---|---|---|
| 10 | 10 | 10 * 10 = 100 |
| 20 | 20 | 20 * 20 = 400 |
| 40 | 40 | 40 * 40 = 1600 |

Doubling n doubles the single count and quadruples the nested count. That is O(n) against O(n squared), found by counting instead of timing.

### Watch out

- Count the exact steps first, then simplify. Dropping terms too early gives the wrong formula.
- Whole-number arithmetic overflows quietly. An int cannot hold a count past about 2 billion, so use long for big counts.
- Big O is about growth, not speed. An O(n) method with a slow step can lose to an O(n squared) one for small n.
