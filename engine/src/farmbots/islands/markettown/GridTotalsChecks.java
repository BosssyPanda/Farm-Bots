package farmbots.islands.markettown;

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
 * grid-totals (Market Town, IB B2.2.2 arrays, two-dimensional): the player's Strategy declares gridSum and
 * gridMax, each taking a grid of numbers as an int[][] (rows of equal length, indexed [row][column]), and the
 * harness calls them itself (wrapper none). v1 read the grid through farm.grid(); it is now the method's argument.
 * Case i calls gridSum when i is even and gridMax when it is odd, 12 cases each; each check judges only its
 * method's cases and grades the returned value.
 *
 * <p>Rounds (case index / 2), the same on every seed: round 0 is a 1 by 1 grid and round 1 has 6 rows of 8 (the
 * extremes); round 2 is one row and round 3 one column; rounds 4 and 5 are wide (2 rows) and tall (2 columns),
 * so a loop that mixes up grid.length and grid[r].length misses cells or runs off a row; for gridMax, round 6
 * puts the only largest number in the last cell and round 8 in the first column of the last row; round 7 holds
 * only numbers below zero, so a largest number that starts at 0 is wrong. Other numbers run from 1 to 99, so a
 * missed cell always changes the sum.
 */
public final class GridTotalsChecks implements ObjectiveChecks {
    private static final String GRID_SUM = "gridSum";
    private static final String GRID_MAX = "gridMax";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(GRID_SUM, GRID_MAX);
    private static final int MOST_ROWS = 6;
    private static final int MOST_COLUMNS = 8;
    private static final int ONE_CELL_ROUND = 0;
    private static final int LARGEST_ROUND = 1;
    private static final int ONE_ROW_ROUND = 2;
    private static final int ONE_COLUMN_ROUND = 3;
    private static final int WIDE_ROUND = 4;
    private static final int TALL_ROUND = 5;
    private static final int MAX_LAST_ROUND = 6;
    private static final int BELOW_ZERO_ROUND = 7;
    private static final int MAX_LEFT_ROUND = 8;
    private static final int SMALLEST = 1;
    private static final int LARGEST = 99;
    /** A pinned largest number lies above ORDINARY_MAX; the other numbers of that grid stay at or below it. */
    private static final int ORDINARY_MAX = 89;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int[][] grid = grid(rng, method, index / METHODS.size());
        return new Case("the grid " + Values.grid(grid), Plot.of(grid[0].length, grid.length), Call.method(method, Call.of(grid)));
    }

    private static int[][] grid(CaseRng rng, String method, int round) {
        switch (round) {
            case ONE_CELL_ROUND:
                return filled(rng, 1, 1, SMALLEST, LARGEST);
            case LARGEST_ROUND:
                return filled(rng, MOST_ROWS, MOST_COLUMNS, SMALLEST, LARGEST);
            case ONE_ROW_ROUND:
                return filled(rng, 1, rng.nextInt(2, MOST_COLUMNS + 1), SMALLEST, LARGEST);
            case ONE_COLUMN_ROUND:
                return filled(rng, rng.nextInt(2, MOST_ROWS + 1), 1, SMALLEST, LARGEST);
            case WIDE_ROUND:
                return filled(rng, 2, rng.nextInt(3, MOST_COLUMNS + 1), SMALLEST, LARGEST);
            case TALL_ROUND:
                return filled(rng, rng.nextInt(3, MOST_ROWS + 1), 2, SMALLEST, LARGEST);
            case BELOW_ZERO_ROUND:
                return filled(rng, rng.nextInt(1, MOST_ROWS + 1), rng.nextInt(1, MOST_COLUMNS + 1), -LARGEST, -SMALLEST);
            case MAX_LAST_ROUND:
            case MAX_LEFT_ROUND: {
                if (method.equals(GRID_SUM)) {
                    return random(rng);
                }
                int[][] grid = filled(rng, rng.nextInt(2, MOST_ROWS + 1), rng.nextInt(2, MOST_COLUMNS + 1), SMALLEST, ORDINARY_MAX);
                int[] lastRow = grid[grid.length - 1];
                lastRow[round == MAX_LAST_ROUND ? lastRow.length - 1 : 0] = rng.nextInt(ORDINARY_MAX + 1, LARGEST + 1);
                return grid;
            }
            default:
                return random(rng);
        }
    }

    private static int[][] random(CaseRng rng) {
        return filled(rng, rng.nextInt(1, MOST_ROWS + 1), rng.nextInt(1, MOST_COLUMNS + 1), SMALLEST, LARGEST);
    }

    /** rows rows of columns numbers each, from lo to hi. */
    private static int[][] filled(CaseRng rng, int rows, int columns, int lo, int hi) {
        int[][] grid = new int[rows][columns];
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < columns; c++) {
                grid[r][c] = rng.nextInt(lo, hi + 1);
            }
        }
        return grid;
    }

    /** run.call.expected: the grid's sum or its largest number, by method, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[][] grid = kase.call().args().get(0).intGrid();
        if (kase.call().name().equals(GRID_SUM)) {
            int sum = 0;
            for (int[] row : grid) {
                for (int value : row) {
                    sum += value;
                }
            }
            return sum;
        }
        if (kase.call().name().equals(GRID_MAX)) {
            int max = grid[0][0];
            for (int[] row : grid) {
                for (int value : row) {
                    max = Math.max(max, value);
                }
            }
            return max;
        }
        return null;
    }

    /** The shown grid: 2 rows of 3 small numbers, so gridSum is 21. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[][] grid = {{3, 5, 2}, {6, 1, 4}};
        return new Case("the grid " + Values.grid(grid), Plot.of(grid[0].length, grid.length), Call.method(GRID_SUM, Call.of(grid)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("grid-sum-found", "Wrong sum", GridTotalsChecks::gridSumFound),
                new Check("grid-max-found", "Wrong largest number", GridTotalsChecks::gridMaxFound));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** The grid as the harness passed it (the method may have changed its own copy). */
    private static int[][] grid(CaseState state) {
        return state.call().args().get(0).intGrid();
    }

    /** gridSum returns every number in the grid added together. */
    private static void gridSumFound(CaseState state, CheckResult result) {
        if (!judges(state, GRID_SUM, result)) {
            return;
        }
        int sum = 0;
        for (int[] row : grid(state)) {
            for (int value : row) {
                sum += value;
            }
        }
        int got = state.returnedInt();
        if (got == sum) {
            result.pass();
            return;
        }
        result.fail("your gridSum method returned " + got + ", but the numbers in the grid add up to " + sum
                + "; visit every row, and every column of each row: r up to grid.length, c up to grid[r].length");
    }

    /** gridMax returns the largest number in the grid. */
    private static void gridMaxFound(CaseState state, CheckResult result) {
        if (!judges(state, GRID_MAX, result)) {
            return;
        }
        int[][] grid = grid(state);
        int maxRow = 0;
        int maxColumn = 0;
        for (int r = 0; r < grid.length; r++) {
            for (int c = 0; c < grid[r].length; c++) {
                if (grid[r][c] > grid[maxRow][maxColumn]) {
                    maxRow = r;
                    maxColumn = c;
                }
            }
        }
        int max = grid[maxRow][maxColumn];
        int got = state.returnedInt();
        if (got == max) {
            result.pass();
            return;
        }
        result.fail("your gridMax method returned " + got + ", but the largest number is " + max + ", at grid[" + maxRow + "][" + maxColumn
                + "]; start from grid[0][0], then keep any larger number as you visit every row and column");
    }
}
