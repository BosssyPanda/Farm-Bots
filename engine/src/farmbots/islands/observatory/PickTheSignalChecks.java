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
 * pick-the-signal (Observatory, IB A4.2.2 feature selection): the player writes
 * {@code long score(int[][] rows, int[] harvest, int column)}, which is |n * sum(x * y) - sum(x) * sum(y)| for
 * one column x against the harvests y over n seasons, and {@code int bestFeature(int[][] rows, int[] harvest)},
 * the column with the largest score (the lower column on a tie). The harness calls each method itself (wrapper
 * none): even cases call score and odd cases bestFeature, 12 cases each, round = i / 2. A table has 4 to 8
 * seasons and 2 to 5 features, every value 0 to 100, and the harvests are never all equal.
 *
 * <p>Pinned rounds, the same shape on every seed. score: 0 a column whose values are all the same, 1 a column
 * equal to the harvest, 2 a column that is 100 minus the harvest. bestFeature: 0 column 0 is the harvest, 1 the
 * last column is the harvest, 2 columns 1 and 3 of four are both the harvest (the answer is 1), 3 one column is
 * 100 minus the harvest; in those rounds every other column holds one repeated value, so the best column is
 * certain. The other rounds are random. The starter returns 0, so it fails score-right on case 2 (round 1).
 */
