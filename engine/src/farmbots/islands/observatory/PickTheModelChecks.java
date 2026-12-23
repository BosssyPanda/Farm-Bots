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
import java.util.Arrays;
import java.util.List;

/**
 * pick-the-model (Observatory, IB A4.3.10 model selection and comparison): several models predicted the harvest
 * of the same held-out plots. The player's Strategy declares {@code long error(int[] actual, int[] predicted)}
 * (the sum of squared differences) and {@code int pick(int[] actual, int[][] predictions)} (the index of the row
 * with the smallest error, the lowest index on a tie). The harness calls each method itself (wrapper none).
 * Case i calls error when i is even and pick when it is odd; round = i / 2 (12 rounds each). Each check judges
 * only its own method's cases. Plots: 3 to 8, values 0 to 100, 2 to 4 models; random guesses are the actual value
 * plus a miss of up to 20 either way, kept within 0 to 100.
 *
 * <p>Pinned rounds, the same shape on every seed. error: 0 perfect predictions (0); 1 one miss of 100 on one plot
 * (10000); 2 every plot off by 1 (the number of plots). pick: 0 the last model is perfect and no other is;
 * 1 two models are perfect and tie for best (the lower index wins; no other is perfect); 2 four plots, model 0
 * off by 3 on every plot (error 36) and model 1 perfect on three plots but off by 7 on one (error 49): model 1
 * has the smaller total miss but loses on squared error, so the answer is 0. The other rounds are random.
 */
