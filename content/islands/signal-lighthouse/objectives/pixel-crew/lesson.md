# Pixel Crew

The lighthouse screen has pixels, and a GPU brightens them. Every core of the GPU brightens 1 pixel per round, and all cores work in the same round. The farm calls 3 methods.

- countRounds(pixels, cores): returns how many rounds the GPU needs to brighten all the pixels.
- busyCores(pixels, cores, round): returns how many cores work in that round. Rounds are counted from 1. A round after the last one returns 0.
- brighten(pixels, amount): returns a new list. Each entry is the matching pixel plus amount.

Example: 10 pixels and 4 cores need 3 rounds. The rounds use 4, 4 and 2 cores. brighten({2, 5}, 3) returns {5, 8}. Every test has at least 1 pixel and 1 core.

The code you start with returns 0 from countRounds and busyCores, and a list of zeros from brighten.

## Lesson: The GPU (A1.1.2)

### Why here

The lighthouse beam is drawn on a screen of thousands of pixels. Brightening them one by one is slow. A GPU does many of them in the same moment, and Bossy needs to know why.

### Explain

A **GPU** (graphics processing unit) is a processor built for 1 kind of work. It does the same small calculation on a huge amount of data. It began as the chip that draws pictures. A screen of 1920 by 1080 has more than 2 million pixels, and each needs its own colour.

- **Architecture.** A GPU has hundreds or thousands of small cores. Each core is simpler and slower than a CPU core. Together they do far more calculations in the same time. The cores work in groups, and a group runs the same instruction on different data. This is **parallel processing**.
- **Specific tasks.** A GPU suits a job that splits into many small calculations. They must not depend on each other. Each pixel, each particle and each number in a table is such a piece.
- **Complex computations.** A job that is too big for a few cores becomes small for thousands of cores. The CPU hands the job over, like it does to a co-processor.

Real-world scenarios:

- **Video games** draw a new picture many times a second, and every pixel is worked out again each time.
- **Graphics rendering** builds 3D scenes, effects and video, where each pixel can be worked out alone.
- **Artificial intelligence and machine learning** train a model with huge tables of numbers. Each multiplication is separate, so a GPU does thousands at once.
- **Large simulations**, such as weather or water flow, update every cell of a grid by the same rule.

### Worked example

```java
public class Example {
    public static int countRounds(int pixels, int cores) {
        int left = pixels;
        int rounds = 0;
        while (left > 0) {
            left = left - cores;
            rounds++;
        }
        return rounds;
    }

    public static void main(String[] args) {
        int[] coreCounts = {1, 4, 5, 12};
        for (int i = 0; i < coreCounts.length; i++) {
            System.out.println("cores " + coreCounts[i] + ", rounds " + countRounds(12, coreCounts[i]));
        }
    }
}
```

Output:

```text
cores 1, rounds 12
cores 4, rounds 3
cores 5, rounds 3
cores 12, rounds 1
```

### Walk through it

| Cores | Pixels in each round | Rounds |
|---|---|---|
| 1 | 1 | 12 |
| 4 | 4, 4, 4 | 3 |
| 5 | 5, 5, 2 | 3 |
| 12 | 12 | 1 |

More cores mean fewer rounds, because every core brightens a different pixel in the same round. With 5 cores the last round has only 2 pixels, so 3 cores wait. The work is the same job on different data each time.

### Watch out

- Divide with a loop, or round up. 12 pixels on 5 cores is 3 rounds, not 2, because 2 pixels are left over.
- More cores do not help a job where each step needs the answer of the step before. That job cannot be split.
- A GPU core is slower than a CPU core. The gain comes from the number of cores, not from their speed.
- The last round can use fewer cores than the others. Count only the pixels that are left.