public final class PickTheSignalChecks implements ObjectiveChecks {
    private static final String SCORE = "score";
    private static final String BEST = "bestFeature";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(SCORE, BEST);
    private static final int HIGHEST = 100;
    private static final int FEW_SEASONS = 4;
    private static final int MANY_SEASONS = 8;
    private static final int FEW_FEATURES = 2;
    private static final int MANY_FEATURES = 5;
    private static final int ROUND_ONE = 1;
    private static final int ROUND_TWO = 2;
    private static final int ROUND_THREE = 3;
    private static final int FOUR_FEATURES = 4;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SCORE)) {
            return scoreCase(rng, round);
        }
        return bestCase(rng, round);
    }

    private static Case scoreCase(CaseRng rng, int round) {
        int seasons = rng.nextInt(FEW_SEASONS, MANY_SEASONS + 1);
        int features = rng.nextInt(FEW_FEATURES, MANY_FEATURES + 1);
        int[] harvest = variedList(rng, seasons);
        int[][] rows = randomTable(rng, seasons, features);
        int column = rng.nextInt(features);
        if (round == 0) {
            int same = rng.nextInt(HIGHEST + 1);
            for (int r = 0; r < seasons; r++) {
                rows[r][column] = same;
            }
        } else if (round == ROUND_ONE) {
            for (int r = 0; r < seasons; r++) {
                rows[r][column] = harvest[r];
            }
        } else if (round == ROUND_TWO) {
            for (int r = 0; r < seasons; r++) {
                rows[r][column] = HIGHEST - harvest[r];
            }
        }
        return new Case("the table " + Values.grid(rows) + ", the harvests " + Values.list(harvest) + " and column " + column,
                Plot.of(1, 1), Call.method(SCORE, Call.of(rows), Call.of(harvest), Call.of(column)));
    }

    private static Case bestCase(CaseRng rng, int round) {
        int seasons = rng.nextInt(FEW_SEASONS, MANY_SEASONS + 1);
        int features = rng.nextInt(FEW_FEATURES, MANY_FEATURES + 1);
        int[] harvest = variedList(rng, seasons);
        int[][] rows;
        if (round == 0) {
            rows = constantTable(rng, seasons, features);
            copyColumn(rows, 0, harvest, false);
        } else if (round == ROUND_ONE) {
            rows = constantTable(rng, seasons, features);
            copyColumn(rows, features - 1, harvest, false);
        } else if (round == ROUND_TWO) {
            rows = constantTable(rng, seasons, FOUR_FEATURES);
            copyColumn(rows, 1, harvest, false);
            copyColumn(rows, 3, harvest, false);
        } else if (round == ROUND_THREE) {
            rows = constantTable(rng, seasons, features);
            copyColumn(rows, rng.nextInt(features), harvest, true);
        } else {
            rows = randomTable(rng, seasons, features);
        }
        return new Case("the table " + Values.grid(rows) + " and the harvests " + Values.list(harvest), Plot.of(1, 1),
                Call.method(BEST, Call.of(rows), Call.of(harvest)));
    }

    /** seasons values from 0 to 100 that are not all equal. */
    private static int[] variedList(CaseRng rng, int length) {
        int[] values = new int[length];
        boolean allSame = true;
        for (int i = 0; i < length; i++) {
            values[i] = rng.nextInt(HIGHEST + 1);
            if (values[i] != values[0]) {
                allSame = false;
            }
        }
        if (allSame) {
            values[length - 1] = (values[0] + HIGHEST / 2) % (HIGHEST + 1);
        }
        return values;
    }

    private static int[][] randomTable(CaseRng rng, int seasons, int features) {
        int[][] rows = new int[seasons][features];
        for (int r = 0; r < seasons; r++) {
            for (int c = 0; c < features; c++) {
                rows[r][c] = rng.nextInt(HIGHEST + 1);
            }
        }
        return rows;
    }

    /** Every column holds one repeated value. */
    private static int[][] constantTable(CaseRng rng, int seasons, int features) {
        int[][] rows = new int[seasons][features];
        for (int c = 0; c < features; c++) {
            int value = rng.nextInt(HIGHEST + 1);
            for (int r = 0; r < seasons; r++) {
                rows[r][c] = value;
            }
        }
        return rows;
    }

    /** Overwrite a column with the harvests, or with 100 minus the harvests. */
    private static void copyColumn(int[][] rows, int column, int[] harvest, boolean flipped) {
        for (int r = 0; r < rows.length; r++) {
            rows[r][column] = flipped ? HIGHEST - harvest[r] : harvest[r];
        }
    }

    /** The reference score: |n * sum(x * y) - sum(x) * sum(y)|, in long sums. */
    private static long scoreOf(int[][] rows, int[] harvest, int column) {
        long n = rows.length;
        long sumX = 0;
        long sumY = 0;
        long sumXY = 0;
        for (int r = 0; r < rows.length; r++) {
            long x = rows[r][column];
            long y = harvest[r];
            sumX += x;
            sumY += y;
            sumXY += x * y;
        }
        return Math.abs(n * sumXY - sumX * sumY);
    }

    /** The first column with the largest score. */
    private static int bestOf(int[][] rows, int[] harvest) {
        int best = 0;
        long bestScore = scoreOf(rows, harvest, 0);
        for (int c = 1; c < rows[0].length; c++) {
            long s = scoreOf(rows, harvest, c);
            if (s > bestScore) {
                best = c;
                bestScore = s;
            }
        }
        return best;
    }

    /** run.call.expected: the column's score (a long), or the best column, the lower on a tie, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[][] rows = kase.call().args().get(0).intGrid();
        int[] harvest = kase.call().args().get(1).intArray();
        if (kase.call().name().equals(SCORE)) {
            return scoreOf(rows, harvest, kase.call().args().get(2).intValue());
        }
        if (kase.call().name().equals(BEST)) {
            return bestOf(rows, harvest);
        }
        return null;
    }

    /** The briefing's example: the one column {1, 2, 3} against the harvests {2, 4, 6}; score is 3 * 28 - 6 * 12 = 12. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[][] rows = {{1}, {2}, {3}};
        int[] harvest = {2, 4, 6};
        return new Case("the table " + Values.grid(rows) + ", the harvests " + Values.list(harvest) + " and column 0", Plot.of(1, 1),
                Call.method(SCORE, Call.of(rows), Call.of(harvest), Call.of(0)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("score-right", "Wrong score", PickTheSignalChecks::scoreRight),
                new Check("best-right", "Wrong feature", PickTheSignalChecks::bestRight));
    }

    /** Whether the case called method; another method's case passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    private static void scoreRight(CaseState state, CheckResult result) {
        if (!judges(state, SCORE, result)) {
            return;
        }
        int[][] rows = state.call().args().get(0).intGrid();
        int[] harvest = state.call().args().get(1).intArray();
        int column = state.call().args().get(2).intValue();
        long want = scoreOf(rows, harvest, column);
        long got = state.returnedLong();
        if (got == want) {
            result.pass();
            return;
        }
        long sumX = 0;
        long sumY = 0;
        long sumXY = 0;
        for (int r = 0; r < rows.length; r++) {
            sumX += rows[r][column];
            sumY += harvest[r];
            sumXY += (long) rows[r][column] * harvest[r];
        }
        result.fail("your score method returned " + got + "; the right answer is " + want + ": n = " + rows.length
                + ", sum of x * y = " + sumXY + ", sum of x = " + sumX + ", sum of y = " + sumY
                + ", and n * (sum of x * y) - (sum of x) * (sum of y) made positive is " + want);
    }

    private static void bestRight(CaseState state, CheckResult result) {
        if (!judges(state, BEST, result)) {
            return;
        }
        int[][] rows = state.call().args().get(0).intGrid();
        int[] harvest = state.call().args().get(1).intArray();
        int want = bestOf(rows, harvest);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (got < 0 || got >= rows[0].length) {
            why = "the columns are numbered 0 to " + (rows[0].length - 1);
        } else {
            why = "column " + want + " scores " + scoreOf(rows, harvest, want) + " but column " + got + " scores "
                    + scoreOf(rows, harvest, got) + "; pick the column with the largest score, and the lower column when two tie";
        }
        result.fail("your bestFeature method returned " + got + "; the right answer is " + want + ": " + why);
    }
}
