# Stock the Stall

Each market stall keeps its prices in an int[] array, one price for each crop it sells. Write 3 methods. The farm calls them with a different stall each time, from 1 price up to 12.

- total(prices) returns all the prices added together.
- lowest(prices) returns the lowest price.
- highest(prices) returns the highest price.

prices[0] is the first price, and prices[prices.length - 1] is the last. Every stall has at least one price.

Lesson: [Arrays](lesson:B2.2.2)

## Lesson: Arrays and ArrayLists (B2.2.2)

### Why here

A stall sells many crops, and each crop has a price. 1 variable per price would need dozens of names. An array keeps all the prices under 1 name.

### Explain

An **array** is a row of values of 1 type, in numbered slots. The slot number is the **index**, and the first index is 0. In `{5, 8, 3}`, `prices[2]` reads the 3rd slot, which holds 3.

`prices.length` is the number of slots, and the last index is `prices.length - 1`. The length is fixed when the array is made. It cannot grow.

To **traverse** an array is to visit every slot in turn, usually with a `for` loop.

A **2D array** is an array of arrays: a grid of rows and columns. `grid[1][2]` means row 1, then column 2. Java picks the row first.

`grid.length` counts the rows, and `grid[r].length` counts the columns of row `r`. A nested loop, a loop inside a loop, traverses it. The outer loop takes each row, and the inner loop takes each column.

An **ArrayList** is a **dynamic list**: dynamic means it grows and shrinks as needed. Java keeps it in a store called `java.util`. The line `import java.util.ArrayList;` fetches it, and it comes first in the file.

The type in the angle brackets says what the list holds, as in `ArrayList<String>`. A list of whole numbers is `ArrayList<Integer>`.

- `add(value)` puts a value at the end.
- `remove(index)` takes out the value at that index. Every later value moves 1 place down.
- `get(index)` reads a value.
- `size()` gives the number of values.

An array has a fixed size and is simple. An ArrayList can change size, so it fits data that grows or shrinks.

### Worked example

The `main` method is where a program starts. `System.out.println(x)` shows `x` as 1 line of output. `System.out.print(x)` shows `x` and stays on the same line.

```java
import java.util.ArrayList;

public class Example {
    public static void main(String[] args) {
        int[] prices = {5, 8, 3};
        prices[0] = 9;
        System.out.println(prices[0] + " " + prices[2] + " " + prices.length);

        int[][] grid = {{1, 2, 3}, {4, 5, 6}};
        System.out.println(grid[1][2]);
        for (int r = 0; r < grid.length; r++) {
            for (int c = 0; c < grid[r].length; c++) {
                System.out.print(grid[r][c] + " ");
            }
            System.out.println();
        }

        ArrayList<String> crops = new ArrayList<String>();
        crops.add("Wheat");
        crops.add("Corn");
        crops.add("Pea");
        crops.remove(1);
        System.out.println(crops.size());
        for (int i = 0; i < crops.size(); i++) {
            System.out.println(crops.get(i));
        }
    }
}
```

Output:

```text
9 3 3
6
1 2 3
4 5 6
2
Wheat
Pea
```

### Walk through it

| Step | Result | Why |
|---|---|---|
| prices[0] = 9 | {9, 8, 3} | The value in slot 0 changes. The length stays 3. |
| grid[1][2] | 6 | Row 1 is {4, 5, 6}, and its index 2 is 6. |
| Nested loop | 2 lines of 3 values | The inner loop runs fully for each row. |
| 3 calls of add | Wheat, Corn, Pea | Each goes to the end. |
| remove(1) | Wheat, Pea | Corn leaves, and Pea moves to index 1. |

### Watch out

- An index of -1, or of `length` or more, stops the program with an error. The last valid index is `length - 1`.
- `prices.length` has no brackets. `crops.size()` has brackets.
- In a loop that removes values, the later values shift down. Take care not to skip a value.
- A loop `for (int i = 0; i <= prices.length; i++)` reads 1 slot too many.
