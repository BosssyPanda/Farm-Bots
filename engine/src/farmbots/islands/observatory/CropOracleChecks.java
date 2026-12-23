package farmbots.islands.observatory;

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
 * crop-oracle (Observatory, IB A4.3.1 linear regression): the player fits the least-squares line
 * harvest = slope * rain + intercept to past pairs with {@code double slope(int[] rain, int[] harvest)},
 * {@code double intercept(int[] rain, int[] harvest)} and
 * {@code double predict(int[] rain, int[] harvest, int nextRain)}. The harness calls each method itself (wrapper
 * none): case i calls METHODS.get(i % 3) in the order slope, intercept, predict, and round = i / 3 (8 rounds
 * each). Doubles are compared to a relative 1e-6. Cases have 2 to 8 pairs, rain 0 to 50 with at least two
 * different rain values (so the bottom of the slope fraction is never 0), harvest 0 to 200, nextRain 0 to 60.
 *
 * <p>Pinned rounds, all three methods, the same shape on every seed: 0 exactly two pairs with different
 * harvests, 1 five pairs exactly on harvest = 3 * rain + 4, 2 every harvest the same, 3 a falling line
 * harvest = 200 - 3 * rain. The other rounds are random. The starter returns 0.0, so it fails slope-right on
 * case 0, whose slope is not 0.
 */
