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
 * chip-race (Signal Lighthouse, IB A1.1.3 CPU and GPU compared, HL): a job has items and each item needs steps.
 * The CPU has 4 cores and needs 1 tick per step, the GPU has 16 cores and needs 3 ticks per step, and each core
 * takes 1 item per round. The player writes {@code int cpuTicks(int items, int steps)}, {@code int gpuTicks(...)},
 * {@code String faster(int items, int steps)} ("CPU" or "GPU", the chip with fewer ticks) and {@code int
 * teamTicks(int items, int steps, int cpuItems)} (the CPU takes cpuItems, the GPU the rest, at the same time; the
 * larger of the 2 results; a chip with no items needs 0 ticks). The harness calls each method itself (wrapper none):
 * case i calls METHODS.get(i % 4), and each check judges only its own method's cases. Every case has at least 1
 * item and 1 step, and no faster case is a tie except round 2 (in the other rounds the items are raised until the 2 chips
 * differ).
 *
 * <p>Rounds (case index / 4), the same shape on every seed. cpuTicks: round 0 fits 1 round, round 1 divides exactly,
 * round 2 leaves 1 item over. gpuTicks: the same shapes with 16 cores. faster: round 0 has 1 to 4 items (the CPU
 * wins), round 1 has 41 to 64 items (the GPU wins), round 2 has 9 to 12 items, a tie that the CPU wins (the GPU must need fewer ticks). teamTicks: round 0 gives the GPU everything, round 1 gives the
 * CPU everything, round 2 splits so that both chips work. The other rounds are random.
 */
public final class ChipRaceChecks implements ObjectiveChecks {
    private static final String CPU = "cpuTicks";
    private static final String GPU = "gpuTicks";
    private static final String FASTER = "faster";
    private static final String TEAM = "teamTicks";
    /** Case i calls METHODS.get(i % 4). */
    private static final List<String> METHODS = List.of(CPU, GPU, FASTER, TEAM);
    private static final int CPU_CORES = 4;
    private static final int GPU_CORES = 16;
    private static final int CPU_TICKS = 1;
    private static final int GPU_TICKS = 3;
    private static final int MOST_ITEMS = 64;
    private static final int MOST_STEPS = 8;
    /** faster round 2 is a tie: 9 to 12 items need 3 rounds on the CPU and 1 round of 3 ticks on the GPU. */
    private static final int TIE_ROUND = 2;
    private static final int TIE_LOW = 9;
    private static final int TIE_HIGH = 12;

    private static int roundsOf(int items, int cores) {
        return (items + cores - 1) / cores;
    }

    private static int cpuOf(int items, int steps) {
        return roundsOf(items, CPU_CORES) * steps * CPU_TICKS;
    }

    private static int gpuOf(int items, int steps) {
        return roundsOf(items, GPU_CORES) * steps * GPU_TICKS;
    }

    private static String fasterOf(int items, int steps) {
        return gpuOf(items, steps) < cpuOf(items, steps) ? "GPU" : "CPU";
    }

    private static int teamOf(int items, int steps, int cpuItems) {
        return Math.max(cpuOf(cpuItems, steps), gpuOf(items - cpuItems, steps));
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int steps = rng.nextInt(1, MOST_STEPS + 1);
        int items = rng.nextInt(1, MOST_ITEMS + 1);
        if (method.equals(CPU) || method.equals(GPU)) {
            int cores = method.equals(CPU) ? CPU_CORES : GPU_CORES;
            if (round == 0) {
                items = rng.nextInt(1, cores + 1);
            } else if (round == 1) {
                items = cores * rng.nextInt(1, MOST_ITEMS / cores + 1);
            } else if (round == 2) {
                items = cores * rng.nextInt(1, MOST_ITEMS / cores) + 1;
            }
            return new Case(Values.count(items, "item", "items") + " with " + Values.count(steps, "step", "steps"), Plot.of(1, 1), Call.method(method, Call.of(items), Call.of(steps)));
        }
        if (method.equals(FASTER)) {
            if (round == 0) {
                items = rng.nextInt(1, CPU_CORES + 1);
            } else if (round == 1) {
                items = rng.nextInt(41, MOST_ITEMS + 1);
            }
            if (round == TIE_ROUND) {
                items = rng.nextInt(TIE_LOW, TIE_HIGH + 1);
            }
            while (round != TIE_ROUND && cpuOf(items, steps) == gpuOf(items, steps)) {
                items++;
            }
            return new Case(Values.count(items, "item", "items") + " with " + Values.count(steps, "step", "steps"), Plot.of(1, 1), Call.method(FASTER, Call.of(items), Call.of(steps)));
        }
        items = rng.nextInt(8, MOST_ITEMS + 1);
        int cpuItems = rng.nextInt(0, items + 1);
        if (round == 0) {
            cpuItems = 0;
        } else if (round == 1) {
            cpuItems = items;
        } else if (round == 2) {
            cpuItems = rng.nextInt(items / 4, items / 2 + 1);
            if (cpuItems == 0) {
                cpuItems = 1;
            }
        }
        return new Case(Values.count(items, "item", "items") + " with " + Values.count(steps, "step", "steps") + ", " + cpuItems + " of them on the CPU", Plot.of(1, 1),
                Call.method(TEAM, Call.of(items), Call.of(steps), Call.of(cpuItems)));
    }

