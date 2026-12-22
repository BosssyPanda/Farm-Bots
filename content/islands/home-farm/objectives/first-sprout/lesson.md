# First Sprout

Bossy needs wheat on 3 tiles of the top row: (1, 0), (2, 0) and (3, 0). Bossy starts on (0, 0), the top-left tile.

Write the drone's instructions in order. The drone runs them one after another, from the top line down.

Lesson: [Sequence](lesson:B2.3.1)

## Lesson: Sequence: the order of instructions (B2.3.1)

### Why here

Bossy has to move before planting, or the wheat lands on the wrong tile. Order is the first thing a program has. Every later idea in Java works inside this order.

### Explain

A **sequence** is a list of instructions that run 1 after another, from the top line down. In `drone.moveEast();` then `drone.plant(Crop.WHEAT);`, the move runs first. So the wheat lands 1 tile east.

A line never runs early and never runs twice by itself.

The order also matters for variables. A line that reads a variable must come after the line that gives it a value.

Swap 2 such lines and the program still runs, but it gives a different answer. This is **incorrect output**: no error message appears, so the mistake is hard to notice. To find it, **trace** the program. Go line by line and write down the value of every variable.

A **deadlock** happens when 2 jobs each wait for the other to finish. Bossy waits for the gate to open, and the gate waits for Bossy to leave. Neither can move. To avoid it, make every job ask for shared things in the same order.

An **infinite loop** is a loop that never ends. A loop repeats its lines while a test is true. Here is a loop that ends:

```java
int i = 0;
while (i < 3) { i = i + 1; }
```

The `while` line repeats its block while `i < 3` is true. The line `i = i + 1` raises `i`, so the loop ends after 3 rounds. Without that line, the test never turns false. To avoid an infinite loop, make sure a line inside the loop moves the test toward false.

### Worked example

Every example sits in a frame: `public class Example` and `public static void main`. Read only the lines inside. `System.out.println(x)` shows `x` as 1 line of output.

```java
public class Example {
    public static void main(String[] args) {
        int crates = 4;
        int total = crates + 3;
        crates = 10;
        System.out.println(total);

        int boxes = 4;
        boxes = 10;
        int sum = boxes + 3;
        System.out.println(sum);
    }
}
```

Output:

```text
7
13
```

### Walk through it

| Lines | What runs first | Printed |
|---|---|---|
| crates, total, then crates = 10 | total is worked out while crates is 4 | 7 |
| boxes = 4, boxes = 10, then sum | sum is worked out while boxes is 10 | 13 |

The 2 parts use the same lines in a different order. Only the order changes the answer.

### Watch out

- A program with lines in the wrong order can run without any error. Only a trace or a test shows the mistake.
- Changing `crates` after `total` is worked out does not change `total`. Its value was fixed on that line.
- Forgetting the line that moves a loop's test gives an infinite loop.
