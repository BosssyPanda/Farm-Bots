package farmbots.islands.signallighthouse;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import farmbots.harness.Values;
import java.util.Arrays;
import java.util.List;

/**
 * fetch-and-run (Signal Lighthouse, IB A1.1.5 fetch, decode and execute): the memory is 8 whole numbers. Cells 0 to 3
 * hold the program and cells 4 to 7 hold data. An instruction is opcode * 10 + address: 0 halts, 1 loads ac from the
 * address, 2 adds the value at the address to ac, 3 stores ac at the address (always 4 to 7). pc and ac start at 0.
 * The player writes {@code int[] runMemory(int[] memory)} (the memory after the halt), {@code int cycles(int[] memory)}
 * (the cycles that ran, the one that fetches the halt included) and {@code int[] acTrace(int[] memory)} (ac after
 * each instruction that ran, the halt not included). The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 3), and each check judges only its own method's cases. Every program ends with a halt in cell 3
 * or earlier, so every run stops.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. Round 0 is a program that only halts, round 1 is LOAD then
 * STORE (a copy), round 2 is LOAD, ADD and STORE, the other rounds hold 1 to 3 random instructions with a random
 * opcode from 1 to 3. The data cells hold random numbers from 0 to 9.
 */
public final class FetchAndRunChecks implements ObjectiveChecks {
    private static final String RUN = "runMemory";
    private static final String CYCLES = "cycles";
    private static final String TRACE = "acTrace";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(RUN, CYCLES, TRACE);
    private static final int CELLS = 8;
    private static final int FIRST_DATA = 4;
    private static final int LOAD = 1;
    private static final int ADD = 2;
    private static final int STORE = 3;

    private static int instruction(int opcode, int address) {
        return opcode * 10 + address;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int[] memory = new int[CELLS];
        for (int i = FIRST_DATA; i < CELLS; i++) {
            memory[i] = rng.nextInt(0, 10);
        }
        int count = rng.nextInt(1, 4);
        int[] opcodes = new int[3];
        for (int i = 0; i < count; i++) {
            opcodes[i] = rng.nextInt(LOAD, STORE + 1);
        }
        if (round == 0) {
            count = 0;
        } else if (round == 1) {
            count = 2;
            opcodes[0] = LOAD;
            opcodes[1] = STORE;
        } else if (round == 2) {
            count = 3;
            opcodes[0] = LOAD;
            opcodes[1] = ADD;
            opcodes[2] = STORE;
        }
        for (int i = 0; i < count; i++) {
            memory[i] = instruction(opcodes[i], rng.nextInt(FIRST_DATA, CELLS));
        }
        return new Case("the memory " + Values.list(memory), Plot.of(1, 1), Call.method(method, Call.of(memory)));
    }

    /** The memory after the run, and the ac after each instruction, as {@code {memory, trace}}. */
    private static int[][] simulate(int[] start) {
        int[] memory = start.clone();
        int[] trace = new int[CELLS];
        int count = 0;
        int pc = 0;
        int ac = 0;
        while (memory[pc] != 0) {
            int ir = memory[pc];
            pc++;
            int opcode = ir / 10;
            int address = ir % 10;
            if (opcode == LOAD) {
                ac = memory[address];
            } else if (opcode == ADD) {
                ac = ac + memory[address];
            } else {
                memory[address] = ac;
            }
            trace[count] = ac;
            count++;
        }
        return new int[][] {memory, Arrays.copyOf(trace, count)};
    }

    private static int cyclesOf(int[] memory) {
        int count = 1;
        for (int pc = 0; memory[pc] != 0; pc++) {
            count++;
        }
        return count;
    }

    /** run.call.expected: the memory (an int[]), the cycles (an int) or the trace (an int[]). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        int[] memory = kase.call().args().get(0).intArray();
        if (method.equals(RUN)) {
            return simulate(memory)[0];
        }
        if (method.equals(CYCLES)) {
            return cyclesOf(memory);
        }
        return simulate(memory)[1];
    }

    /** The shown test is the example of the task text: LOAD, ADD, STORE, so the sum 7 appears in cell 6. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] memory = {14, 25, 36, 0, 4, 3, 0, 0};
        return new Case("the memory " + Values.list(memory), Plot.of(1, 1), Call.method(RUN, Call.of(memory)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("run-right", "Wrong memory after the run", FetchAndRunChecks::judgeRun),
                new Check("cycles-right", "Wrong number of cycles", FetchAndRunChecks::judgeCycles),
                new Check("trace-right", "Wrong accumulator trace", FetchAndRunChecks::judgeTrace));
    }

    private static void judgeRun(CaseState state, CheckResult result) {
        if (!state.call().name().equals(RUN)) {
            result.pass();
            return;
        }
        int[] memory = state.call().args().get(0).intArray();
        int[] want = simulate(memory)[0];
        int[] got = state.returnedIntArray();
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your runMemory method returned " + Values.list(got) + "; the right answer is "
                + Values.list(want) + ": run each instruction in order from pc 0 and write the value of ac where STORE says");
    }

    private static void judgeCycles(CaseState state, CheckResult result) {
        if (!state.call().name().equals(CYCLES)) {
            result.pass();
            return;
        }
        int[] memory = state.call().args().get(0).intArray();
        int want = cyclesOf(memory);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your cycles method returned " + state.returnedInt() + "; the right answer is "
                + want + ": every instruction is 1 cycle, and the cycle that fetches the 0 counts too");
    }

    private static void judgeTrace(CaseState state, CheckResult result) {
        if (!state.call().name().equals(TRACE)) {
            result.pass();
            return;
        }
        int[] memory = state.call().args().get(0).intArray();
        int[] want = simulate(memory)[1];
        int[] got = state.returnedIntArray();
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your acTrace method returned " + Values.list(got) + "; the right answer is "
                + Values.list(want) + ": the list holds ac after each instruction, and the HALT is not in it");
    }
}
