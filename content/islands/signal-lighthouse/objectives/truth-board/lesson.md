# Truth Board

The lighthouse board shows what a circuit does for every input. Gates have codes: 0 AND, 1 OR, 2 NAND, 3 NOR, 4 XOR, 5 XNOR. A circuit here is (A first B) second C: gate first joins inputs A and B, and gate second joins that result with input C.

- table(first, second): return the circuit's output column, 8 numbers that are each 1 or 0. The rows go in counting order, A B C = 000, 001, 010, 011, 100, 101, 110, 111, with A as the left-most bit. table(0, 0) is {0, 0, 0, 0, 0, 0, 0, 1}, because (A AND B) AND C is 1 only on the last row.
- same(first, second, third, fourth): return true when the circuit (A first B) second C and the circuit (A third B) fourth C give the same output on every row. same(0, 0, 0, 0) is true.

The code you start with already holds gate and same, finished. You write the 6 lines inside the 3 loops of table, so it is wrong from the first circuit until you do.

## Lesson: Truth tables (A1.2.4)

### Why here

Before the lighthouse trusts a circuit, Bossy wants to see what it does for every input. A truth table shows that on one board.

### Explain

A **truth table** lists every possible row of inputs and the output for each row. A circuit with n inputs has 2 to the power of n rows. With 3 inputs that is 8 rows.

- Write the rows in counting order, as binary numbers: 000, 001, 010, 011 and so on. The left-most input changes slowest.
- For a bigger circuit, build the table one gate at a time. First write the output of the first gate for each row, then use that column as an input to the next gate.
- 2 circuits are the same when their output columns match on every row.

You can often replace a circuit with a smaller one that has the same table. For example, A AND (A OR B) always equals just A. A **Karnaugh map** (K-map) is a grid that puts the 1s of a table next to each other, so you can group them and read off a shorter expression.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        for (int a = 0; a <= 1; a++) {
            for (int b = 0; b <= 1; b++) {
                boolean out = (a == 1) && !(b == 1);
                System.out.println(a + " " + b + " -> " + out);
            }
        }
    }
}
```

Output:

```text
0 0 -> false
0 1 -> false
1 0 -> true
1 1 -> false
```

### Walk through it

The example prints the truth table of a AND NOT b. The outer loop sets a, and the inner loop sets b, so the rows come out in counting order.

| a | b | a is 1 | NOT (b is 1) | Output |
|---|---|---|---|---|
| 0 | 0 | false | true | false |
| 0 | 1 | false | false | false |
| 1 | 0 | true | true | true |
| 1 | 1 | true | false | false |

Only one row is true, so this circuit is true only when a is on and b is off.

### Watch out

- Keep the rows in counting order. Your column is compared row by row.
- A circuit with 3 inputs has 8 rows, not 6. Count 2 x 2 x 2.
- Do not stop at the first match when you compare 2 columns. They are the same only if every row matches.
