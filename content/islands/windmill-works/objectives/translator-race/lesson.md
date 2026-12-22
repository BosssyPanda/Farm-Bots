# Translator Race

A program must be translated before a computer can run it. The mill tests 2 translators on 1 program. lines is how many lines it has, and they are numbered from 0. The farm calls 3 methods.

- linesRun: errorLine is the line with an error, or -1 for none. It returns how many lines run before the program stops. A compiler finds the error first, so 0 lines run. An interpreter runs the lines before the error.
- compiledTime: a compiler translates each line once for 3 units, then each run costs 1 unit for each line. It returns the total units for all the runs.
- interpretedTime: an interpreter pays 4 units for each line on every run. It returns the total units for all the runs.

Example: lines 6 and errorLine 3: linesRun returns 0 for a compiler and 3 for an interpreter. Lines 5 and runs 4: compiledTime returns 35 and interpretedTime returns 80.

The code you start with returns 0.

## Lesson: Compilers and Interpreters (A1.4.1)

### Why here

A computer runs machine code, but people write source code. Something must translate 1 into the other. There are 2 classic ways, and a good developer picks the one that fits the job.

### Explain

A **compiler** translates the whole source code into machine code before the program runs. The result is an executable file. An **interpreter** reads the source code and runs it 1 statement at a time, translating as it goes.

To **evaluate** is to weigh both sides and give a judgement.

- **Error detection**: a compiler reports the errors of the whole program before anything runs. An interpreter runs the lines before the error and only then stops at it.
- **Translation time**: a compiler pays a wait first, then the program starts fast. An interpreter starts at once but pays again on every run.
- **Execution speed**: compiled machine code runs faster, since the translating is already done.
- **Portability**: an executable fits 1 kind of processor and system. Source code for an interpreter runs on any machine that has the interpreter.
- **Applicability**: how well a translator fits the job, as the 3 cases below show.

Java mixes both. The compiler turns source code into **bytecode**. Bytecode is a compact code for a virtual machine, the JVM. The JVM interprets the bytecode, so 1 file runs on any platform. **Just-in-time (JIT) compilation** adds speed. The JVM spots code that runs often and compiles it to machine code while the program runs.

For **rapid development and testing**, an interpreter wins: change a line and run it, with no waiting. For **performance-critical applications**, such as games, a compiler wins. For **cross-platform development**, an interpreter or a bytecode machine wins.

### Worked example

```java
public class Example {
    public static void main(String[] args) {
        int lines = 5;
        for (int runs = 1; runs <= 4; runs++) {
            int compiled = 3 * lines + runs * lines;
            int interpreted = 4 * lines * runs;
            System.out.println("runs " + runs + ": compiler " + compiled + ", interpreter " + interpreted);
        }
        int errorLine = 3;
        System.out.println("error on line " + errorLine + ": compiler runs 0 lines, interpreter runs " + errorLine);
    }
}
```

Output:

```text
runs 1: compiler 20, interpreter 20
runs 2: compiler 25, interpreter 40
runs 3: compiler 30, interpreter 60
runs 4: compiler 35, interpreter 80
error on line 3: compiler runs 0 lines, interpreter runs 3
```

### Walk through it

| Runs | Compiler | Interpreter | Better |
|---|---|---|---|
| 1 | 20 | 20 | tie |
| 2 | 25 | 40 | compiler |
| 4 | 35 | 80 | compiler |

The compiler pays 15 units to translate once. Each run then costs 5. The interpreter pays 20 on every run. A program that runs once gives a tie. The more it runs, the more the compiler saves. For an error on line 3, the compiler runs nothing and the interpreter runs 3 lines.

### Watch out

- Lines count from 0, so an error on line 3 means 3 lines ran before it.
- A compiler translates once, not on every run. Do not multiply the translating by the runs.
- No translator wins everywhere. A short script that runs once suits an interpreter. A program that runs millions of times suits a compiler.
- Bytecode is not machine code. A virtual machine must still translate it, which JIT compilation speeds up.
