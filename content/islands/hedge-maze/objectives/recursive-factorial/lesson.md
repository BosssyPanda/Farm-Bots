# Recursive Factorial

factorial(n) multiplies every whole number from 1 to n: factorial(5) is 1 * 2 * 3 * 4 * 5 = 120. factorial(0) is 1. Your method factorial gets n, from 0 to 12, and returns factorial(n).

Write it as a method that calls itself: factorial(n) is n * factorial(n - 1).

Lesson: [Recursion](lesson:B2.4.5)

## Lesson: Writing simple recursive methods (B2.4.5)

### Why here

Some jobs hold a smaller copy of themselves. A product of 5 numbers is 5 times a product of 4 numbers. A method can solve such a job by calling itself on the smaller copy.

### Explain

A **recursive** method calls itself. Every recursive method needs 2 parts:

- The **base case** is the smallest job, with an answer that needs no further call. It stops the chain.
- The **recursive case** calls the method on a smaller job, such as `n - 1`, and then uses the answer. Each call must move closer to the base case.

A **non-branching** recursion makes 1 recursive call each time, so the calls form a single chain.

Each call has its own copy of the parameters and local variables.

Java keeps the unfinished calls on a **call stack**. This is a pile where the newest call sits on top. Only the top call runs.

When the top call returns a value, it leaves the pile. The call below it carries on with that value. So the calls end in the reverse order of the starts.

To **trace** a recursive method, write down every call on the way down. Then write the returned value on the way up.

Recursion makes short code for jobs that repeat themselves. The cost is memory: each waiting call takes space on the stack.

A chain that is too long, or a chain with no base case, fills the stack. Java then stops the program with an error named `StackOverflowError`. A loop can do the same work and uses less memory.

### Worked example

`main` is where the program starts. `static` only makes the example run: ignore it. `System.out.println(x)` shows `x` as 1 line of output.

```java
public class Example {
    static int sumTo(int n) {
        System.out.println("call sumTo(" + n + ")");
        if (n == 0) {
            return 0;
        }
        int result = n + sumTo(n - 1);
        System.out.println("sumTo(" + n + ") returns " + result);
        return result;
    }

    public static void main(String[] args) {
        System.out.println(sumTo(3));
    }
}
```

Output:

```text
call sumTo(3)
call sumTo(2)
call sumTo(1)
call sumTo(0)
sumTo(1) returns 1
sumTo(2) returns 3
sumTo(3) returns 6
6
```

### Walk through it

`sumTo(n)` adds the whole numbers from 1 up to n.

| Call | Waits for | Returns |
|---|---|---|
| sumTo(3) | 3 + sumTo(2) | 3 + 3 = 6 |
| sumTo(2) | 2 + sumTo(1) | 2 + 1 = 3 |
| sumTo(1) | 1 + sumTo(0) | 1 + 0 = 1 |
| sumTo(0) | nothing: base case | 0 |

The calls start at the top row and finish at the bottom row first. The answers then climb back up.

### Watch out

- A missing base case never stops the chain. The result is a `StackOverflowError`.
- The recursive call must use a smaller value. `sumTo(n)` calling `sumTo(n)` never gets closer.
- The answer of the inner call must be used. A line that calls `sumTo(n - 1)` and drops the answer changes nothing.
- Trace the smallest input, such as 0, to check the base case.
