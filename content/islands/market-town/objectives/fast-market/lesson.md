# Fast Market

The price board lists every price on sale, from lowest to highest, and no 2 prices are the same. Your method foundIndex gets the board, prices, and the price to look for, target.

Return the index of target on the board, or -1 if the board does not list it. Each probe takes time, so the market allows only a few:

- 1 price: 1 probe
- 2 or 3 prices: 2 probes
- 4 to 7 prices: 3 probes
- 8 to 15 prices: 4 probes
- 16 to 31 prices: 5 probes

The code you start with reads every price in turn. It finds the right answer, but it is too slow on a big board.

Lesson: [Searching](lesson:B2.4.2)

## Lesson: Linear search and binary search (B2.4.2)

### Why here

The price board can list thousands of prices, and every look at the board takes time. A good search finds a price in a handful of looks. A poor search reads the whole board.

### Explain

A **search** finds where a target value sits in an array. It gives back the index, or -1 when the target is not there. Each look at 1 value is a **probe**.

A **linear search** checks the values in turn, from index 0. It stops at the target or at the end. It works on any array, sorted or not.

The worst case is a target that is last or missing. Then all n values are read: n probes.

A **binary search** needs a **sorted** array, with values from lowest to highest. It probes the middle value:

- If the middle value is the target, the search is done.
- If the middle value is smaller than the target, the target can only be in the upper half. Drop the lower half.
- If the middle value is larger, the target can only be in the lower half. Drop the upper half.

Each probe drops half of what is left. Doubling the values adds at most 1 probe. 7 values need at most 3 probes, 1,000 values need 10, and 1,000,000 values need 20.

The data decides. A phone book is sorted by name, so finding a name suits binary search. Who owns a phone number? The book is not sorted by number, so only a linear search works. A second list sorted by number would allow a binary search.

For 1 search in an unsorted array, search linearly: sorting first costs more than 1 pass. For many searches in 1 sorted list, binary search wins.

### Worked example

`main` is where the program starts. Ignore `static`. `System.out.println(x)` shows `x` as 1 line.

```java
public class Example {
    static int linear(int[] prices, int target) {
        for (int i = 0; i < prices.length; i++) {
            if (prices[i] == target) {
                return i;
            }
        }
        return -1;
    }

    static int binary(int[] prices, int target) {
        int low = 0;
        int high = prices.length - 1;
        while (low <= high) {
            int mid = (low + high) / 2;
            System.out.println("probe index " + mid + ": " + prices[mid]);
            if (prices[mid] == target) {
                return mid;
            } else if (prices[mid] < target) {
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return -1;
    }

    public static void main(String[] args) {
        int[] prices = {3, 7, 12, 18, 25, 30, 41};
        System.out.println(linear(prices, 30));
        System.out.println(binary(prices, 30));
        System.out.println(binary(prices, 8));
    }
}
```

Output:

```text
5
probe index 3: 18
probe index 5: 30
5
probe index 3: 18
probe index 1: 7
probe index 2: 12
-1
```

### Walk through it

Searching for 8 in {3, 7, 12, 18, 25, 30, 41}:

| low | high | mid | prices[mid] | Decision |
|---|---|---|---|---|
| 0 | 6 | 3 | 18 | 18 is larger, so high = 2 |
| 0 | 2 | 1 | 7 | 7 is smaller, so low = 2 |
| 2 | 2 | 2 | 12 | 12 is larger, so high = 1 |
| 2 | 1 | none | none | low is above high, so the answer is -1 |

For 30, the linear search read 6 values. The binary search probed 2 times.

### Watch out

- Binary search on an unsorted array gives wrong answers, without any error.
- The loop must run while `low <= high`. With `<`, a target in the last slot left is missed.
- After a probe, move past it: `mid + 1` or `mid - 1`. Using `mid` can loop forever.
