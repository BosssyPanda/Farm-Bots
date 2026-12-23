package farmbots.islands.observatory;

import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.ObjectiveChecks;
import java.util.List;

/**
 * pick-the-hardware (Observatory, IB A4.1.2 hardware for machine learning): the player writes
 * {@code int roundsNeeded(int work, int units)} (the work divided by the units, rounded up),
 * {@code int machinesNeeded(int dataGb, int machineGb)} (the data divided by the machine size, rounded up) and
 * {@code String bestDevice(int work, int maxRounds)} (the first of laptop 4, GPU 64 and TPU 256 units that needs at
 * most maxRounds rounds, else HPC). The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 3) and each check judges only its own method's cases. Only bestDevice rounds 4 and 5 sit on the edge: the laptop needs exactly maxRounds rounds, then the GPU.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: roundsNeeded and machinesNeeded round 0 divide exactly and
 * round 1 has less work than 1 device size (the answer is 1); bestDevice rounds 0 to 3 are made so that the answer is
 * the laptop, the GPU, the TPU and HPC in turn. The other rounds are random.
 */
public final class PickTheHardwareChecks implements ObjectiveChecks {
    private static final String ROUNDS = "roundsNeeded";
    private static final String MACHINES = "machinesNeeded";
    private static final String DEVICE = "bestDevice";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(ROUNDS, MACHINES, DEVICE);
    private static final List<String> NAMES = List.of("laptop", "GPU", "TPU");
    private static final List<Integer> UNITS = List.of(4, 64, 256);

    private static int ceilDiv(int amount, int size) {
        return (amount + size - 1) / size;
    }

    private static String deviceFor(int work, int maxRounds) {
        for (int i = 0; i < NAMES.size(); i++) {
            if (ceilDiv(work, UNITS.get(i)) <= maxRounds) {
                return NAMES.get(i);
            }
        }
        return "HPC";
    }

    private static boolean onTheEdge(int work, int maxRounds) {
        for (int units : UNITS) {
            if (ceilDiv(work, units) == maxRounds) {
                return true;
            }
        }
        return false;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(ROUNDS) || method.equals(MACHINES)) {
            int size = method.equals(ROUNDS) ? rng.nextInt(2, 300) : rng.nextInt(8, 100);
            int amount = round == 0 ? size * rng.nextInt(1, 6) : round == 1 ? rng.nextInt(1, size) : rng.nextInt(1, 400);
            String label = method.equals(ROUNDS) ? "the work " + amount + " and the units " + size : "the data " + amount + " GB and the machines of " + size + " GB";
            return new Case(label, Plot.of(1, 1), Call.method(method, Call.of(amount), Call.of(size)));
        }
        if (round == 4 || round == 5) {
            int units = round == 4 ? UNITS.get(0) : UNITS.get(1);
            int edgeRounds = rng.nextInt(2, round == 4 ? 21 : 8);
            return new Case("the work " + units * edgeRounds + " and the maxRounds " + edgeRounds, Plot.of(1, 1),
                    Call.method(DEVICE, Call.of(units * edgeRounds), Call.of(edgeRounds)));
        }
        int kind = round < 4 ? round : rng.nextInt(4);
        int maxRounds;
        int work;
        if (kind == 0) {
            maxRounds = rng.nextInt(2, 21);
            work = rng.nextInt(1, 4 * (maxRounds - 1) + 1);
        } else if (kind == 1) {
            maxRounds = rng.nextInt(2, 13);
            work = rng.nextInt(4 * maxRounds + 1, 64 * (maxRounds - 1) + 1);
        } else if (kind == 2) {
            maxRounds = rng.nextInt(2, 8);
            work = rng.nextInt(64 * maxRounds + 1, 256 * (maxRounds - 1) + 1);
        } else {
            maxRounds = rng.nextInt(1, 8);
            work = rng.nextInt(256 * maxRounds + 1, 256 * maxRounds + 700);
        }
        if (onTheEdge(work, maxRounds)) {
            work = work + 1;
        }
        return new Case("the work " + work + " and the maxRounds " + maxRounds, Plot.of(1, 1), Call.method(DEVICE, Call.of(work), Call.of(maxRounds)));
    }

    /** run.call.expected: the right number of rounds or machines (an int) or device (a String). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        int first = kase.call().args().get(0).intValue();
        int second = kase.call().args().get(1).intValue();
        if (method.equals(ROUNDS) || method.equals(MACHINES)) {
            return ceilDiv(first, second);
        }
        if (method.equals(DEVICE)) {
            return deviceFor(first, second);
        }
        return null;
    }

    /** The briefing's example: 10 operations, 4 at once, so 3 rounds (the last one only part full). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case("the work 10 and the units 4", Plot.of(1, 1), Call.method(ROUNDS, Call.of(10), Call.of(4)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("rounds-right", "Wrong number of rounds", (state, result) -> judgeNumber(state, result, ROUNDS)),
                new Check("machines-right", "Wrong number of machines", (state, result) -> judgeNumber(state, result, MACHINES)),
                new Check("device-right", "Wrong device", PickTheHardwareChecks::judgeDevice));
    }

    private static void judgeNumber(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int amount = state.call().args().get(0).intValue();
        int size = state.call().args().get(1).intValue();
        int want = ceilDiv(amount, size);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String unit = method.equals(ROUNDS) ? "operations on " + size + " units" : "GB on machines of " + size + " GB";
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + amount + " " + unit
                + " fill " + want + (method.equals(ROUNDS) ? " rounds" : " machines") + ", because a part round or a part machine still counts as a whole one");
    }

    private static void judgeDevice(CaseState state, CheckResult result) {
        if (!state.call().name().equals(DEVICE)) {
            result.pass();
            return;
        }
        int work = state.call().args().get(0).intValue();
        int maxRounds = state.call().args().get(1).intValue();
        String want = deviceFor(work, maxRounds);
        String got = state.returnedString();
        if (want.equals(got)) {
            result.pass();
            return;
        }
        result.fail("your bestDevice method returned \"" + got + "\"; the right answer is \"" + want + "\": the laptop needs " + ceilDiv(work, 4)
                + " rounds, the GPU " + ceilDiv(work, 64) + " and the TPU " + ceilDiv(work, 256) + ", and the answer is the first that needs at most " + maxRounds);
    }
}
