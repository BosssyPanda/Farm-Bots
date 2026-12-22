# Tiny Processor

The lighthouse runs on a small computer. A program for it is 2 lists with 1 entry for each instruction. operations[i] says what to do. values[i] says which number to use. The farm calls 3 methods with them.

- alu: does 1 job on 2 numbers, a and b. The operation says which job (table below).
- runProgram: the accumulator ac starts at 0. For each instruction, in order, ac becomes the answer of alu for that operation, ac and that value. The method returns ac when the program ends.
- registers: runs the same program and returns 3 numbers: pc, ir and ac. pc is the place of the next instruction. ir is the operation that ran last. ac is the result.

| Operation | Kind | alu returns |
|---|---|---|
| 0 | arithmetic | a + b |
| 1 | arithmetic | a - b |
| 2 | logic | 1 when a equals b, else 0 |
| 3 | logic | 1 when a is greater than b, else 0 |

Example: operations {0, 0, 1, 2} and values {3, 4, 2, 5}. ac goes 3, 7, 5, then 1, because 5 equals 5. registers returns {4, 2, 1}. Every program has at least 2 instructions.

The code you start with returns 0 from alu and runProgram, and a list of 3 zeros from registers.

## Lesson: CPU Parts (A1.1.1)

### Why here

The lighthouse computer runs every program on a CPU. To follow a program, Bossy must know which part of the chip does which job. Then a slow or wrong result can be traced to its part.

### Explain

The **CPU** (central processing unit) is the chip that runs the instructions of a program. Its parts work together on every instruction.

- The **ALU** (arithmetic logic unit) does the sums. It does arithmetic, such as adding. It also does logic: a test with the answer true or false, such as "is a equal to b?".
- The **CU** (control unit) directs the work. It reads an instruction, works out what it asks and tells the other parts what to do and when.
- **Registers** are tiny stores inside the CPU. They are the fastest memory in a computer, and each has 1 job (table below).
- **Buses** are sets of wires that carry bits between the parts. The **address bus** carries a memory address from the CPU to memory. The **data bus** carries data, in both directions. The **control bus** carries signals such as read, write and wait.
- A **single core processor** has 1 core: 1 CU, 1 ALU and 1 set of registers. It runs 1 stream of instructions at a time. A **multi-core processor** has several cores, so it runs several streams at the same time.
- A **co-processor** is an extra chip built for 1 kind of job, such as graphics or sound. The CPU hands that job over.

| Register | Short name | It holds |
|---|---|---|
| program counter | PC | the place of the next instruction |
| instruction register | IR | the instruction that runs now |
| memory address register | MAR | the address in memory to read or write |
| memory data register | MDR | the data that was read, or will be written |
| accumulator | AC | the result of the ALU |

**How the parts interact.** The CU copies the instruction at the address in the PC into the IR. Then it tells the ALU what to do. The ALU works on the AC and the data in the MDR, and leaves its answer in the AC.

How the parts connect:

```text
+--------------------------------+
| CPU                            |
|   CU  <---->  ALU              |
|   registers: PC IR MAR MDR AC  |
+----+-----------+-----------+---+
     | address   | data      | control
     +-----------+-----------+------> memory
```

### Worked example

```java
public class Example {
    public static int alu(int operation, int a, int b) {
        if (operation == 0) {
            return a + b;
        }
        if (operation == 1) {
            return a - b;
        }
        if (a == b) {
            return 1;
        }
        return 0;
    }

    public static void main(String[] args) {
        int[] operations = {0, 0, 1, 2};
        int[] values = {3, 4, 2, 5};
        int ac = 0;
        for (int pc = 0; pc < operations.length; pc++) {
            int ir = operations[pc];
            ac = alu(ir, ac, values[pc]);
            System.out.println("pc " + pc + ", ir " + ir + ", ac " + ac);
        }
    }
}
```

Output:

```text
pc 0, ir 0, ac 3
pc 1, ir 0, ac 7
pc 2, ir 1, ac 5
pc 3, ir 2, ac 1
```

### Walk through it

| pc | ir | What the ALU does |
|---|---|---|
| 0 | 0 | adds: 0 + 3 = 3 |
| 1 | 0 | adds: 3 + 4 = 7 |
| 2 | 1 | subtracts: 7 - 2 = 5 |
| 3 | 2 | logic test: 5 equals 5, so 1 |

The loop plays the control unit: it reads instruction pc into ir and tells alu what to do. The method alu is the ALU and ac is the accumulator. After the last instruction pc is 4, the place where no instruction exists.

### Watch out

- The accumulator starts at 0. A value left over from an earlier program would change every result.
- Pass ac into alu and store the answer back in ac. Otherwise each instruction forgets the one before.
- pc is the place of the next instruction. After the last one it equals the length of the list, not the length minus 1.
- The ALU decides nothing. It does the operation that the control unit asks for.
