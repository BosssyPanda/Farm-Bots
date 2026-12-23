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
 * score-the-model (Observatory, IB A4.3.3 evaluating a model): actual[i] is what plot i really was (1 diseased,
 * 0 healthy) and predicted[i] is what the model said. The player writes four methods that take both int[] and
 * return a double: {@code accuracy} ((TP + TN) / n), {@code precision} (TP / (TP + FP)), {@code recall}
 * (TP / (TP + FN)) and {@code f1} (2 * precision * recall / (precision + recall)). The harness calls each method
 * itself (wrapper none): case i calls METHODS.get(i % 4), 6 cases each, and each check judges only its own
 * method's cases. Every case has at least one true positive, so no reference division is by zero.
 *
 * <p>Rounds (case index / 4), the same shape on every seed: round 0 is a model that is always right (all four
 * answers 1.0), round 1 predicts 1 for every plot while about half are really 1 and at least one is not (recall
 * 1.0, precision below 1), round 2 has exactly one true positive, several false negatives and no false
 * positive (precision 1.0, recall low). The other rounds are random: 4 to 12 plots, each really 1 with chance
 * 1 in 2 and predicted right with chance 2 in 3, then plot 0 is forced to be a true positive. Doubles are
 * compared to within 1e-6 (relative above 1), so a formula written another way passes too.
 */
