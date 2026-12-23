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
 * tiny-processor (Signal Lighthouse, IB A1.1.1 CPU components): a program is 2 lists, operations[i] and values[i].
 * The player writes {@code int alu(int operation, int a, int b)} (0 adds, 1 subtracts, 2 tests equal, 3 tests
 * greater than; the tests give 1 or 0), {@code int runProgram(int[] operations, int[] values)} (the accumulator
 * starts at 0 and becomes alu(operation, ac, value) for each instruction) and {@code int[] registers(...)} (the
 * list {pc, ir, ac} after the run: the length, the last operation and the accumulator). The harness calls each
 * method itself (wrapper none): case i calls METHODS.get(i % 3), and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. alu: the operation is the round modulo 4; round 1
 * subtracts a larger number (a negative answer), rounds 2 and 6 test equal numbers and unequal ones, rounds 3 and 7
 * test a greater number and equal ones (so a "greater or equal" test fails). Programs: round 0 only adds, round 1
 * adds and subtracts, from round 2 on each program ends with a logic operation, the others are random.
 */
public final class TinyProcessorChecks implements ObjectiveChecks {
    private static final String ALU = "alu";
    private static final String PROGRAM = "runProgram";
    private static final String REGISTERS = "registers";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(ALU, PROGRAM, REGISTERS);
    private static final int OPERATIONS = 4;
    private static final int FEWEST = 2;
    private static final int MOST = 6;
    private static final int TEN = 10;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(ALU)) {
            int operation = round % OPERATIONS;
            int a = rng.nextInt(0, TEN);
            int b = rng.nextInt(0, TEN);
            if (round == 1) {
                a = rng.nextInt(0, TEN - 1);
                b = rng.nextInt(a + 1, TEN);
            } else if (round == 2) {
                b = a;
            } else if (round == 6 && a == b) {
                b = (a + 1) % TEN;
            } else if (round == 3) {
                a = rng.nextInt(1, TEN);
                b = rng.nextInt(0, a);
            } else if (round == 7) {
                b = a;
            }
            return new Case("operation " + operation + " with a " + a + " and b " + b, Plot.of(1, 1),
                    Call.method(ALU, Call.of(operation), Call.of(a), Call.of(b)));
        }
        int n = rng.nextInt(FEWEST, MOST + 1);
        int[] operations = new int[n];
        int[] values = new int[n];
        for (int i = 0; i < n; i++) {
            if (round == 0) {
                operations[i] = 0;
            } else if (round == 1) {
                operations[i] = rng.nextInt(2);
            } else {
                operations[i] = rng.nextInt(OPERATIONS);
            }
            values[i] = rng.nextInt(0, TEN);
        }
        if (round >= 2) {
            operations[n - 1] = 2 + rng.nextInt(2);
        }
        return new Case("operations " + Values.list(operations) + " and values " + Values.list(values), Plot.of(1, 1),
                Call.method(method, Call.of(operations), Call.of(values)));
    }

    private static int aluOf(int operation, int a, int b) {
        if (operation == 0) {
            return a + b;
        }
        if (operation == 1) {
            return a - b;
        }
        if (operation == 2) {
            return a == b ? 1 : 0;
        }
        return a > b ? 1 : 0;
    }

    private static int programOf(int[] operations, int[] values) {
        int ac = 0;
        for (int pc = 0; pc < operations.length; pc++) {
            ac = aluOf(operations[pc], ac, values[pc]);
        }
        return ac;
    }

    private static int[] registersOf(int[] operations, int[] values) {
        return new int[] {operations.length, operations[operations.length - 1], programOf(operations, values)};
    }

    /** run.call.expected: the alu answer or the accumulator (an int), or {pc, ir, ac} (an int[]). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(ALU)) {
            return aluOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue(), kase.call().args().get(2).intValue());
        }
        int[] operations = kase.call().args().get(0).intArray();
        int[] values = kase.call().args().get(1).intArray();
        if (method.equals(PROGRAM)) {
            return programOf(operations, values);
        }
        return registersOf(operations, values);
    }

    /** The shown test is the example of the task text: operation 2 (test equal) on 4 and 4. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case("operation 2 with a 4 and b 4", Plot.of(1, 1), Call.method(ALU, Call.of(2), Call.of(4), Call.of(4)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("alu-right", "Wrong ALU answer", TinyProcessorChecks::judgeAlu),
                new Check("program-right", "Wrong program result", TinyProcessorChecks::judgeProgram),
                new Check("registers-right", "Wrong registers", TinyProcessorChecks::judgeRegisters));
    }

    private static void judgeAlu(CaseState state, CheckResult result) {
        if (!state.call().name().equals(ALU)) {
            result.pass();
            return;
        }
        int operation = state.call().args().get(0).intValue();
        int a = state.call().args().get(1).intValue();
        int b = state.call().args().get(2).intValue();
        int want = aluOf(operation, a, b);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        String kind = operation == 0 ? "adds" : operation == 1 ? "subtracts b from a" : operation == 2 ? "returns 1 when a equals b, else 0" : "returns 1 when a is greater than b, else 0";
        result.fail("your alu method returned " + state.returnedInt()
                + "; the right answer is " + want + ": operation " + operation + " " + kind);
    }

    private static void judgeProgram(CaseState state, CheckResult result) {
        if (!state.call().name().equals(PROGRAM)) {
            result.pass();
            return;
        }
        int[] operations = state.call().args().get(0).intArray();
        int[] values = state.call().args().get(1).intArray();
        int want = programOf(operations, values);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        StringBuilder steps = new StringBuilder();
        int ac = 0;
        for (int pc = 0; pc < operations.length; pc++) {
            ac = aluOf(operations[pc], ac, values[pc]);
            steps.append(pc == 0 ? "" : ", ").append(ac);
        }
        result.fail("your runProgram method returned " + state.returnedInt() + "; the right answer is " + want
                + ": ac starts at 0 and after each instruction it is " + steps + " (each step is alu(operation, ac, value))");
    }

    private static void judgeRegisters(CaseState state, CheckResult result) {
        if (!state.call().name().equals(REGISTERS)) {
            result.pass();
            return;
        }
        int[] operations = state.call().args().get(0).intArray();
        int[] values = state.call().args().get(1).intArray();
        int[] want = registersOf(operations, values);
        int[] got = state.returnedIntArray();
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your registers method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": pc is the place of the next instruction (the length of the list), ir is the last operation and ac is the result");
    }
}
