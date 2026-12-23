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
import java.util.List;

/**
 * assembly-line (Signal Lighthouse, IB A1.1.6 pipelining in multi-core processors, HL): every instruction passes
 * through {@code stages} stages and each stage takes 1 cycle. The player writes {@code int cyclesWithout(int
 * instructions, int stages)} (instructions * stages), {@code int cyclesPipelined(int instructions, int stages)}
 * (stages + instructions - 1) and {@code int cyclesOnCores(int instructions, int stages, int cores)} (the instructions
 * are shared out as evenly as possible; each core has its own pipeline; the cycles of the busiest core). The harness
 * calls each method itself (wrapper none): case i calls METHODS.get(i % 3), and each check judges only its own
 * method's cases. Every case has at least 1 instruction, 3 stages and 1 core.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. cyclesWithout and cyclesPipelined: round 0 has 1
 * instruction (both answers equal the stages), the other rounds are random. cyclesOnCores: round 0 has 1 core (the
 * answer is the pipelined count), round 1 has at least as many cores as instructions (the busiest core gets 1),
 * round 2 divides exactly, round 3 leaves a remainder (the share is rounded up), the rest are random.
 */
public final class AssemblyLineChecks implements ObjectiveChecks {
    private static final String WITHOUT = "cyclesWithout";
    private static final String PIPELINED = "cyclesPipelined";
    private static final String CORES = "cyclesOnCores";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(WITHOUT, PIPELINED, CORES);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int stages = rng.nextInt(3, 6);
        int instructions = rng.nextInt(2, 21);
        if (!method.equals(CORES)) {
            if (round == 0) {
                instructions = 1;
            }
            return new Case(Values.count(instructions, "instruction", "instructions") + " and " + Values.count(stages, "stage", "stages"), Plot.of(1, 1),
                    Call.method(method, Call.of(instructions), Call.of(stages)));
        }
        int cores = rng.nextInt(1, 7);
        if (round == 0) {
            cores = 1;
        } else if (round == 1) {
            instructions = rng.nextInt(1, 6);
            cores = instructions + rng.nextInt(0, 3);
        } else if (round == 2) {
            cores = rng.nextInt(2, 6);
            instructions = cores * rng.nextInt(1, 5);
        } else if (round == 3) {
            cores = rng.nextInt(2, 6);
            instructions = cores * rng.nextInt(1, 5) + rng.nextInt(1, cores);
        }
        return new Case(Values.count(instructions, "instruction", "instructions") + ", " + Values.count(stages, "stage", "stages") + " and " + Values.count(cores, "core", "cores"), Plot.of(1, 1),
                Call.method(CORES, Call.of(instructions), Call.of(stages), Call.of(cores)));
    }

    private static int withoutOf(int instructions, int stages) {
        return instructions * stages;
    }

    private static int pipelinedOf(int instructions, int stages) {
        return stages + instructions - 1;
    }

    private static int coresOf(int instructions, int stages, int cores) {
        int busiest = (instructions + cores - 1) / cores;
        return pipelinedOf(busiest, stages);
    }

    /** run.call.expected: the cycles (an int). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        int instructions = kase.call().args().get(0).intValue();
        int stages = kase.call().args().get(1).intValue();
        if (method.equals(WITHOUT)) {
            return withoutOf(instructions, stages);
        }
        if (method.equals(PIPELINED)) {
            return pipelinedOf(instructions, stages);
        }
        return coresOf(instructions, stages, kase.call().args().get(2).intValue());
    }

    /** The shown test is the example of the task text: 8 instructions with 4 stages and no pipeline. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int instructions = 8;
        int stages = 4;
        return new Case(Values.count(instructions, "instruction", "instructions") + " and " + Values.count(stages, "stage", "stages"),
                Plot.of(1, 1), Call.method(WITHOUT, Call.of(instructions), Call.of(stages)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("without-right", "Wrong cycles without a pipeline", (state, result) -> judge(state, result, WITHOUT)),
                new Check("pipelined-right", "Wrong cycles with a pipeline", (state, result) -> judge(state, result, PIPELINED)),
                new Check("cores-right", "Wrong cycles on several cores", (state, result) -> judge(state, result, CORES)));
    }

    /** Judges the cases of one method; a case that called another method passes. */
    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int instructions = state.call().args().get(0).intValue();
        int stages = state.call().args().get(1).intValue();
        int want;
        String working;
        if (method.equals(WITHOUT)) {
            want = withoutOf(instructions, stages);
            working = "each of " + Values.count(instructions, "instruction", "instructions") + " needs all " + Values.count(stages, "stage", "stages") + " before the next one starts";
        } else if (method.equals(PIPELINED)) {
            want = pipelinedOf(instructions, stages);
            working = "the first instruction needs " + stages + " cycles, and each of the other " + (instructions - 1) + " ends 1 cycle later";
        } else {
            int cores = state.call().args().get(2).intValue();
            want = coresOf(instructions, stages, cores);
            int busiest = (instructions + cores - 1) / cores;
            working = "the busiest core gets " + Values.count(busiest, "instruction", "instructions") + " (the share rounded up), and its pipeline needs " + want + " cycles";
        }
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + state.returnedInt() + "; the right answer is " + want + ": " + working);
    }
}
