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
 * field-scanner (Observatory, IB A4.3.9 convolutional networks): the player's Strategy declares
 * {@code int[][] convolve(int[][] field, int[][] kernel)} (slide a square kernel over the field without hanging
 * over the edge; out[r][c] is the sum of field[r + i][c + j] * kernel[i][j]; the output is (rows - k + 1) by
 * (columns - k + 1)) and {@code int[][] pool(int[][] map)} (2 x 2 max pooling of a map with even rows and
 * columns). The harness calls each method itself (wrapper none). Case i calls convolve when i is even and pool
 * when it is odd; round = i / 2 (12 rounds each). Each check judges only its own method's cases. Fields are 3 to
 * 6 rows by 3 to 6 columns with values 0 to 9, kernels 2 x 2 or 3 x 3 with values -2 to 2, pool maps 2, 4 or 6
 * rows by 2, 4 or 6 columns with values 0 to 9.
 *
 * <p>Pinned rounds, the same shape on every seed. convolve: 0 a 3 x 3 kernel on a 3 x 3 field (one cell out);
 * 1 a 2 x 2 kernel on a 3 x 3 field; 2 the kernel {{1, 0}, {0, 0}} (the output is the field's top-left part);
 * 3 the edge finder {{1, -1}, {1, -1}} on a field whose left half is 9 and right half 0; 4 a field of 3 rows by
 * 6 columns. pool: 0 a 2 x 2 map; 1 a 4 x 4 map; 2 a 6 x 2 map; 3 a map whose first block has its largest
 * number in its last cell. The other rounds are random.
 */
public final class FieldScannerChecks implements ObjectiveChecks {
    private static final String CONVOLVE = "convolve";
    private static final String POOL = "pool";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(CONVOLVE, POOL);
    private static final int FEWEST_SIDE = 3;
    private static final int MOST_SIDE = 6;
    private static final int BRIGHTEST = 9;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(CONVOLVE)) {
            return convolveCase(rng, round);
        }
        return poolCase(rng, round);
    }

    /** A table of rows by cols numbers, each from lo up to but not including hi. */
    private static int[][] table(CaseRng rng, int rows, int cols, int lo, int hi) {
        int[][] cells = new int[rows][cols];
        for (int r = 0; r < rows; r++) {
            for (int c = 0; c < cols; c++) {
                cells[r][c] = rng.nextInt(lo, hi);
            }
        }
        return cells;
    }

    private static Case convolveCase(CaseRng rng, int round) {
        int rows = rng.nextInt(FEWEST_SIDE, MOST_SIDE + 1);
        int cols = rng.nextInt(FEWEST_SIDE, MOST_SIDE + 1);
        int size = rng.nextInt(2, 4);
        switch (round) {
            case 0:
                rows = 3;
                cols = 3;
                size = 3;
                break;
            case 1:
                rows = 3;
                cols = 3;
                size = 2;
                break;
            case 3:
                cols = rng.nextInt(4, MOST_SIDE + 1);
                break;
            case 4:
                rows = 3;
                cols = 6;
                break;
            default:
                break;
        }
        int[][] field = table(rng, rows, cols, 0, BRIGHTEST + 1);
        int[][] kernel;
        if (round == 2) {
            kernel = new int[][] {{1, 0}, {0, 0}};
        } else if (round == 3) {
            kernel = new int[][] {{1, -1}, {1, -1}};
            for (int r = 0; r < rows; r++) {
                for (int c = 0; c < cols; c++) {
                    field[r][c] = c < cols / 2 ? BRIGHTEST : 0;
                }
            }
        } else {
            kernel = table(rng, size, size, -2, 3);
        }
        return new Case("the field " + Values.grid(field) + " and kernel " + Values.grid(kernel), Plot.of(1, 1),
                Call.method(CONVOLVE, Call.of(field), Call.of(kernel)));
    }

    private static Case poolCase(CaseRng rng, int round) {
        int rows = 2 * rng.nextInt(1, 4);
        int cols = 2 * rng.nextInt(1, 4);
        switch (round) {
            case 0:
                rows = 2;
                cols = 2;
                break;
            case 1:
                rows = 4;
                cols = 4;
                break;
            case 2:
                rows = 6;
                cols = 2;
                break;
            default:
                break;
        }
        int[][] map = table(rng, rows, cols, 0, BRIGHTEST + 1);
        if (round == 3) {
            map[0][0] = rng.nextInt(BRIGHTEST);
            map[0][1] = rng.nextInt(BRIGHTEST);
            map[1][0] = rng.nextInt(BRIGHTEST);
            map[1][1] = BRIGHTEST;
        }
        return new Case("the map " + Values.grid(map), Plot.of(1, 1), Call.method(POOL, Call.of(map)));
    }

    private static int[][] convolveReference(int[][] field, int[][] kernel) {
        int size = kernel.length;
        int[][] out = new int[field.length - size + 1][field[0].length - size + 1];
        for (int r = 0; r < out.length; r++) {
            for (int c = 0; c < out[r].length; c++) {
                int sum = 0;
                for (int i = 0; i < size; i++) {
                    for (int j = 0; j < size; j++) {
                        sum += field[r + i][c + j] * kernel[i][j];
                    }
                }
                out[r][c] = sum;
            }
        }
        return out;
    }

    private static int[][] poolReference(int[][] map) {
        int[][] out = new int[map.length / 2][map[0].length / 2];
        for (int r = 0; r < out.length; r++) {
            for (int c = 0; c < out[r].length; c++) {
                int best = map[2 * r][2 * c];
                for (int i = 0; i < 2; i++) {
                    for (int j = 0; j < 2; j++) {
                        best = Math.max(best, map[2 * r + i][2 * c + j]);
                    }
                }
                out[r][c] = best;
            }
        }
        return out;
    }

    /** A 2 by 3 field and the diagonal kernel: it slides one step, so the answer has 2 cells. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[][] field = {{1, 2, 3}, {4, 5, 6}};
        int[][] kernel = {{1, 0}, {0, 1}};
        return new Case("the field " + Values.grid(field) + " and kernel " + Values.grid(kernel), Plot.of(1, 1),
                Call.method(CONVOLVE, Call.of(field), Call.of(kernel)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("convolve-right", "Wrong feature map", FieldScannerChecks::convolveRight),
                new Check("pool-right", "Wrong pooled map", FieldScannerChecks::poolRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** A plain sentence when the table has the wrong shape (null, rows, a null row, a row length), else null. */
    private static String shapeProblem(String method, int[][] got, int rows, int cols, String rule) {
        String start = "your " + method + " method returned ";
        String end = ": " + rule + ", " + Values.count(rows, "row", "rows") + " of " + Values.count(cols, "cell", "cells");
        if (got == null) {
            return start + "null; return a new table" + end;
        }
        if (got.length != rows) {
            return start + "a table with " + Values.count(got.length, "row", "rows") + "; the right answer has " + Values.count(rows, "row", "rows") + " of "
                    + Values.count(cols, "cell", "cells") + ": " + rule;
        }
        for (int r = 0; r < rows; r++) {
            if (got[r] == null) {
                return start + "a table whose row " + r + " is null; every row needs " + Values.count(cols, "cell", "cells") + end;
            }
            if (got[r].length != cols) {
                return start + "a table whose row " + r + " has " + Values.count(got[r].length, "cell", "cells") + "; the right answer has "
                        + Values.count(cols, "cell", "cells") + " in each row: " + rule;
            }
        }
        return null;
    }

    /** The sum that makes one convolve cell, written as terms: "1 * 1 + 2 * 0 + ... = 5". */
    private static String cellSum(int[][] field, int[][] kernel, int r, int c, int want) {
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < kernel.length; i++) {
            for (int j = 0; j < kernel.length; j++) {
                if (text.length() > 0) {
                    text.append(" + ");
                }
                text.append(field[r + i][c + j]).append(" * ").append(kernel[i][j]);
            }
        }
        return text + " = " + want;
    }

    /** convolve returns the feature map: at every output cell, the sum of field times kernel under the kernel. */
    private static void convolveRight(CaseState state, CheckResult result) {
        if (!judges(state, CONVOLVE, result)) {
            return;
        }
        int[][] field = state.call().args().get(0).intGrid();
        int[][] kernel = state.call().args().get(1).intGrid();
        int[][] want = convolveReference(field, kernel);
        int[][] got = state.returnedIntGrid();
        String shape = shapeProblem(CONVOLVE, got, want.length, want[0].length,
                "the table is (field rows - kernel size + 1) by (field columns - kernel size + 1)");
        if (shape != null) {
            result.fail(shape);
            return;
        }
        for (int r = 0; r < want.length; r++) {
            for (int c = 0; c < want[r].length; c++) {
                if (got[r][c] != want[r][c]) {
                    result.fail("your convolve method returned " + got[r][c] + " at row " + r + ", column " + c
                            + "; the right answer is " + want[r][c] + ": " + cellSum(field, kernel, r, c, want[r][c]));
                    return;
                }
            }
        }
        result.pass();
    }

    /** pool returns the largest number of every 2 x 2 block. */
    private static void poolRight(CaseState state, CheckResult result) {
        if (!judges(state, POOL, result)) {
            return;
        }
        int[][] map = state.call().args().get(0).intGrid();
        int[][] want = poolReference(map);
        int[][] got = state.returnedIntGrid();
        String shape = shapeProblem(POOL, got, want.length, want[0].length,
                "the table has half as many rows and half as many columns as the map");
        if (shape != null) {
            result.fail(shape);
            return;
        }
        for (int r = 0; r < want.length; r++) {
            for (int c = 0; c < want[r].length; c++) {
                if (got[r][c] != want[r][c]) {
                    result.fail("your pool method returned " + got[r][c] + " at row " + r + ", column " + c
                            + "; the right answer is " + want[r][c] + ": the block at rows " + (2 * r) + " and " + (2 * r + 1)
                            + ", columns " + (2 * c) + " and " + (2 * c + 1) + " holds " + map[2 * r][2 * c] + ", "
                            + map[2 * r][2 * c + 1] + ", " + map[2 * r + 1][2 * c] + " and " + map[2 * r + 1][2 * c + 1]
                            + ", and the largest is " + want[r][c]);
                    return;
                }
            }
        }
        result.pass();
    }
}
