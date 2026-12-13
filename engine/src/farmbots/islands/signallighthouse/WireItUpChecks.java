package farmbots.islands.signallighthouse;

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
 * wire-it-up (Signal Lighthouse, IB A1.2.5 logic diagrams): the player's Strategy declares
 * {@code int[][] circuit(int target)} and returns a wiring list, a logic diagram written as numbers. Wire 0
 * carries input A and wire 1 carries input B. Row i is one gate {code, in1, in2} with code 0 AND, 1 OR or
 * 2 NOT; its output is wire 2 + i; in1 and in2 are wires that already exist; a NOT gate reads only in1; the
 * last row's output is the circuit's output; a list has 1 to 6 rows. The targets are 0 NAND, 1 NOR, 2 XOR,
 * 3 XNOR, 4 "A and (not B)" and 5 "(not A) or B". The harness calls circuit itself (wrapper none): case i asks for
 * target i % 6, so each target is judged four times (24 cases).
 *
 * <p>wiring-valid judges only the shape of the list (null, row count, row length, gate code, wire numbers).
 * output-right passes without judging when the list is not valid; otherwise it runs the circuit on the four
 * inputs A, B = 00, 01, 10, 11 and compares with the target. The starter returns an empty list, so it fails
 * wiring-valid on every case.
 */
public final class WireItUpChecks implements ObjectiveChecks {
    private static final String CIRCUIT = "circuit";
    private static final List<String> NAMES = List.of("NAND", "NOR", "XOR", "XNOR", "A and (not B)", "(not A) or B");
    private static final int TARGETS = 6;
    private static final int MOST_ROWS = 6;
    private static final int AND = 0;
    private static final int OR = 1;
    private static final int NOT = 2;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int target = index % TARGETS;
        return new Case("target " + target + " (" + NAMES.get(target) + ")", Plot.of(1, 1), Call.method(CIRCUIT, Call.of(target)));
    }

    /** The reference: the target's output for inputs a and b. */
    private static boolean wanted(int target, boolean a, boolean b) {
        switch (target) {
            case 0:
                return !(a && b);
            case 1:
                return !(a || b);
            case 2:
                return a != b;
            case 3:
                return a == b;
            case 4:
                return a && !b;
            default:
                return !a || b;
        }
    }

    /** What is wrong with the wiring list, in plain words, or null when it is valid. */
    private static String problem(int[][] list) {
        if (list == null) {
            return "your circuit method returned null; return a list with one row for each gate";
        }
        if (list.length == 0) {
            return "your circuit method returned a list with no rows; add one row for each gate, {code, in1, in2}";
        }
        if (list.length > MOST_ROWS) {
            return "your wiring list has " + list.length + " rows; a list has at most " + MOST_ROWS;
        }
        for (int i = 0; i < list.length; i++) {
            int[] row = list[i];
            if (row == null) {
                return "row " + i + " is null; each row must be {code, in1, in2}";
            }
            if (row.length != 3) {
                return "row " + i + " has " + row.length + " numbers; each row must have exactly 3: {code, in1, in2}";
            }
            if (row[0] < AND || row[0] > NOT) {
                return "row " + i + " has the gate code " + row[0] + "; use 0 for AND, 1 for OR or 2 for NOT";
            }
            for (int k = 1; k <= 2; k++) {
                if (row[k] < 0) {
                    return "row " + i + " reads wire " + row[k] + ", which is not a wire; wires are numbered from 0 (A), 1 (B), then one for each earlier row";
                }
                if (row[k] >= 2 + i) {
                    return "row " + i + " reads wire " + row[k] + ", which does not exist yet; row " + i + " can read wires 0 to " + (1 + i)
                            + " (0 is A, 1 is B, and each earlier row adds one wire)";
                }
            }
        }
        return null;
    }

    /** The circuit's output for inputs a and b; the list must be valid. */
    private static boolean run(int[][] list, boolean a, boolean b) {
        boolean[] wire = new boolean[2 + list.length];
        wire[0] = a;
        wire[1] = b;
        for (int i = 0; i < list.length; i++) {
            int code = list[i][0];
            boolean x = wire[list[i][1]];
            boolean y = wire[list[i][2]];
            if (code == AND) {
                wire[2 + i] = x && y;
            } else if (code == OR) {
                wire[2 + i] = x || y;
            } else {
                wire[2 + i] = !x;
            }
        }
        return wire[wire.length - 1];
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("wiring-valid", "Bad wiring list", WireItUpChecks::wiringValid),
                new Check("output-right", "Wrong output", WireItUpChecks::outputRight));
    }

    /** The wiring list has a valid shape. */
    private static void wiringValid(CaseState state, CheckResult result) {
        String problem = problem(state.returnedIntGrid());
        if (problem == null) {
            result.pass();
            return;
        }
        result.fail(problem);
    }

    /** The circuit gives the target's output on all four inputs; an invalid list passes here, because wiring-valid reports it. */
    private static void outputRight(CaseState state, CheckResult result) {
        int[][] list = state.returnedIntGrid();
        if (problem(list) != null) {
            result.pass();
            return;
        }
        int target = state.call().args().get(0).intValue();
        for (int row = 0; row < 4; row++) {
            boolean a = row / 2 == 1;
            boolean b = row % 2 == 1;
            boolean got = run(list, a, b);
            boolean want = wanted(target, a, b);
            if (got != want) {
                result.fail("with A = " + (a ? 1 : 0) + " and B = " + (b ? 1 : 0) + " your circuit gives " + (got ? 1 : 0) + "; "
                        + NAMES.get(target) + " gives " + (want ? 1 : 0));
                return;
            }
        }
        result.pass();
    }
}
