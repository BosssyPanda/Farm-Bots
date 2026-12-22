# Assembly Line

The lighthouse CPU runs a block of instructions. Every instruction passes through the same number of stages, such as fetch, decode, execute and write-back. 1 stage takes 1 cycle. The farm calls 3 methods.

- cyclesWithout(instructions, stages): returns the cycles when the next instruction starts only after the one before has left every stage.
- cyclesPipelined(instructions, stages): returns the cycles with a pipeline. Each cycle moves every instruction 1 stage on, and a new instruction enters the first stage in each cycle.
- cyclesOnCores(instructions, stages, cores): the instructions are shared out as evenly as possible. Each core runs its own pipeline, and all cores run at the same time. Returns the cycles until the last core is done.

Example: 8 instructions and 4 stages. Without a pipeline that is 8 * 4 = 32 cycles. With a pipeline it is 4 + 7 = 11 cycles. On 2 cores each core gets 4 instructions, so it is 4 + 3 = 7 cycles. Every test has at least 1 instruction, 1 stage and 1 core.

The code you start with returns 0 from all 3 methods.

## Lesson: Pipelining (A1.1.6)

### Why here

The lighthouse CPU must run billions of instructions. Doing each one from start to end before the next would waste most of the chip. Bossy needs to see how overlapping stages and several cores raise the work done in each second.

### Explain

An instruction goes through stages. These are the stages of this lesson.

- **Fetch** gets the instruction from memory.
- **Decode** works out what it asks.
- **Execute** does the work.
- **Write-back** saves the result in a register or in memory.

Without overlap, a stage waits while the other stages sit idle. **Pipelining** overlaps the instructions, like an assembly line. While 1 instruction is in execute, the next is in decode and the one after is in fetch. Once the pipeline is full, every stage is busy in every cycle. The hardware has 1 unit for each stage.

- A pipeline does not make 1 instruction faster. The first one still needs all the stages.
- After that, 1 instruction finishes in every cycle. This is more work done in the same time, so the overall performance of the system rises.
- With n instructions and s stages, a pipeline needs `s + n - 1` cycles. Without it, the job needs `n * s` cycles.

**Multi-core.** A multi-core processor has several cores, and each core has its own pipeline, registers and control unit. The cores work independently and in parallel, each on its own stream of instructions. If a job is shared out evenly, it ends when the busiest core ends. So the 2 ideas work together. Each core finishes more instructions because of its pipeline. The job is shorter because of the extra cores.

### Worked example

```java
public class Example {
    public static int cyclesPipelined(int instructions, int stages) {
        int cycles = stages;
        for (int i = 1; i < instructions; i++) {
            cycles++;
        }
        return cycles;
    }

    public static void main(String[] args) {
        int instructions = 8;
        int stages = 4;
        int without = instructions * stages;
        int pipelined = cyclesPipelined(instructions, stages);
        int busiest = instructions / 2;
        int twoCores = cyclesPipelined(busiest, stages);
        System.out.println("no pipeline: " + without + " cycles");
        System.out.println("pipeline: " + pipelined + " cycles");
        System.out.println("pipeline on 2 cores: " + twoCores + " cycles");
    }
}
```

Output:

```text
no pipeline: 32 cycles
pipeline: 11 cycles
pipeline on 2 cores: 7 cycles
```

### Walk through it

| Cycle | In the stages, fetch first | Done |
|---|---|---|
| 1 | I1 | none |
| 2 | I2, I1 | none |
| 3 | I3, I2, I1 | none |
| 4 | I4, I3, I2, I1 | I1 |
| 5 | I5, I4, I3, I2 | I2 |

I1 is done after 4 cycles. After that 1 more instruction is done in each cycle. 8 instructions end in cycle 4 + 7 = 11. 2 cores with 4 instructions each end in cycle 4 + 3 = 7.

### Watch out

- The first instruction takes all the stages, so a short job gains little. 1 instruction needs the same cycles with or without a pipeline.
- Use `s + n - 1`, not `s + n`. The first instruction already passes through the stages.
- When the instructions do not share out evenly, round up. The busiest core decides the end.
- More cores help only when the job can be split into separate streams of instructions.
