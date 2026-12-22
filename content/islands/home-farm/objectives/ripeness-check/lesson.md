# Ripeness Check

One crop grows on Bossy's tile, (0, 0). Harvest it only when both of these are true: the crop is ripe, and the tile's moisture is below 50. Otherwise, leave it to grow.

drone.scan() reads the tile under the drone. Each test you make on it gives true or false, and && is true only when both sides are.

Lesson: [Selection](lesson:B2.3.2)

## Lesson: Selection with if, else and Boolean operators (B2.3.2)

### Why here

Bossy cannot treat every tile the same. A dry tile needs water, and a ripe crop needs picking. Selection lets the program choose.

### Explain

**Selection** runs a block of code only when a test is true. A block is the group of lines between `{` and `}`. The test is a **Boolean expression**, which works out to true or false.

- `if (test) { ... }` runs its block when the test is true.
- `else if (test) { ... }` is checked only when every test above it was false.
- `else { ... }` has no test. It runs when every test above it was false.

Only 1 block of a chain runs: the first true test wins. If no test is true and there is no `else`, nothing runs.

A **relational operator** is a sign that compares 2 values and gives true or false:

| Sign | Meaning |
|---|---|
| < and <= | less than, less than or equal |
| > and >= | greater than, greater than or equal |
| == and != | equal, not equal |

A **Boolean operator** combines tests:

- `a && b` is AND: true only when both sides are true.
- `a || b` is OR: true when at least 1 side is true.
- `!a` is NOT: it turns true into false and false into true.

A test can also be a boolean variable alone, as in `if (ripe)`.

### Worked example

The method `advice` gets 2 values. The call `advice(20, true)` hands in 20 and true, and 1 word comes back. The `main` method is where a program starts. The words `static` and `void` only make the example run: ignore them. `System.out.println(x)` shows `x` as 1 line of output.

```java
public class Example {
    static String advice(int moisture, boolean ripe) {
        if (moisture < 30) {
            return "dry";
        } else if (moisture < 70 && ripe) {
            return "pick";
        } else if (moisture < 70) {
            return "wait";
        } else {
            return "wet";
        }
    }

    public static void main(String[] args) {
        System.out.println(advice(20, true));
        System.out.println(advice(50, true));
        System.out.println(advice(50, false));
        System.out.println(advice(70, true));
        boolean ripe = false;
        int moisture = 50;
        System.out.println(!ripe || moisture > 90);
        System.out.println(moisture != 50);
        System.out.println("corn".equals("corn"));
    }
}
```

Output:

```text
dry
pick
wait
wet
true
false
true
```

### Walk through it

| Call | First test | Next test | Result |
|---|---|---|---|
| advice(20, true) | 20 < 30 is true | skipped | dry |
| advice(50, true) | 50 < 30 is false | 50 < 70 && true is true | pick |
| advice(50, false) | false | 50 < 70 && false is false, then 50 < 70 is true | wait |
| advice(70, true) | false | both false | wet |

The last 3 lines print true, false and true. `.equals` asks if 2 Strings hold the same letters.

The order of the tests matters. The test with `&& ripe` comes before the plain `moisture < 70`, or "pick" could never be reached.

### Watch out

- `=` stores a value. `==` compares. `if (moisture = 50)` is a mistake.
- Compare Strings with `.equals`, as in `grade.equals("A")`. It is true when both Strings hold the same letters. `==` does not compare the letters.
- Put the narrow test before the wide test. A wide test placed first catches every case, so the rest never run.
- `moisture < 70` and `moisture <= 70` differ at exactly 70. Check the edge value.
