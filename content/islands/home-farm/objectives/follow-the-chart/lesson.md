# Follow the Chart

Bossy drew the sprinkler's plan as a flowchart. The farm calls your method with many different moisture readings from 0 to 99, and your method must return what the chart outputs.

| Step | Symbol | What it says | Next |
|---|---|---|---|
| 1 | Start/End | Start | 2 |
| 2 | Input/Output | Input moisture | 3 |
| 3 | Process | minutes = 0 | 4 |
| 4 | Decision | moisture < 60 ? | Yes: 5. No: 9 |
| 5 | Decision | moisture < 30 ? | Yes: 6. No: 7 |
| 6 | Process | moisture = moisture + 12 | 8 |
| 7 | Process | moisture = moisture + 7 | 8 |
| 8 | Process | minutes = minutes + 1 | 4 |
| 9 | Input/Output | Output minutes | 10 |
| 10 | Start/End | End | |

- minutes: return the number the chart outputs. minutes(60) is 0, because step 4 answers No at once. minutes(59) is 1. minutes(0) is 7: moisture goes 0, 12, 24, 36, 43, 50, 57, 64.

The code you start with ignores the chart and always returns 0.

## Lesson: Reading a flowchart (B1.1.4)

### Why here

Before Bossy writes code, he draws the plan. A flowchart shows every step and every choice on one page, so a mistake is easy to spot before it costs a harvest.

### Explain

A **flowchart** is a diagram of the steps of an algorithm. Each step is a shape, and arrows join the shapes. 6 standard symbols are used:

- **Start/End**: a rounded box. Every chart starts and ends in one.
- **Process**: a rectangle. One action, such as setting or changing a variable.
- **Decision**: a diamond. It asks a yes or no question and has 2 ways out, labelled Yes and No.
- **Input/Output**: a slanted box. Data comes in or a result goes out.
- **Flowline**: an arrow that shows which step comes next.
- **Connector**: a small circle that joins lines, for example when a line would have to cross the page.

To **trace** a flowchart, follow the arrows from Start and keep a table of the variables. Write a new row each time a process box changes a variable. When an arrow leads back to an earlier step, the chart has a **loop**: in code, that is a while loop. A decision with 2 ways out is an if and an else.

### Worked example

This chart counts how many times a number can be halved before it drops below 1.

| Step | Symbol | What it says | Next |
|---|---|---|---|
| 1 | Start/End | Start | 2 |
| 2 | Input/Output | Input n | 3 |
| 3 | Process | count = 0 | 4 |
| 4 | Decision | n >= 1 ? | Yes: 5. No: 7 |
| 5 | Process | n = n / 2 | 6 |
| 6 | Process | count = count + 1 | 4 |
| 7 | Input/Output | Output count | 8 |
| 8 | Start/End | End | |

```java
public class Example {
    public static int halvings(int n) {
        int count = 0;
        while (n >= 1) {
            n = n / 2;
            count = count + 1;
            System.out.println("n=" + n + " count=" + count);
        }
        return count;
    }

    public static void main(String[] args) {
        System.out.println("answer " + halvings(9));
    }
}
```

Output:

```text
n=4 count=1
n=2 count=2
n=1 count=3
n=0 count=4
answer 4
```

### Walk through it

Input n is 9. Each trip round steps 4, 5 and 6 is one row.

| Trip | Step 4: n >= 1 ? | n after step 5 | count after step 6 |
|---|---|---|---|
| start | | 9 | 0 |
| 1 | 9 >= 1: Yes | 4 | 1 |
| 2 | 4 >= 1: Yes | 2 | 2 |
| 3 | 2 >= 1: Yes | 1 | 3 |
| 4 | 1 >= 1: Yes | 0 | 4 |
| end | 0 >= 1: No | 0 | 4 |

The last time, step 4 answers No, so the arrow goes to step 7 and the chart outputs 4. Whole-number division drops the remainder, so 9 / 2 is 4.

### Watch out

- Test a decision with the exact boundary value. The chart says moisture < 60, so 60 is a No.
- Do not skip the arrow back to step 4. The loop test runs again after every pass.
- Follow the chart as drawn, not what you think it should do.
