# Wire It Up

The lighthouse engineer draws circuits as diagrams. You write a diagram as a list of numbers. The farm calls circuit(target) and runs the list you return.

- Wire 0 carries input A and wire 1 carries input B.
- Each row of the list is one gate: {code, in1, in2}. The codes are 0 AND, 1 OR and 2 NOT. The gate's output becomes the next wire: row 0 makes wire 2, row 1 makes wire 3, and so on.
- in1 and in2 are wires that already exist: an input, or the output of an earlier row. A NOT gate reads only in1, so write 0 for in2.
- The last row's output is the circuit's output. A list has 1 to 6 rows.
- Targets: 0 NAND, 1 NOR, 2 XOR, 3 XNOR, 4 A and (not B), 5 (not A) or B.

For NAND, {{0, 0, 1}, {2, 2, 0}} works: an AND of wires 0 and 1 (its output is wire 2), then a NOT of wire 2.

The code you start with returns an empty list, so it has no gates at all.

## Lesson: Logic diagrams (A1.2.5)

### Why here

The lighthouse is built from real gates joined by wires. Before anyone solders them, the engineer draws a diagram. Bossy wants your diagrams to be exact.

### Explain

A **logic diagram** shows gates as symbols joined by wires. Signals flow from left to right, from the inputs to the output. Each standard gate has its own shape:

- **AND**: a flat back and a round front.
- **OR**: a curved back and a pointed front.
- **NOT**: a triangle with a small circle at its tip. The small circle means "flip the signal".
- **NAND** and **NOR**: an AND or OR with a small circle on the output, which means NOT is applied after it.
- **XOR**: an OR with a second curved line at the back.
- **XNOR**: an XOR with a small circle on the output, which means NOT is applied after it.

AND, OR and NOT are enough to build every other gate and every circuit. A list of gates and their wires, like the one in this challenge, holds the same facts as the picture.

Some rules make a diagram smaller:

- A double NOT cancels: NOT (NOT A) is A.
- **De Morgan's laws** swap AND and OR: NOT (A AND B) is (NOT A) OR (NOT B), and NOT (A OR B) is (NOT A) AND (NOT B).

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[][] wiring = {{2, 1, 0}, {1, 0, 2}};
        for (int a = 0; a <= 1; a++) {
            for (int b = 0; b <= 1; b++) {
                boolean[] wire = new boolean[2 + wiring.length];
                wire[0] = a == 1;
                wire[1] = b == 1;
                for (int i = 0; i < wiring.length; i++) {
                    int code = wiring[i][0];
                    boolean x = wire[wiring[i][1]];
                    boolean y = wire[wiring[i][2]];
                    if (code == 0) {
                        wire[2 + i] = x && y;
                    } else if (code == 1) {
                        wire[2 + i] = x || y;
                    } else {
                        wire[2 + i] = !x;
                    }
                }
                System.out.println(a + " " + b + " -> " + wire[wire.length - 1]);
            }
        }
    }
}
```

Output:

```text
0 0 -> true
0 1 -> false
1 0 -> true
1 1 -> true
```

### Walk through it

The wiring list is a diagram for A OR (NOT B). Row 0 is a NOT of wire 1 (B) and makes wire 2. Row 1 is an OR of wire 0 (A) and wire 2, and makes wire 3.

| A | B | wire 2 (NOT B) | wire 3 (A OR wire 2) |
|---|---|---|---|
| 0 | 0 | true | true |
| 0 | 1 | false | false |
| 1 | 0 | true | true |
| 1 | 1 | false | true |

The last wire is the output. It is false only when A is off and B is on.

### Watch out

- Wire numbers start at 0 for A, 1 for B, and 2 for the first gate. A row can only read wires that came before it.
- A NOT gate has one input. Write 0 for the unused in2.
- Count the wires from the top of the list: row i makes wire 2 + i, not wire i.
