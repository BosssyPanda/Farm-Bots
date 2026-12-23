# Chip Race

The lighthouse can run a job on its CPU, on its GPU or on both. A job has items, and each item needs some steps. The CPU has 4 fast cores and needs 1 tick for each step. The GPU has 16 slow cores and needs 3 ticks for each step. A core takes 1 item at a time. In each round every core takes a new item.

- cpuTicks(items, steps): returns the ticks the CPU needs for the whole job.
- gpuTicks(items, steps): returns the ticks the GPU needs for the whole job.
- faster(items, steps): returns "CPU" or "GPU", the chip that needs fewer ticks. When both need the same ticks, it returns "CPU".
- teamTicks(items, steps, cpuItems): the CPU takes cpuItems items and the GPU takes the rest, at the same time. The job ends when the slower chip ends. A chip with no items needs 0 ticks.

Example: 20 items with 5 steps. The CPU needs 5 rounds, so 5 * 5 * 1 = 25 ticks. The GPU needs 2 rounds, so 2 * 5 * 3 = 30 ticks. So faster returns "CPU". teamTicks(20, 5, 8) returns 15. Every test has at least 1 item and 1 step.

The code you start with returns 0 from the number methods and "CPU" from faster.

## Lesson: CPU or GPU (A1.1.3)

### Why here

The lighthouse has both chips. Bossy must decide which chip gets a job, and when to use both. The answer depends on what the 2 chips are built for.

### Explain

The CPU and the GPU are both processors, but their designers wanted different things.

- **Design philosophy.** A CPU is general purpose. It must run any program well and finish each task fast, so it is built for low delay. A GPU is specialized. It is built for high throughput, which means the most work done in total, even when 1 task is slower.
- **Usage scenarios.** A CPU runs the operating system, programs with many decisions and tasks that come in order. A GPU runs graphics, machine learning and simulations, where the same step repeats on a mass of data.

| Feature | CPU | GPU |
|---|---|---|
| Core architecture | few big cores, complex control | thousands of small cores, simple control |
| Processing power | strong in each core | strong in total, weak in each core |
| Memory access | big caches, fast for random reads | own memory, fast for large blocks of data |
| Power efficiency | good for light mixed work | good per calculation on parallel work, but high total use |

**Working together.** Most programs use both chips.

- **Task division.** The CPU keeps the parts with decisions and a fixed order. It gives the GPU the parts that repeat on lots of data.
- **Data sharing.** The GPU has its own memory. The data is copied across a bus to it, and the results are copied back. A small job can lose more time on copying than it gains.
- **Coordinating execution.** The CPU starts the GPU work and waits for it, or goes on with its own part. The whole job ends when the slower chip ends.

### Worked example

```java
public class Example {
    public static int rounds(int items, int cores) {
        int count = 0;
        for (int left = items; left > 0; left = left - cores) {
            count++;
        }
        return count;
    }

    public static void main(String[] args) {
        int[] itemCounts = {1, 3, 16};
        int steps = 6;
        for (int i = 0; i < itemCounts.length; i++) {
            int cpu = rounds(itemCounts[i], 2) * steps * 1;
            int gpu = rounds(itemCounts[i], 8) * steps * 3;
            String winner = "CPU";
            if (gpu < cpu) {
                winner = "GPU";
            }
            System.out.println("items " + itemCounts[i] + ": CPU " + cpu + ", GPU " + gpu + ", faster " + winner);
        }
    }
}
```

Output:

```text
items 1: CPU 6, GPU 18, faster CPU
items 3: CPU 12, GPU 18, faster CPU
items 16: CPU 48, GPU 36, faster GPU
```

### Walk through it

| Items | CPU (2 cores, 1 tick) | GPU (8 cores, 3 ticks) |
|---|---|---|
| 1 | 1 round, 6 ticks | 1 round, 18 ticks |
| 3 | 2 rounds, 12 ticks | 1 round, 18 ticks |
| 16 | 8 rounds, 48 ticks | 2 rounds, 36 ticks |

The GPU always needs 3 times as many ticks for each round. It wins only when it saves enough rounds. With 1 item, 7 of its 8 cores sit idle, so the CPU wins. With 16 items the GPU needs only 2 rounds.

### Watch out

- Do not say that a GPU is faster. It is faster for work that splits into many separate items, and slower for 1 long task.
- A task whose steps each need the answer before cannot use many cores. It stays on the CPU.
- Include the cost of copying data in a real comparison. It can cancel the gain on a small job.
- The team finishes when the slower chip finishes. Giving the GPU too much leaves the CPU idle, and the other way round.
