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
 * truth-board (Signal Lighthouse, IB A1.2.4 truth tables): gate codes are 0 AND, 1 OR, 2 NAND, 3 NOR, 4 XOR,
 * 5 XNOR, and a circuit is (A first B) second C. The player's Strategy declares
 * {@code int[] table(int first, int second)}, the 8-number output column for the rows A B C = 000 to 111 in
 * counting order, and {@code boolean same(int first, int second, int third, int fourth)}, true when the two
 * circuits give the same output on every row. The harness calls them itself (wrapper none). Even cases call
 * table and odd cases call same; round = i / 2 (12 rounds each). Each check judges only its own method's cases.
 *
 * <p>Pinned rounds, the same on every seed. table: round 0 (0, 0), round 1 (1, 1), round 2 (4, 4), round 3
 * (2, 3). same: round 0 the same two codes twice, round 1 (0, 1) against (1, 0), round 2 (4, 5) against (5, 4),
 * round 3 (4, 4) against (5, 5). The other rounds are random: table takes two random codes; same takes, half
 * the time, four random codes and, half the time, a pair known to match (identical codes, (4, 5) with (5, 4),
 * or (4, 4) with (5, 5)) in either order. The starter returns all zeros from table, so it fails table-right at
 * round 0, where the last row should be 1.
 */
public final class TruthBoardChecks implements ObjectiveChecks {
    private static final String TABLE = "table";
    private static final String SAME = "same";
    private static final List<String> NAMES = List.of("AND", "OR", "NAND", "NOR", "XOR", "XNOR");
    private static final int CODES = 6;
    private static final int ROWS = 8;
    private static final int MATCH_KINDS = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int round = index / 2;
        if (index % 2 == 0) {
            int[] codes = tableCodes(rng, round);
            return new Case("the circuit (A " + NAMES.get(codes[0]) + " B) " + NAMES.get(codes[1]) + " C, codes " + codes[0] + " and " + codes[1],
                    Plot.of(1, 1), Call.method(TABLE, Call.of(codes[0]), Call.of(codes[1])));
        }
        int[] codes = sameCodes(rng, round);
        return new Case("the circuits " + describe(codes[0], codes[1]) + " and " + describe(codes[2], codes[3]), Plot.of(1, 1),
                Call.method(SAME, Call.of(codes[0]), Call.of(codes[1]), Call.of(codes[2]), Call.of(codes[3])));
    }

    private static String describe(int first, int second) {
        return "(A " + NAMES.get(first) + " B) " + NAMES.get(second) + " C";
    }

    private static int[] tableCodes(CaseRng rng, int round) {
        switch (round) {
            case 0:
                return new int[] {0, 0};
            case 1:
                return new int[] {1, 1};
            case 2:
                return new int[] {4, 4};
            case 3:
                return new int[] {2, 3};
            default:
                return new int[] {rng.nextInt(CODES), rng.nextInt(CODES)};
        }
    }

    private static int[] sameCodes(CaseRng rng, int round) {
        switch (round) {
            case 0: {
                int first = rng.nextInt(CODES);
                int second = rng.nextInt(CODES);
                return new int[] {first, second, first, second};
            }
            case 1:
                return new int[] {0, 1, 1, 0};
            case 2:
                return new int[] {4, 5, 5, 4};
            case 3:
                return new int[] {4, 4, 5, 5};
            default: {
                if (rng.nextBoolean()) {
                    return new int[] {rng.nextInt(CODES), rng.nextInt(CODES), rng.nextInt(CODES), rng.nextInt(CODES)};
                }
                int[] pair;
                int kind = rng.nextInt(MATCH_KINDS);
                if (kind == 0) {
                    int first = rng.nextInt(CODES);
                    int second = rng.nextInt(CODES);
                    pair = new int[] {first, second, first, second};
                } else if (kind == 1) {
                    pair = new int[] {4, 5, 5, 4};
                } else {
                    pair = new int[] {4, 4, 5, 5};
                }
                if (rng.nextBoolean()) {
                    return new int[] {pair[2], pair[3], pair[0], pair[1]};
                }
                return pair;
            }
        }
    }

    /** The reference: the output of one gate. */
    private static boolean gate(int code, boolean a, boolean b) {
        switch (code) {
            case 0:
                return a && b;
            case 1:
                return a || b;
            case 2:
                return !(a && b);
            case 3:
                return !(a || b);
            case 4:
                return a != b;
            default:
                return a == b;
        }
    }

    /** The reference: the output column of (A first B) second C for the rows 000 to 111. */
    private static int[] column(int first, int second) {
        int[] out = new int[ROWS];
        for (int row = 0; row < ROWS; row++) {
            boolean a = row / 4 % 2 == 1;
            boolean b = row / 2 % 2 == 1;
            boolean c = row % 2 == 1;
            out[row] = gate(second, gate(first, a, b), c) ? 1 : 0;
        }
        return out;
    }

    /** A row's inputs as text: (A = 1, B = 0, C = 0). */
    private static String inputs(int row) {
        return "(A = " + (row / 4 % 2) + ", B = " + (row / 2 % 2) + ", C = " + (row % 2) + ")";
    }

    /** The shown test is the example of the task text: the circuit (A AND B) AND C, whose column has a single 1. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int first = 0;
        int second = 0;
        return new Case("the circuit (A " + NAMES.get(first) + " B) " + NAMES.get(second) + " C, codes " + first + " and " + second,
                Plot.of(1, 1), Call.method(TABLE, Call.of(first), Call.of(second)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("table-right", "Wrong truth table", TruthBoardChecks::tableRight),
                new Check("same-right", "Wrong comparison", TruthBoardChecks::sameRight));
    }

    /** table returns the 8-number output column of the circuit. */
    private static void tableRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(TABLE)) {
            result.pass();
            return;
        }
        int first = state.call().args().get(0).intValue();
        int second = state.call().args().get(1).intValue();
        int[] want = column(first, second);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your table method returned null; the right answer is " + Values.list(want)
                    + ": return an array with one number for each of the 8 input rows");
            return;
        }
        if (got.length != ROWS) {
            result.fail("your table method returned " + Values.list(got) + ", which has " + got.length + " numbers; the right answer is "
                    + Values.list(want) + ": 3 inputs make 2 x 2 x 2 = 8 rows");
            return;
        }
        for (int row = 0; row < ROWS; row++) {
            if (got[row] != want[row]) {
                result.fail("your table method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                        + ": at index " + row + " " + inputs(row) + " the output should be " + want[row]);
                return;
            }
        }
        result.pass();
    }

    /** same returns true exactly when the two circuits' columns match on every row. */
    private static void sameRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(SAME)) {
            result.pass();
            return;
        }
        int first = state.call().args().get(0).intValue();
        int second = state.call().args().get(1).intValue();
        int third = state.call().args().get(2).intValue();
        int fourth = state.call().args().get(3).intValue();
        int[] one = column(first, second);
        int[] two = column(third, fourth);
        int differs = -1;
        for (int row = 0; row < ROWS && differs < 0; row++) {
            if (one[row] != two[row]) {
                differs = row;
            }
        }
        boolean want = differs < 0;
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your same method returned " + got + "; the right answer is " + want + ": "
                + (want ? "both circuits give " + Values.list(one) + ", the same output on every row"
                : "at index " + differs + " " + inputs(differs) + " the first circuit gives " + one[differs] + " and the second gives " + two[differs]));
    }
}