    /** run.call.expected: the ticks (an int) or the name of the faster chip (a String). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        int items = kase.call().args().get(0).intValue();
        int steps = kase.call().args().get(1).intValue();
        if (method.equals(CPU)) {
            return cpuOf(items, steps);
        }
        if (method.equals(GPU)) {
            return gpuOf(items, steps);
        }
        if (method.equals(FASTER)) {
            return fasterOf(items, steps);
        }
        return teamOf(items, steps, kase.call().args().get(2).intValue());
    }

    /** The shown test is the example of the task text: 20 items with 5 steps on the CPU. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int items = 20;
        int steps = 5;
        return new Case(Values.count(items, "item", "items") + " with " + Values.count(steps, "step", "steps"), Plot.of(1, 1),
                Call.method(CPU, Call.of(items), Call.of(steps)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("cpu-right", "Wrong CPU ticks", (state, result) -> judgeTicks(state, result, CPU)),
                new Check("gpu-right", "Wrong GPU ticks", (state, result) -> judgeTicks(state, result, GPU)),
                new Check("faster-right", "Wrong faster chip", ChipRaceChecks::judgeFaster),
                new Check("team-right", "Wrong team ticks", (state, result) -> judgeTicks(state, result, TEAM)));
    }

    /** Judges the tick cases of one method; a case that called another method passes. */
    private static void judgeTicks(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int items = state.call().args().get(0).intValue();
        int steps = state.call().args().get(1).intValue();
        int want;
        String working;
        if (method.equals(CPU)) {
            want = cpuOf(items, steps);
            working = "the 4 CPU cores need " + Values.count(roundsOf(items, CPU_CORES), "round", "rounds") + ", each with " + Values.count(steps, "step", "steps") + " of 1 tick";
        } else if (method.equals(GPU)) {
            want = gpuOf(items, steps);
            working = "the 16 GPU cores need " + Values.count(roundsOf(items, GPU_CORES), "round", "rounds") + ", each with " + Values.count(steps, "step", "steps") + " of 3 ticks";
        } else {
            int cpuItems = state.call().args().get(2).intValue();
            want = teamOf(items, steps, cpuItems);
            working = "the CPU needs " + Values.count(cpuOf(cpuItems, steps), "tick", "ticks") + " for " + Values.count(cpuItems, "item", "items") + " and the GPU needs "
                    + Values.count(gpuOf(items - cpuItems, steps), "tick", "ticks") + " for " + Values.count(items - cpuItems, "item", "items") + ", and the job ends with the slower chip";
        }
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + state.returnedInt() + "; the right answer is " + want + ": " + working);
    }

    private static void judgeFaster(CaseState state, CheckResult result) {
        if (!state.call().name().equals(FASTER)) {
            result.pass();
            return;
        }
        int items = state.call().args().get(0).intValue();
        int steps = state.call().args().get(1).intValue();
        String want = fasterOf(items, steps);
        if (want.equals(state.returnedString())) {
            result.pass();
            return;
        }
        result.fail("your faster method returned \"" + state.returnedString() + "\"; the CPU needs " + Values.count(cpuOf(items, steps), "tick", "ticks") + " and the GPU needs "
                + Values.count(gpuOf(items, steps), "tick", "ticks") + ", so the right answer is \"" + want + "\"");
    }
}