public final class CropOracleChecks implements ObjectiveChecks {
    private static final String SLOPE = "slope";
    private static final String INTERCEPT = "intercept";
    private static final String PREDICT = "predict";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(SLOPE, INTERCEPT, PREDICT);
    private static final int FEWEST_PAIRS = 2;
    private static final int MOST_PAIRS = 8;
    private static final int MOST_RAIN = 50;
    private static final int MOST_HARVEST = 200;
    private static final int MOST_NEXT_RAIN = 60;
    private static final int ROUND_ONE = 1;
    private static final int ROUND_TWO = 2;
    private static final int ROUND_THREE = 3;
    private static final int LINE_PAIRS = 5;
    private static final double TOLERANCE = 1e-6;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int[] rain;
        int[] harvest;
        switch (round) {
            case 0:
                rain = variedRain(rng, FEWEST_PAIRS);
                harvest = new int[FEWEST_PAIRS];
                harvest[0] = rng.nextInt(MOST_HARVEST + 1);
                harvest[1] = (harvest[0] + rng.nextInt(1, MOST_HARVEST + 1)) % (MOST_HARVEST + 1);
                break;
            case ROUND_ONE:
                rain = variedRain(rng, LINE_PAIRS);
                harvest = new int[LINE_PAIRS];
                for (int i = 0; i < LINE_PAIRS; i++) {
                    harvest[i] = 3 * rain[i] + 4;
                }
                break;
            case ROUND_TWO: {
                rain = variedRain(rng, rng.nextInt(FEWEST_PAIRS, MOST_PAIRS + 1));
                harvest = new int[rain.length];
                int same = rng.nextInt(MOST_HARVEST + 1);
                for (int i = 0; i < harvest.length; i++) {
                    harvest[i] = same;
                }
                break;
            }
            case ROUND_THREE:
                rain = variedRain(rng, rng.nextInt(FEWEST_PAIRS, MOST_PAIRS + 1));
                harvest = new int[rain.length];
                for (int i = 0; i < rain.length; i++) {
                    harvest[i] = MOST_HARVEST - 3 * rain[i];
                }
                break;
            default:
                rain = variedRain(rng, rng.nextInt(FEWEST_PAIRS, MOST_PAIRS + 1));
                harvest = new int[rain.length];
                for (int i = 0; i < rain.length; i++) {
                    harvest[i] = rng.nextInt(MOST_HARVEST + 1);
                }
                break;
        }
        String label = "the rain " + Values.list(rain) + " and harvest " + Values.list(harvest);
        if (method.equals(PREDICT)) {
            int nextRain = rng.nextInt(MOST_NEXT_RAIN + 1);
            return new Case(label + " and next rain " + nextRain, Plot.of(1, 1),
                    Call.method(PREDICT, Call.of(rain), Call.of(harvest), Call.of(nextRain)));
        }
        return new Case(label, Plot.of(1, 1), Call.method(method, Call.of(rain), Call.of(harvest)));
    }

    /** length rain values from 0 to 50 that are not all equal. */
    private static int[] variedRain(CaseRng rng, int length) {
        int[] rain = new int[length];
        boolean allSame = true;
        for (int i = 0; i < length; i++) {
            rain[i] = rng.nextInt(MOST_RAIN + 1);
            if (rain[i] != rain[0]) {
                allSame = false;
            }
        }
        if (allSame) {
            rain[length - 1] = (rain[0] + rng.nextInt(1, MOST_RAIN + 1)) % (MOST_RAIN + 1);
        }
        return rain;
    }

    /** The reference slope, from exact long sums. The bottom is never 0: the rain values are not all equal. */
    private static double slopeOf(int[] rain, int[] harvest) {
        long n = rain.length;
        long sumX = 0;
        long sumY = 0;
        long sumXY = 0;
        long sumXX = 0;
        for (int i = 0; i < rain.length; i++) {
            sumX += rain[i];
            sumY += harvest[i];
            sumXY += (long) rain[i] * harvest[i];
            sumXX += (long) rain[i] * rain[i];
        }
        return (double) (n * sumXY - sumX * sumY) / (double) (n * sumXX - sumX * sumX);
    }

    private static double interceptOf(int[] rain, int[] harvest) {
        long sumX = 0;
        long sumY = 0;
        for (int i = 0; i < rain.length; i++) {
            sumX += rain[i];
            sumY += harvest[i];
        }
        return ((double) sumY - slopeOf(rain, harvest) * sumX) / rain.length;
    }

    /**
     * run.call.expected: the least-squares slope, intercept or prediction, each a double, as the checks compute it; a
     * passing answer may differ in its last digits, since the checks allow a relative tolerance of 1e-6.
     */
    @Override
    public Object expected(Case kase) {
        int[] rain = kase.call().args().get(0).intArray();
        int[] harvest = kase.call().args().get(1).intArray();
        String method = kase.call().name();
        if (method.equals(SLOPE)) {
            return slopeOf(rain, harvest);
        }
        if (method.equals(INTERCEPT)) {
            return interceptOf(rain, harvest);
        }
        if (method.equals(PREDICT)) {
            return slopeOf(rain, harvest) * kase.call().args().get(2).intValue() + interceptOf(rain, harvest);
        }
        return null;
    }

    /** The briefing's example: three seasons that lie on one line, 2 more harvest for each extra rain. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] rain = {1, 2, 3};
        int[] harvest = {5, 7, 9};
        return new Case("the rain " + Values.list(rain) + " and harvest " + Values.list(harvest), Plot.of(1, 1),
                Call.method(SLOPE, Call.of(rain), Call.of(harvest)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("slope-right", "Wrong slope", CropOracleChecks::slopeRight),
                new Check("intercept-right", "Wrong intercept", CropOracleChecks::interceptRight),
                new Check("predict-right", "Wrong prediction", CropOracleChecks::predictRight));
    }

    /** Whether the case called method; another method's case passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** Pass when got is within the relative tolerance of want; otherwise fail with why. */
    private static void compare(CheckResult result, String method, double got, double want, String why) {
        if (Double.isNaN(got) || Double.isInfinite(got)) {
            result.fail("your " + method + " method returned " + String.valueOf(got) + "; the right answer is " + String.valueOf(want)
                    + ": your method returned a value that is not a number: check for a division by zero or by a whole number");
            return;
        }
        if (Math.abs(got - want) <= TOLERANCE * Math.max(1.0, Math.abs(want))) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + String.valueOf(got) + "; the right answer is " + String.valueOf(want)
                + ": " + why);
    }

    private static void slopeRight(CaseState state, CheckResult result) {
        if (!judges(state, SLOPE, result)) {
            return;
        }
        int[] rain = state.call().args().get(0).intArray();
        int[] harvest = state.call().args().get(1).intArray();
        compare(result, SLOPE, state.returnedDouble(), slopeOf(rain, harvest),
                "(n * sum(x * y) - sum(x) * sum(y)) / (n * sum(x * x) - sum(x) * sum(x)) with n = " + rain.length
                        + "; keep the sums as doubles so the division keeps its decimals");
    }

    private static void interceptRight(CaseState state, CheckResult result) {
        if (!judges(state, INTERCEPT, result)) {
            return;
        }
        int[] rain = state.call().args().get(0).intArray();
        int[] harvest = state.call().args().get(1).intArray();
        compare(result, INTERCEPT, state.returnedDouble(), interceptOf(rain, harvest),
                "(sum(y) - slope * sum(x)) / n with n = " + rain.length + " and slope " + String.valueOf(slopeOf(rain, harvest)));
    }

    private static void predictRight(CaseState state, CheckResult result) {
        if (!judges(state, PREDICT, result)) {
            return;
        }
        int[] rain = state.call().args().get(0).intArray();
        int[] harvest = state.call().args().get(1).intArray();
        int nextRain = state.call().args().get(2).intValue();
        double slope = slopeOf(rain, harvest);
        double intercept = interceptOf(rain, harvest);
        compare(result, PREDICT, state.returnedDouble(), slope * nextRain + intercept,
                "slope * nextRain + intercept is " + String.valueOf(slope) + " * " + nextRain + " + " + String.valueOf(intercept));
    }
}
