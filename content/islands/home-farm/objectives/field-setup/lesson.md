# Field Setup

Bossy wants a price for setting up a new rectangular field, width by height in metres. Each side is 1 to 50. The setup has 3 parts, and the farm calls 4 of your methods, each with (width, height).

- fenceCost: fence all the way round at 3 coins a metre. For 3 by 4, the fence is 14 metres, so 42.
- seedCost: seed at 2 coins a square metre. For 3 by 4, that is 12 square metres, so 24.
- gateCost: a field whose fence is longer than 40 metres needs the big gate, 25 coins. Any other field gets the small gate, 10 coins. A fence of exactly 40 metres is the small gate. For 3 by 4, the answer is 10.
- setupCost: the 3 costs added together. For 3 by 4, the answer is 42 + 24 + 10 = 76.

The code you start with has perimeter done for you: it gives the fence length. Call it from fenceCost and gateCost. The other 4 methods return 0, so fill them in.

## Lesson: The ideas of computational thinking (B1.1.2)

### Why here

A whole field price feels big. Split it up and every piece is small. Bossy always prices a field this way, one part at a time.

### Explain

**Computational thinking** is a set of habits for solving problems. 4 of them matter here.

- **Decomposition** means splitting a big problem into smaller parts that you solve one by one. Here: fence, seed, gate. Each part becomes its own method.
- **Abstraction** means keeping the facts that matter and dropping the rest. A field has a colour, a soil and a name, but the price only needs the width and the height. Those 2 numbers are the abstraction.
- **Pattern recognition** means noticing that the same step turns up again. The fence length, 2 * (width + height), is needed for the fence cost and for the gate. Solve it once, then reuse it.
- **Algorithm design** means writing clear steps in a sensible order. Work out each small cost first, then add them. An **algorithm** is a list of steps that solves a problem.

Methods fit decomposition well: a big method can call small ones, and each small one can be checked alone.

### Worked example

```java
public class Example {
    public static int walkTime(int distance) {
        return distance * 2;
    }

    public static int pumpTime(int litres) {
        return litres / 5;
    }

    public static int waterTime(int distance, int litres) {
        return walkTime(distance) + pumpTime(litres);
    }

    public static void main(String[] args) {
        System.out.println("walk: " + walkTime(30));
        System.out.println("pump: " + pumpTime(100));
        System.out.println("total: " + waterTime(30, 100));
        System.out.println("short trip: " + waterTime(10, 100));
    }
}
```

Output:

```text
walk: 60
pump: 20
total: 80
short trip: 40
```

### Walk through it

The job is the time to water a field: walk to the pump, then pump the water. It splits into 2 parts.

| Call | Walk part | Pump part | Result |
|---|---|---|---|
| waterTime(30, 100) | walkTime(30) = 60 | pumpTime(100) = 20 | 80 |
| waterTime(10, 100) | walkTime(10) = 20 | pumpTime(100) = 20 | 40 |

waterTime does no sums of its own beyond adding the 2 parts. Each part knows only the one number it needs. Reuse works the same way: if 2 methods both needed the pump time, each would call pumpTime instead of repeating the sum. That is pattern recognition, solve it once and call it again.

### Watch out

- Do not copy the same formula into 2 methods. Write it once in a method and call it.
- Do not pass facts a part does not need. A method that prices the fence needs no seed price.
- A big method that does everything at once is hard to check. Small methods can each be checked alone.
