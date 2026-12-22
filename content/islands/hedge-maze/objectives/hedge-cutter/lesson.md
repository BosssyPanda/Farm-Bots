# Hedge Cutter

The hedge cutter trims a hedge by cutting it in half again and again. The farm calls your 2 methods with many hedge lengths, from 1 to 100,000. Write both as methods that call themselves.

- cutCost: return the total cost in coins. A hedge of length 2 or less needs no cut: cost 0. A longer hedge is cut once through the middle, which costs length coins; then both pieces are trimmed the same way. The left piece has length / 2 and the right piece the rest, length - length / 2. cutCost(5) is 8: 5 for the first cut, then pieces 2 (cost 0) and 3 (cost 3).
- layers: return how many rounds of cutting the longest chain of pieces goes through. It is 0 when the length is 2 or less; otherwise 1 more than the larger of layers(left piece) and layers(right piece). layers(5) is 2, layers(4) is 1, layers(3) is 1.

The code you start with returns 0 for every hedge, which is right only for lengths 1 and 2.

## Lesson: Recursion and where it fits (B2.4.4)

### Why here

Hedge mazes are made of smaller hedges. Bossy cuts a long hedge by cutting it in half, then cutting each half the same way. That is a job for a method that calls itself.

### Explain

A **recursive** method calls itself on a smaller piece of the same problem. Every recursive method needs 2 parts:

- A **base case**: an input so small that the answer is known at once. It stops the calls.
- A **recursive case**: the method calls itself with a smaller input, so each call gets closer to the base case.

Each call that is waiting for an answer sits on the **call stack**, Java's pile of unfinished calls. The newest call is on top. When it returns, the call below it carries on.

Recursion fits problems made of smaller copies of themselves:

- **Fractals**: a picture that contains smaller copies of itself, such as a fern.
- Walking a **binary tree**: each node has up to 2 children, and each child is a smaller tree.
- **Quicksort**: split the list around a pivot, then sort each part the same way.

It also has costs:

- Memory: every waiting call takes space. If the calls go too deep, the program stops with a stack overflow.
- Repeated work: a method can solve the same small piece many times.
- Tracing: it is harder to follow by eye than a plain loop.

A loop can do the same job, sometimes less neatly. For a problem that splits in 2, recursion is usually the clearer choice.

### Worked example

```java
public class Example {
    public static void ruler(int size) {
        if (size == 0) {
            return;
        }
        ruler(size - 1);
        System.out.println("mark " + size);
        ruler(size - 1);
    }

    public static void main(String[] args) {
        ruler(2);
        System.out.println("done");
    }
}
```

Output:

```text
mark 1
mark 2
mark 1
done
```

### Walk through it

| Step | Call | What happens |
|---|---|---|
| 1 | ruler(2) | not the base case; calls ruler(1) |
| 2 | ruler(1) | calls ruler(0) |
| 3 | ruler(0) | base case, returns |
| 4 | back in ruler(1) | prints mark 1, then calls ruler(0), which returns |
| 5 | back in ruler(2) | prints mark 2, then calls ruler(1) |
| 6 | ruler(1) | calls ruler(0), prints mark 1, calls ruler(0) |

The middle mark is the biggest, with a smaller ruler on each side. The method has 2 recursive calls, so the problem branches.

### Watch out

- Write the base case first. Without it the calls never stop and the program ends with a stack overflow.
- The recursive call must use a smaller input. If it passes the same value, the calls never reach the base case.
- The 2 pieces here are not always equal: for length 5 they are 2 and 3. Use length - length / 2 for the right one.
