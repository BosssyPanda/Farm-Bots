# The Long Rows

Plant wheat on every tile of row 0, from (0, 0) to the east edge, and nowhere else. Bossy starts on (0, 0), and every tile starts empty. The rows are long now, and each field has its own width: from 3 tiles up to 12.

Writing the same 2 lines 12 times is slow and easy to get wrong. Write them once, and repeat them once for each tile of the row.

Lesson: [Loops](lesson:B2.3.3)

## Lesson: Loops: counted and conditional (B2.3.3)

### Why here

A row of 12 tiles needs the same 2 lines 12 times. Writing them out is slow, and 1 slip spoils the field. A loop repeats lines for you.

### Explain

A **loop** repeats a block of code. A block is the group of lines between `{` and `}`. Each pass through the block is a **round**. Java has 2 kinds that matter here.

A **counted loop** runs a number of rounds that is known before it starts. Java writes it with `for`. Its 3 parts sit in the brackets. The start is `int row = 0`. The test is `row < 5`. The step is `row++`, which adds 1. Here `row` is 0, 1, 2, 3, 4: 5 rounds. Use it when the count is known, such as "once for each tile of the row".

A **conditional loop** runs for as long as its test is true. Java writes it with `while`. Java checks the test before every round, and the loop ends the first time the test is false. Use it when nobody knows the number of rounds in advance, such as "until the crop is ripe".

The test of a loop is a Boolean expression: it works out to true or false. It can join 2 tests with `&&` (and) or `||` (or). The test `wheat < 100 && days < 10` stops the loop when either side turns false.

A **conditional statement** is an `if`. It can sit inside a loop. The `if` is checked again in every round, so the loop can act on some rounds and skip others.

### Worked example

The `main` method is where a program starts. The `*` sign means times. A `+` between text and a number joins them. `System.out.println(x)` shows `x` as 1 line of output.

```java
public class Example {
    public static void main(String[] args) {
        int total = 0;
        for (int row = 0; row < 5; row++) {
            int crates = row * 3;
            if (crates > 4) {
                System.out.println("Row " + row + ": " + crates);
                total = total + crates;
            }
        }
        System.out.println("Total: " + total);

        int wheat = 1;
        int days = 0;
        while (wheat < 100 && days < 10) {
            wheat = wheat * 2;
            days = days + 1;
        }
        System.out.println(wheat + " after " + days + " days");
    }
}
```

Output:

```text
Row 2: 6
Row 3: 9
Row 4: 12
Total: 27
128 after 7 days
```

### Walk through it

The `for` loop makes 5 rounds, with row 0 to 4. Only rows 2, 3 and 4 pass the `if`, so 6 + 9 + 12 gives 27. The `while` loop is traced here:

| After round | wheat | days | Test: wheat < 100 && days < 10 |
|---|---|---|---|
| 0 (start) | 1 | 0 | true |
| 1 | 2 | 1 | true |
| 3 | 8 | 3 | true |
| 6 | 64 | 6 | true |
| 7 | 128 | 7 | false, so the loop ends |

### Watch out

- A counted loop with `row < 5` runs for rows 0 to 4. `row <= 5` makes 1 round more. This slip, 1 round too many or too few, is common.
- A `while` loop needs a line inside it that moves the test toward false. Without it, the loop never ends. This is an infinite loop.
- The test runs before the first round. A test that starts false means the loop body never runs.
- A variable made inside the loop, such as `crates`, is local to it. It is made again in every round.
