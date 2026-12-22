# Bug Hunt

A row of tiles is written as text: R is a ripe tile and U is an unripe one. The farm calls your method with many different rows of 1 to 16 tiles.

- longestRun: return the length of the longest unbroken run of R. longestRun("URRUR") is 2. longestRun("UUU") is 0.

The code you start with already has a loop that tries to do this, but it has 2 bugs. Find them and fix them. Do not rewrite it from nothing: use the techniques below to see where it goes wrong.

## Lesson: Finding and fixing bugs (B2.1.4)

### Why here

A row that is counted wrong means a field that is harvested too early or too late. Bossy does not trust code just because it runs. A good farmhand finds out why it is wrong.

### Explain

A **bug** is a mistake in a program that makes it give wrong results or crash. **Debugging** is finding the bug and fixing it. 4 techniques help:

- **Trace table**: a table you fill in by hand, one row per step, with one column for each variable. You follow the code exactly as written, not as you meant it. Where the table differs from what you expected, the bug is near.
- **Print statements**: add System.out.println lines that show a variable or say which branch ran. In the farm editor, a watch call shows a value in the same way. Remove them when the bug is fixed.
- **Breakpoint**: a marker on a line. The program runs at full speed and then pauses there, so you can look at every variable.
- **Stepping**: from a pause, run one line at a time and watch the variables change.

Bugs hide at the edges. Always test the first item, the last item and an empty or tiny input. A common bug is an **off-by-one error**: a loop that starts or stops one step too early or too late.

### Worked example

```java
public class Example {
    public static int sumTo(int n) {
        int total = 0;
        for (int i = 1; i < n; i++) {
            total = total + i;
            System.out.println("i=" + i + " total=" + total);
        }
        return total;
    }

    public static void main(String[] args) {
        System.out.println("sumTo(4) = " + sumTo(4));
    }
}
```

Output:

```text
i=1 total=1
i=2 total=3
i=3 total=6
sumTo(4) = 6
```

### Walk through it

sumTo(4) should give 1 + 2 + 3 + 4 = 10, but it prints 6.

| Loop pass | i | total after the line |
|---|---|---|
| 1 | 1 | 1 |
| 2 | 2 | 3 |
| 3 | 3 | 6 |
| (stops) | 4 | not reached |

The print lines show that i never reaches 4. The loop test i < n stops one step early. Changing it to i <= n fixes the bug.

### Watch out

- Do not guess and change several things at once. Change one thing, then test again.
- A program that works on a middle input can still fail on the first item, the last item or an empty input.
- Trace what the code does, not what you think it does.
