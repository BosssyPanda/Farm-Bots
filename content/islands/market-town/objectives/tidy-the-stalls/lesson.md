# Tidy the Stalls

The stalls stand in a row, and their prices are all over the place. Your method tidy gets prices, the row of stall prices. Put the prices in order from lowest to highest.

You cannot read a price: you can only compare 2 stalls and swap 2 stalls. Swap only neighbours, stall i and stall i + 1, and only when the left price is higher.

2 stalls are out of order when the higher price stands to the left of the lower one. Each swap of 2 neighbours that are out of order fixes exactly one such pair. So sorting the row takes exactly one swap for each pair that starts out of order, and the farm counts your swaps.

Lesson: [Sorting](lesson:B2.4.3)

## Lesson: Bubble sort and selection sort (B2.4.3)

### Why here

2 classic sorts put a row of stalls in order. They differ in how much work they do.

### Explain

A **sort** puts values in order. Both sorts use 2 moves: **compare** 2 values and **swap** 2 values. A swap needs a third variable, `temp`, to hold 1 value.

**Bubble sort** compares each pair of neighbours along the row. It swaps them when the left value is higher. 1 trip along the row is a **pass**. After pass 1, the highest value sits at the end. It stops when a pass makes no swap.

**Selection sort** finds the lowest value in the unsorted part. It swaps that value into the first place of that part. The sorted part grows by 1 value in each round.

**Big O** writes how the work grows when the number of values, n, grows. O(n) grows in step with n. O(n²) grows with n × n. O(1) does not grow. **Time complexity** counts steps. **Space complexity** counts the extra memory beyond the array.

- Both sorts are O(n²) in time: about n × n / 2 compares. Doubling n makes the work about 4 times larger.
- Both are O(1) in space. They need no second array, only `temp` and a few counters.
- Bubble sort with its early stop is O(n) on a sorted row: 1 pass, no swap.
- Selection sort is O(n²) on every row, even a sorted row.

**Advantages and disadvantages**: Bubble sort is simple, and quick on rows that are nearly in order. It can make about n × n / 2 swaps. Selection sort makes at most `n - 1` swaps, which helps when a swap is costly. On large rows, both are slow.

### Worked example

`main` is where the program starts. Ignore `static` and `import`. `Arrays.toString(p)` writes an array as text. `new int[] {5, 2}` makes an array.

```java
import java.util.Arrays;

public class Example {
    static void bubble(int[] p) {
        int compares = 0;
        int swaps = 0;
        boolean swapped = true;
        for (int pass = 0; pass < p.length - 1 && swapped; pass++) {
            swapped = false;
            for (int i = 0; i < p.length - 1 - pass; i++) {
                compares++;
                if (p[i] > p[i + 1]) {
                    int temp = p[i];
                    p[i] = p[i + 1];
                    p[i + 1] = temp;
                    swaps++;
                    swapped = true;
                }
            }
        }
        System.out.println("bubble " + Arrays.toString(p) + " " + compares + " compares, " + swaps + " swaps");
    }

    static void selection(int[] p) {
        int compares = 0;
        int swaps = 0;
        for (int start = 0; start < p.length - 1; start++) {
            int low = start;
            for (int i = start + 1; i < p.length; i++) {
                compares++;
                if (p[i] < p[low]) {
                    low = i;
                }
            }
            if (low != start) {
                int temp = p[start];
                p[start] = p[low];
                p[low] = temp;
                swaps++;
            }
        }
        System.out.println("selection " + Arrays.toString(p) + " " + compares + " compares, " + swaps + " swaps");
    }

    public static void main(String[] args) {
        bubble(new int[] {5, 2, 9, 4, 1});
        selection(new int[] {5, 2, 9, 4, 1});
    }
}
```

Output:

```text
bubble [1, 2, 4, 5, 9] 10 compares, 7 swaps
selection [1, 2, 4, 5, 9] 10 compares, 3 swaps
```

### Walk through it

| Run | Compares | Swaps | Why |
|---|---|---|---|
| bubble, 5 2 9 4 1 | 10 | 7 | 1 swap per pair out of order |
| selection, 5 2 9 4 1 | 10 | 3 | At most 1 swap per round |

### Watch out

- The inner loop of bubble sort shortens by 1 in each pass. The end of the row is already in place.
- A swap without `temp` loses a value.
