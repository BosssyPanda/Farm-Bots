package farmbots.islands.homefarm;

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
 * field-setup (Home Farm, IB B1.1.2 computational thinking): the cost in coins to set up a rectangular field,
 * width by height metres, each 1 to 50. The player writes four methods, all {@code (int width, int height)}
 * returning int: {@code fenceCost} (3 coins a metre of fence, the fence is 2 * (width + height)), {@code seedCost}
 * (2 coins a square metre), {@code gateCost} (25 coins when the fence is longer than 40 metres, else 10) and
 * {@code setupCost} (the three added). The harness calls each method itself (four HARNESS requiresMethod rules;
 * wrapper none): case i calls fenceCost, seedCost, gateCost, setupCost for i % 4 = 0, 1, 2, 3, and each check
 * judges only its own method's cases.
 *
 * <p>Rounds (case index / 4), the same on every seed for every method: round 0 a 1 by 1 field; round 1 a fence of
 * exactly 40 metres (the small gate); round 2 a fence of 42 metres (the big gate); round 3 a 50 by 50 field;
 * rounds 4 and 5 random sides from 1 to 50. The starter returns 0 everywhere, so it fails fence-right on case 0.
 */
public final class FieldSetupChecks implements ObjectiveChecks {
    private static final String FENCE = "fenceCost";
    private static final String SEED = "seedCost";
    private static final String GATE = "gateCost";
    private static final String SETUP = "setupCost";
    private static final List<String> METHODS = List.of(FENCE, SEED, GATE, SETUP);
    private static final int MAX_SIDE = 50;
    private static final int FENCE_COINS = 3;
    private static final int SEED_COINS = 2;
    private static final int BIG_GATE_ABOVE = 40;
    private static final int BIG_GATE = 25;
    private static final int SMALL_GATE = 10;
    private static final int SMALL_GATE_HALF = 20;
    private static final int BIG_GATE_HALF = 21;
    private static final int LARGEST_ROUND = 3;
    private static final int SMALLEST_ROUND = 0;
    private static final int EDGE_SMALL_ROUND = 1;
    private static final int EDGE_BIG_ROUND = 2;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int width;
        int height;
        if (round == SMALLEST_ROUND) {
            width = 1;
            height = 1;
        } else if (round == EDGE_SMALL_ROUND) {
            width = rng.nextInt(1, SMALL_GATE_HALF);
            height = SMALL_GATE_HALF - width;
        } else if (round == EDGE_BIG_ROUND) {
            width = rng.nextInt(1, SMALL_GATE_HALF + 1);
            height = BIG_GATE_HALF - width;
        } else if (round == LARGEST_ROUND) {
            width = MAX_SIDE;
            height = MAX_SIDE;
        } else {
            width = rng.nextInt(1, MAX_SIDE + 1);
            height = rng.nextInt(1, MAX_SIDE + 1);
        }
        return new Case("a field " + Values.count(width, "metre", "metres") + " wide and " + Values.count(height, "metre", "metres") + " high", Plot.of(1, 1),
                Call.method(method, Call.of(width), Call.of(height)));
    }

    private static int fenceLength(int width, int height) {
        return 2 * (width + height);
    }

    private static int fenceCost(int width, int height) {
        return FENCE_COINS * fenceLength(width, height);
    }

    private static int seedCost(int width, int height) {
        return SEED_COINS * width * height;
    }

    private static int gateCost(int width, int height) {
        return fenceLength(width, height) > BIG_GATE_ABOVE ? BIG_GATE : SMALL_GATE;
    }

    private static int setupCost(int width, int height) {
        return fenceCost(width, height) + seedCost(width, height) + gateCost(width, height);
    }

    /** run.call.expected: the called cost method's value for the case's width and height, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int width = kase.call().args().get(0).intValue();
        int height = kase.call().args().get(1).intValue();
        String method = kase.call().name();
        if (method.equals(FENCE)) {
            return fenceCost(width, height);
        }
        if (method.equals(SEED)) {
            return seedCost(width, height);
        }
        if (method.equals(GATE)) {
            return gateCost(width, height);
        }
        if (method.equals(SETUP)) {
            return setupCost(width, height);
        }
        return null;
    }

    /**
     * The call the board shows: fenceCost(3, 4), the starter's own example (14 metres of fence at 3 coins is 42).
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int width = 3;
        int height = 4;
        return new Case("a field " + Values.count(width, "metre", "metres") + " wide and " + Values.count(height, "metre", "metres") + " high",
                Plot.of(1, 1), Call.method(FENCE, Call.of(width), Call.of(height)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("fence-right", "Wrong fence cost", FieldSetupChecks::fenceRight),
                new Check("seed-right", "Wrong seed cost", FieldSetupChecks::seedRight),
                new Check("gate-right", "Wrong gate cost", FieldSetupChecks::gateRight),
                new Check("setup-right", "Wrong setup cost", FieldSetupChecks::setupRight));
    }

    /** True when the case calls this method; any other case passes the judge that asks. */
    private static boolean judges(CaseState state, String method) {
        return state.call().name().equals(method);
    }

    private static void fenceRight(CaseState state, CheckResult result) {
        if (!judges(state, FENCE)) {
            result.pass();
            return;
        }
        int width = state.call().args().get(0).intValue();
        int height = state.call().args().get(1).intValue();
        int want = fenceCost(width, height);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your fenceCost method returned " + got + "; the right answer is " + want + ": the fence is 2 * ("
                + width + " + " + height + ") = " + fenceLength(width, height) + " metres at " + FENCE_COINS + " coins, so " + want);
    }

    private static void seedRight(CaseState state, CheckResult result) {
        if (!judges(state, SEED)) {
            result.pass();
            return;
        }
        int width = state.call().args().get(0).intValue();
        int height = state.call().args().get(1).intValue();
        int want = seedCost(width, height);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your seedCost method returned " + got + "; the right answer is " + want + ": the field is "
                + width + " * " + height + " = " + Values.count(width * height, "square metre", "square metres") + " at " + SEED_COINS + " coins, so " + want);
    }

    private static void gateRight(CaseState state, CheckResult result) {
        if (!judges(state, GATE)) {
            result.pass();
            return;
        }
        int width = state.call().args().get(0).intValue();
        int height = state.call().args().get(1).intValue();
        int want = gateCost(width, height);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        int length = fenceLength(width, height);
        String rule = length > BIG_GATE_ABOVE
                ? "that is more than " + BIG_GATE_ABOVE + ", so the big gate costs " + BIG_GATE
                : "that is not more than " + BIG_GATE_ABOVE + ", so the small gate costs " + SMALL_GATE;
        result.fail("your gateCost method returned " + got + "; the right answer is " + want + ": the fence is 2 * ("
                + width + " + " + height + ") = " + length + " metres, " + rule);
    }

    private static void setupRight(CaseState state, CheckResult result) {
        if (!judges(state, SETUP)) {
            result.pass();
            return;
        }
        int width = state.call().args().get(0).intValue();
        int height = state.call().args().get(1).intValue();
        int want = setupCost(width, height);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your setupCost method returned " + got + "; the right answer is " + want + ": fence "
                + fenceCost(width, height) + " + seed " + seedCost(width, height) + " + gate " + gateCost(width, height)
                + " = " + want);
    }
}
