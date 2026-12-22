# The Growing List

The scale at the market weighs crates, and Bossy keeps only the heavy ones. The farm calls your method with a list of weights and a minimum.

- keepers: return the weights that are min or more, in the same order. keepers({40, 12, 55}, 30) is {40, 55}.
- When no weight passes, return an empty array: keepers({5, 8}, 30) is {}. A weight equal to min passes.
- There are 0 to 12 weights, each from 1 to 99. The minimum is from 1 to 100.

Nobody knows how many weights will pass until all of them are checked. The code you start with always returns an empty array, so it is wrong whenever one weight passes.

## Lesson: Fixed-size and growing structures (B2.2.1)

### Why here

A market stall never knows how many crates will sell today. The list of sold crates has to grow as the day goes on. Bossy wants a list that can do that.

### Explain

A **static data structure** has a size that is fixed when it is created. An array is static: `new int[5]` sets aside 5 places at once, and it can never get a sixth.

A **dynamic data structure** can grow and shrink while the program runs. An `ArrayList` is dynamic. It has `add` to put an item at the end, `remove` to take one out, `get` to read the item at an index, and `size` to say how many items it holds.

Behind the scenes, an ArrayList keeps its items in an array. When that array is full, it makes a bigger one and copies the items across. That is the price of growing.

| | Array (static) | ArrayList (dynamic) |
|---|---|---|
| Size | Fixed when made | Grows and shrinks |
| Memory | Set aside once, no spare | A little extra, and copies when it resizes |
| Speed | Very fast access by index | Fast, but each resize costs time |
| Flexibility | Low: the size must be known | High: add and remove at will |

Use an array when you know the size up front and it will not change. Use an ArrayList when the number of items is not known in advance. An ArrayList holds objects, so for whole numbers you write `ArrayList<Integer>`. It needs `import java.util.ArrayList;` at the top of the file.

### Worked example

```java
import java.util.ArrayList;

public class Example {
    public static void main(String[] args) {
        int[] counts = {5, 8, 3, 6, 10, 7};
        ArrayList<Integer> evens = new ArrayList<Integer>();
        for (int i = 0; i < counts.length; i++) {
            if (counts[i] % 2 == 0) {
                evens.add(counts[i]);
            }
        }
        System.out.println("evens: " + evens.size());
        for (int i = 0; i < evens.size(); i++) {
            System.out.println("item " + i + " is " + evens.get(i));
        }
    }
}
```

Output:

```text
evens: 3
item 0 is 8
item 1 is 6
item 2 is 10
```

### Walk through it

| i | counts[i] | Even? | evens after this step |
|---|---|---|---|
| 0 | 5 | no | empty |
| 1 | 8 | yes | 8 |
| 2 | 3 | no | 8 |
| 3 | 6 | yes | 8, 6 |
| 4 | 10 | yes | 8, 6, 10 |
| 5 | 7 | no | 8, 6, 10 |

The list was empty at the start and grew to 3 items without anyone choosing its size. The second loop reads it back with get, from index 0 up to size() - 1.

### Watch out

- An array uses `length` and `[i]`. An ArrayList uses `size()` and `get(i)`. Mixing them up does not compile.
- An ArrayList cannot be returned where the method promises an `int[]`. Copy the items into an array of size() places first.
- Do not forget the import line, or Java cannot find ArrayList.
