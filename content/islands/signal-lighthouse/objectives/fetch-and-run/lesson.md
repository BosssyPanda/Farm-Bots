# Fetch and Run

The lighthouse computer keeps its program and its data in 1 memory: a list of 8 whole numbers. Cells 0 to 3 hold the program and cells 4 to 7 hold data. An instruction is a number with 2 digits. The tens digit is the opcode and the units digit is an address, from 4 to 7. The accumulator ac starts at 0 and the program counter pc starts at 0.

| Opcode | Name | What it does |
|---|---|---|
| 0 | HALT | stops the program |
| 1 | LOAD | ac becomes the value at the address |
| 2 | ADD | the value at the address is added to ac |
| 3 | STORE | the value of ac is written to the address |

Each cycle fetches the instruction at pc, decodes it and executes it. The program always ends with a HALT in cell 3 or earlier. No instruction writes to cells 0 to 3. The farm calls 3 methods with the memory.

- runMemory: returns the memory after the program has stopped.
- cycles: returns how many cycles ran. The cycle that fetches HALT counts.
- acTrace: returns the value of ac after each instruction that ran, in order. The HALT cycle is not in the list.

Example: memory {14, 25, 36, 0, 4, 3, 0, 0}. LOAD 4 gives ac 4, ADD 5 gives 7 and STORE 6 writes 7. runMemory returns {14, 25, 36, 0, 4, 3, 7, 0}, cycles returns 4 and acTrace returns {4, 7, 7}.

The code you start with already holds the cycle in runMemory, cycles and acTrace, finished. You write the 9 lines of execute, so the memory comes back unchanged until you do.

## Lesson: Fetch, Decode, Execute (A1.1.5)

### Why here

Every program on the lighthouse computer is run 1 instruction at a time. The CPU repeats the same 3 steps for each one. Bossy needs them in order to follow what the registers and buses do.

### Explain

A program is stored in memory as **machine language**: numbers that the CPU can run. An instruction has an **opcode**, which says what to do, and an **operand**, such as the address of a value. The CPU runs it in the **fetch, decode and execute cycle**.

| Phase | What happens | Registers and buses |
|---|---|---|
| Fetch | The CPU gets the next instruction from memory | PC, MAR, MDR, IR |
| Decode | The control unit works out what the instruction asks | IR |
| Execute | The CPU does it | ALU, AC, memory |

**Fetch.** The address in the program counter (PC) is copied to the memory address register (MAR). The address bus carries it to memory, and the control bus carries a read signal. Memory sends the instruction back on the data bus, and it lands in the memory data register (MDR). It is copied to the instruction register (IR). The PC then moves on by 1.

**Decode.** The control unit splits the IR into its opcode and its operand, and works out which action is asked.

**Execute.** The CPU does the action. An ALU job, such as adding, ends in the accumulator (AC). A LOAD or STORE uses the buses again. The address bus carries the operand address. The data bus carries the value. The control bus says read or write.

Then the cycle starts again with the new PC. A CPU repeats it billions of times each second.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int[] memory = {14, 25, 36, 0, 4, 3, 0, 0};
        int pc = 0;
        int ac = 0;
        while (memory[pc] != 0) {
            int mar = pc;
            int mdr = memory[mar];
            int ir = mdr;
            pc++;
            int opcode = ir / 10;
            int address = ir % 10;
            if (opcode == 1) {
                ac = memory[address];
            } else if (opcode == 2) {
                ac = ac + memory[address];
            } else {
                memory[address] = ac;
            }
            System.out.println("ir " + ir + ", pc " + pc + ", ac " + ac);
        }
        System.out.println("memory[6] is " + memory[6]);
    }
}
```

Output:

```text
ir 14, pc 1, ac 4
ir 25, pc 2, ac 7
ir 36, pc 3, ac 7
memory[6] is 7
```

### Walk through it

| Cycle | Fetch | Decode | Execute |
|---|---|---|---|
| 1 | ir 14 | LOAD, address 4 | ac = 4 |
| 2 | ir 25 | ADD, address 5 | ac = 4 + 3 = 7 |
| 3 | ir 36 | STORE, address 6 | memory[6] = 7 |
| 4 | 0 | HALT | the cycle stops |

In every cycle pc grows by 1 right after the fetch. The loop stops when the fetch finds a 0, which is HALT.

### Watch out

- pc moves on during the fetch, before the instruction runs. It then points to the next instruction.
- The operand is an address, not the value. LOAD 4 reads the value in cell 4.
- LOAD replaces ac. ADD adds to ac.
- Instructions and data share 1 memory, so both travel on the same data bus.