public final class PickTheModelChecks implements ObjectiveChecks {
    private static final String ERROR = "error";
    private static final String PICK = "pick";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(ERROR, PICK);
    private static final int FEWEST_PLOTS = 3;
    private static final int MOST_PLOTS = 8;
    private static final int FEWEST_MODELS = 2;
    private static final int MOST_MODELS = 4;
    private static final int HIGHEST = 100;
    private static final int MOST_MISS = 20;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(ERROR)) {
            return errorCase(rng, round);
        }
        return pickCase(rng, round);
    }

    private static int[] harvests(CaseRng rng, int plots, int lo, int hi) {
        int[] values = new int[plots];
        for (int i = 0; i < plots; i++) {
            values[i] = rng.nextInt(lo, hi);
        }
        return values;
    }

    /** Guesses that are each the actual value plus a miss of up to MOST_MISS either way, kept within 0 to 100. */
    private static int[] noisy(CaseRng rng, int[] actual) {
        int[] guesses = new int[actual.length];
        for (int i = 0; i < actual.length; i++) {
            guesses[i] = Math.max(0, Math.min(HIGHEST, actual[i] + rng.nextInt(-MOST_MISS, MOST_MISS + 1)));
        }
        return guesses;
    }

    /** Noisy guesses that are not perfect. */
    private static int[] imperfect(CaseRng rng, int[] actual) {
        int[] guesses = noisy(rng, actual);
        if (errorReference(actual, guesses) == 0) {
            guesses[0] = guesses[0] == HIGHEST ? HIGHEST - 1 : guesses[0] + 1;
        }
        return guesses;
    }

    private static Case errorCase(CaseRng rng, int round) {
        int plots = rng.nextInt(FEWEST_PLOTS, MOST_PLOTS + 1);
        int[] actual = harvests(rng, plots, 0, HIGHEST + 1);
        int[] predicted;
        switch (round) {
            case 0:
                predicted = Arrays.copyOf(actual, plots);
                break;
            case 1: {
                int plot = rng.nextInt(plots);
                boolean high = rng.nextBoolean();
                predicted = Arrays.copyOf(actual, plots);
                actual[plot] = high ? HIGHEST : 0;
                predicted[plot] = high ? 0 : HIGHEST;
                break;
            }
            case 2:
                actual = harvests(rng, plots, 1, HIGHEST);
                predicted = new int[plots];
                for (int i = 0; i < plots; i++) {
                    predicted[i] = actual[i] + (rng.nextBoolean() ? 1 : -1);
                }
                break;
            default:
                predicted = noisy(rng, actual);
                break;
        }
        return new Case("the actual harvests " + Values.list(actual) + " and predictions " + Values.list(predicted),
                Plot.of(1, 1), Call.method(ERROR, Call.of(actual), Call.of(predicted)));
    }

    private static Case pickCase(CaseRng rng, int round) {
        int plots = rng.nextInt(FEWEST_PLOTS, MOST_PLOTS + 1);
        int models = rng.nextInt(FEWEST_MODELS, MOST_MODELS + 1);
        int[] actual = harvests(rng, plots, 0, HIGHEST + 1);
        int[][] predictions = new int[models][];
        for (int m = 0; m < models; m++) {
            predictions[m] = round < 3 ? imperfect(rng, actual) : noisy(rng, actual);
        }
        switch (round) {
            case 0:
                predictions[models - 1] = Arrays.copyOf(actual, plots);
                break;
            case 1: {
                int first = rng.nextInt(models - 1);
                int second = rng.nextInt(first + 1, models);
                predictions[first] = Arrays.copyOf(actual, plots);
                predictions[second] = Arrays.copyOf(actual, plots);
                break;
            }
            case 2: {
                actual = harvests(rng, 4, 10, 91);
                int[] steady = new int[4];
                for (int i = 0; i < 4; i++) {
                    steady[i] = actual[i] + (rng.nextBoolean() ? 3 : -3);
                }
                int[] spiky = Arrays.copyOf(actual, 4);
                int plot = rng.nextInt(4);
                spiky[plot] = actual[plot] + (rng.nextBoolean() ? 7 : -7);
                predictions = new int[][] {steady, spiky};
                break;
            }
            default:
                break;
        }
        return new Case("the actual harvests " + Values.list(actual) + " and models " + Values.grid(predictions), Plot.of(1, 1),
                Call.method(PICK, Call.of(actual), Call.of(predictions)));
    }

    private static long errorReference(int[] actual, int[] predicted) {
        long total = 0;
        for (int i = 0; i < actual.length && i < predicted.length; i++) {
            long difference = actual[i] - predicted[i];
            total += difference * difference;
        }
        return total;
    }

    private static int pickReference(int[] actual, int[][] predictions) {
        int best = 0;
        for (int m = 1; m < predictions.length; m++) {
            if (errorReference(actual, predictions[m]) < errorReference(actual, predictions[best])) {
                best = m;
            }
        }
        return best;
    }

    /** run.call.expected: the squared error (a long), or the best model's index, the lowest on a tie, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[] actual = kase.call().args().get(0).intArray();
        if (kase.call().name().equals(ERROR)) {
            return errorReference(actual, kase.call().args().get(1).intArray());
        }
        if (kase.call().name().equals(PICK)) {
            return pickReference(actual, kase.call().args().get(1).intGrid());
        }
        return null;
    }

    /** The briefing's example: two plots missed by 2 and by 3, so the squared errors are 4 and 9. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] actual = {10, 20};
        int[] predicted = {12, 17};
        return new Case("the actual harvests " + Values.list(actual) + " and predictions " + Values.list(predicted), Plot.of(1, 1),
                Call.method(ERROR, Call.of(actual), Call.of(predicted)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("error-right", "Wrong error", PickTheModelChecks::errorRight),
                new Check("pick-right", "Wrong model", PickTheModelChecks::pickRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** error returns the sum of (actual - predicted) squared over every plot, as a long. */
    private static void errorRight(CaseState state, CheckResult result) {
        if (!judges(state, ERROR, result)) {
            return;
        }
        int[] actual = state.call().args().get(0).intArray();
        int[] predicted = state.call().args().get(1).intArray();
        long want = errorReference(actual, predicted);
        long got = state.returnedLong();
        if (got == want) {
            result.pass();
            return;
        }
        StringBuilder squares = new StringBuilder();
        for (int i = 0; i < actual.length && i < predicted.length; i++) {
            long difference = actual[i] - predicted[i];
            if (i > 0) {
                squares.append(" + ");
            }
            squares.append(difference * difference);
        }
        result.fail("your error method returned " + got + "; the right answer is " + want + ": square each difference, then add: "
                + squares + " = " + want);
    }

    /** pick returns the index of the model with the smallest squared error, the lowest index on a tie. */
    private static void pickRight(CaseState state, CheckResult result) {
        if (!judges(state, PICK, result)) {
            return;
        }
        int[] actual = state.call().args().get(0).intArray();
        int[][] predictions = state.call().args().get(1).intGrid();
        int want = pickReference(actual, predictions);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        StringBuilder errors = new StringBuilder();
        for (int m = 0; m < predictions.length; m++) {
            if (m > 0) {
                errors.append(", ");
            }
            errors.append("model ").append(m).append(" has error ").append(errorReference(actual, predictions[m]));
        }
        result.fail("your pick method returned " + got + "; the right answer is " + want + ": " + errors
                + "; the smallest squared error wins, and a tie goes to the lowest index");
    }
}
