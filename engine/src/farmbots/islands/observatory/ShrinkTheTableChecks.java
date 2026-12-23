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
 * shrink-the-table (Observatory, IB A4.2.3 dimensionality reduction): the player writes
 * {@code int[][] merge(int[][] rows)}, which halves the columns by averaging neighbours (new column j is
 * (row[2j] + row[2j + 1]) / 2, and an odd last column is copied), and {@code long gridCells(int steps, int
 * features)}, steps to the power features. The harness calls each method itself (wrapper none): even cases call
 * merge and odd cases gridCells, 12 cases each, round = i / 2. Tables have 1 to 5 rows and 2 to 6 columns with
 * values 0 to 100; steps is 2 to 10 and features 1 to 12.
 *
 * <p>Pinned rounds, the same shape on every seed. merge: 0 two columns, 1 three columns (the last copied),
 * 2 six columns, 3 a first pair whose sum is odd (the half is dropped). gridCells: 0 one feature, 1 steps 10 and
 * features 12, 2 steps 2 and features 12, 3 steps 10 and features 10. The other rounds are random. The starter
 * returns an empty table, so it fails merge-right on case 0.
 */
public final class ShrinkTheTableChecks implements ObjectiveChecks {
    private static final String MERGE = "merge";
    private static final String CELLS = "gridCells";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(MERGE, CELLS);
    private static final int HIGHEST = 100;
    private static final int MOST_ROWS = 5;
    private static final int FEWEST_COLUMNS = 2;
    private static final int MOST_COLUMNS = 6;
    private static final int FEWEST_STEPS = 2;
    private static final int MOST_STEPS = 10;
    private static final int MOST_FEATURES = 12;
    private static final int ROUND_ONE = 1;
    private static final int ROUND_TWO = 2;
    private static final int ROUND_THREE = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(MERGE)) {
            int rows = rng.nextInt(1, MOST_ROWS + 1);
            int columns;
            switch (round) {
                case 0:
                    columns = 2;
                    break;
                case ROUND_ONE:
                    columns = 3;
                    break;
                case ROUND_TWO:
                    columns = MOST_COLUMNS;
                    break;
                default:
                    columns = rng.nextInt(FEWEST_COLUMNS, MOST_COLUMNS + 1);
                    break;
            }
            int[][] table = new int[rows][columns];
            for (int r = 0; r < rows; r++) {
                for (int c = 0; c < columns; c++) {
                    table[r][c] = rng.nextInt(HIGHEST + 1);
                }
            }
            if (round == ROUND_THREE) {
                int first = rng.nextInt(HIGHEST);
                table[0][0] = first;
                table[0][1] = first + 1;
            }
            return new Case("the table " + Values.grid(table), Plot.of(1, 1), Call.method(MERGE, Call.of(table)));
        }
        int steps;
        int features;
        switch (round) {
            case 0:
                steps = rng.nextInt(FEWEST_STEPS, MOST_STEPS + 1);
                features = 1;
                break;
            case ROUND_ONE:
                steps = MOST_STEPS;
                features = MOST_FEATURES;
                break;
            case ROUND_TWO:
                steps = FEWEST_STEPS;
                features = MOST_FEATURES;
                break;
            case ROUND_THREE:
                steps = MOST_STEPS;
                features = MOST_STEPS;
                break;
            default:
                steps = rng.nextInt(FEWEST_STEPS, MOST_STEPS + 1);
                features = rng.nextInt(1, MOST_FEATURES + 1);
                break;
        }
        return new Case("steps " + steps + " and " + Values.count(features, "feature", "features"), Plot.of(1, 1),
                Call.method(CELLS, Call.of(steps), Call.of(features)));
    }

    /** The reference merge of one row. */
    private static int[] mergedRow(int[] row) {
        int[] out = new int[(row.length + 1) / 2];
        for (int j = 0; j < out.length; j++) {
            if (2 * j + 1 < row.length) {
                out[j] = (row[2 * j] + row[2 * j + 1]) / 2;
            } else {
                out[j] = row[2 * j];
            }
        }
        return out;
    }

    private static long cellsOf(int steps, int features) {
        long cells = 1;
        for (int i = 0; i < features; i++) {
            cells *= steps;
        }
        return cells;
    }

    /** The briefing's example: one row of 3 columns, so the first pair is averaged and the last column is copied. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[][] table = {{10, 20, 30}};
        return new Case("the table " + Values.grid(table), Plot.of(1, 1), Call.method(MERGE, Call.of(table)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("merge-right", "Wrong merged table", ShrinkTheTableChecks::mergeRight),
                new Check("cells-right", "Wrong cell count", ShrinkTheTableChecks::cellsRight));
    }

    /** Whether the case called method; another method's case passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    private static void mergeRight(CaseState state, CheckResult result) {
        if (!judges(state, MERGE, result)) {
            return;
        }
        int[][] rows = state.call().args().get(0).intGrid();
        int[][] got = state.returnedIntGrid();
        if (got == null) {
            result.fail("your merge method returned null; it must return a table with " + Values.count(rows.length, "row", "rows")
                    + " and " + ((rows[0].length + 1) / 2) + " columns");
            return;
        }
        if (got.length != rows.length) {
            result.fail("your merge method returned " + Values.count(got.length, "row", "rows") + "; the right answer has "
                    + Values.count(rows.length, "row", "rows") + ": keep one row for every row of the table");
            return;
        }
        int wantColumns = (rows[0].length + 1) / 2;
        for (int r = 0; r < rows.length; r++) {
            if (got[r] == null) {
                result.fail("your merge method returned a table where row " + r + " is null; every row needs " + wantColumns
                        + " columns");
                return;
            }
            if (got[r].length != wantColumns) {
                result.fail("your merge method returned row " + r + " with " + Values.count(got[r].length, "column", "columns")
                        + "; the right answer has " + wantColumns + ": " + rows[0].length
                        + " columns halve to (columns + 1) / 2, and an odd last column is copied");
                return;
            }
        }
        for (int r = 0; r < rows.length; r++) {
            int[] want = mergedRow(rows[r]);
            for (int c = 0; c < want.length; c++) {
                if (got[r][c] != want[c]) {
                    String how = 2 * c + 1 < rows[r].length
                            ? "(" + rows[r][2 * c] + " + " + rows[r][2 * c + 1] + ") / 2 is " + want[c]
                            : "the last column " + rows[r][2 * c] + " is copied as it is";
                    result.fail("your merge method returned " + got[r][c] + " at row " + r + ", column " + c
                            + "; the right answer is " + want[c] + " there: " + how);
                    return;
                }
            }
        }
        result.pass();
    }

    private static void cellsRight(CaseState state, CheckResult result) {
        if (!judges(state, CELLS, result)) {
            return;
        }
        int steps = state.call().args().get(0).intValue();
        int features = state.call().args().get(1).intValue();
        long want = cellsOf(steps, features);
        long got = state.returnedLong();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your gridCells method returned " + got + "; the right answer is " + want + ": " + steps + " to the power " + features
                + (features >= 2 ? ", so " + String.join(" * ", java.util.Collections.nCopies(features, String.valueOf(steps))) : "")
                + " (steps to the power features); use a long so big answers fit");
    }
}