public final class ScoreTheModelChecks implements ObjectiveChecks {
    private static final String ACCURACY = "accuracy";
    private static final String PRECISION = "precision";
    private static final String RECALL = "recall";
    private static final String F1 = "f1";
    /** Case i calls METHODS.get(i % 4). */
    private static final List<String> METHODS = List.of(ACCURACY, PRECISION, RECALL, F1);
    private static final int FEWEST_PLOTS = 4;
    private static final int MOST_PLOTS = 12;
    private static final int ALL_RIGHT_ROUND = 0;
    private static final int ALWAYS_YES_ROUND = 1;
    private static final int ONE_HIT_ROUND = 2;
    private static final int MOST_ONE_HIT_DISEASED = 6;
    private static final int RIGHT_OUT_OF = 3;
    private static final int RIGHT_CHANCE = 2;
    private static final double TOLERANCE = 1e-6;
    private static final int TP = 0;
    private static final int FP = 1;
    private static final int FN = 2;
    private static final int TN = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int n = rng.nextInt(FEWEST_PLOTS, MOST_PLOTS + 1);
        int[] actual = new int[n];
        int[] predicted = new int[n];
        switch (round) {
            case ALL_RIGHT_ROUND:
                for (int i = 0; i < n; i++) {
                    actual[i] = rng.nextInt(2);
                }
                actual[0] = 1;
                predicted = actual.clone();
                break;
            case ALWAYS_YES_ROUND:
                for (int i = 0; i < n; i++) {
                    actual[i] = rng.nextInt(2);
                    predicted[i] = 1;
                }
                actual[0] = 1;
                actual[n - 1] = 0;
                break;
            case ONE_HIT_ROUND: {
                int diseased = rng.nextInt(3, Math.min(n, MOST_ONE_HIT_DISEASED) + 1);
                for (int i = 0; i < diseased; i++) {
                    actual[i] = 1;
                }
                predicted[0] = 1;
                break;
            }
            default:
                for (int i = 0; i < n; i++) {
                    actual[i] = rng.nextInt(2);
                    predicted[i] = rng.nextInt(RIGHT_OUT_OF) < RIGHT_CHANCE ? actual[i] : 1 - actual[i];
                }
                actual[0] = 1;
                predicted[0] = 1;
                break;
        }
        return new Case("the actual " + Values.list(actual) + " and predicted " + Values.list(predicted), Plot.of(1, 1),
                Call.method(method, Call.of(actual), Call.of(predicted)));
    }

    /** The counts {TP, FP, FN, TN} of the two lists (equal lengths). */
    private static int[] counts(int[] actual, int[] predicted) {
        int[] c = new int[4];
        for (int i = 0; i < actual.length; i++) {
            if (actual[i] == 1 && predicted[i] == 1) {
                c[TP]++;
            } else if (actual[i] == 0 && predicted[i] == 1) {
                c[FP]++;
            } else if (actual[i] == 1 && predicted[i] == 0) {
                c[FN]++;
            } else {
                c[TN]++;
            }
        }
        return c;
    }

    private static double precisionOf(int[] c) {
        return (double) c[TP] / (c[TP] + c[FP]);
    }

    private static double recallOf(int[] c) {
        return (double) c[TP] / (c[TP] + c[FN]);
    }

    /** The right answer for method; every case has at least one true positive, so no division is by zero. */
    private static double value(String method, int[] c) {
        if (method.equals(ACCURACY)) {
            return (double) (c[TP] + c[TN]) / (c[TP] + c[FP] + c[FN] + c[TN]);
        }
        if (method.equals(PRECISION)) {
            return precisionOf(c);
        }
        if (method.equals(RECALL)) {
            return recallOf(c);
        }
        double p = precisionOf(c);
        double r = recallOf(c);
        return 2 * p * r / (p + r);
    }

    /** The working for the right answer, in whole numbers. */
    private static String working(String method, int[] c) {
        if (method.equals(ACCURACY)) {
            return "so accuracy is (TP + TN) / n = " + (c[TP] + c[TN]) + " / " + (c[TP] + c[FP] + c[FN] + c[TN]);
        }
        if (method.equals(PRECISION)) {
            return "so precision is TP / (TP + FP) = " + c[TP] + " / " + (c[TP] + c[FP]);
        }
        if (method.equals(RECALL)) {
            return "so recall is TP / (TP + FN) = " + c[TP] + " / " + (c[TP] + c[FN]);
        }
        return "so f1 uses precision " + c[TP] + " / " + (c[TP] + c[FP]) + " and recall " + c[TP] + " / " + (c[TP] + c[FN]);
    }

    /**
     * run.call.expected: the accuracy, precision, recall or F1 of the predictions (a double; a passing answer may differ in
     * its last digits, since the checks allow a relative tolerance of 1e-6), as judge computes it.
     */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(ACCURACY) || method.equals(PRECISION) || method.equals(RECALL) || method.equals(F1)) {
            return value(method, counts(kase.call().args().get(0).intArray(), kase.call().args().get(1).intArray()));
        }
        return null;
    }

    /** The briefing's example: 4 plots, the model is right on 2 of them. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] actual = {1, 1, 0, 0};
        int[] predicted = {1, 0, 1, 0};
        return new Case("the actual " + Values.list(actual) + " and predicted " + Values.list(predicted), Plot.of(1, 1),
                Call.method(ACCURACY, Call.of(actual), Call.of(predicted)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("accuracy-right", "Wrong accuracy", (state, result) -> judge(state, result, ACCURACY)),
                new Check("precision-right", "Wrong precision", (state, result) -> judge(state, result, PRECISION)),
                new Check("recall-right", "Wrong recall", (state, result) -> judge(state, result, RECALL)),
                new Check("f1-right", "Wrong F1", (state, result) -> judge(state, result, F1)));
    }

    /** Judges the cases that called method with the reference answer; a case that called another method passes. */
    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int[] actual = state.call().args().get(0).intArray();
        int[] predicted = state.call().args().get(1).intArray();
        int[] c = counts(actual, predicted);
        double want = value(method, c);
        double got = state.returnedDouble();
        if (Math.abs(got - want) <= TOLERANCE * Math.max(1.0, Math.abs(want))) {
            result.pass();
            return;
        }
        String detail = "your " + method + " method returned " + got + "; the right answer is " + want + ": TP " + c[TP] + ", FP " + c[FP]
                + ", FN " + c[FN] + ", TN " + c[TN] + ", " + working(method, c);
        boolean fractionDue = want > TOLERANCE && want < 1.0 - TOLERANCE;
        if (fractionDue && (got == 0.0 || got == 1.0)) {
            detail += "; if you divided two whole numbers, Java dropped the fraction: make one a double";
        }
        result.fail(detail);
    }
}
