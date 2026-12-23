package farmbots.islands.harborwarehouse;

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
 * crate-bag (Harbor Warehouse, IB B4.1.1 abstract data types): the player writes the class CrateBag with four
 * operations (add, remove, count, size). The harness calls only the fixed driver {@code int[] useBag(int[] ops,
 * int[] labels)} (one HARNESS requiresMethod rule; wrapper none; the driver Strategy is read-only). The driver
 * makes one new CrateBag and, for each i, runs op 1 (add, answer is size), op 2 (remove, answer 1 or 0),
 * op 3 (count) or op 4 (size). This class re-computes the answers with its own counting table, step by step.
 * Every case calls useBag; the one check compares the whole returned array and names the first operation that
 * differs.
 *
 * <p>Labels are 1 to 5 so repeats happen. Rounds (case index), the same on every seed: round 0 is the single
 * operation size; round 1 adds one label three times and counts it; round 2 adds, removes, removes again, then
 * asks the size; round 3 removes from an empty bag, then counts; round 4 adds two different labels, removes one
 * and asks both counts and the size. The other rounds are 12 random operations, add about half the time.
 */
public final class CrateBagChecks implements ObjectiveChecks {
    private static final String RUN = "useBag";
    private static final int ADD = 1;
    private static final int REMOVE = 2;
    private static final int COUNT = 3;
    private static final int SIZE = 4;
    private static final int MOST_LABEL = 5;
    private static final int MOST_OPS = 12;
    private static final int TABLE_SIZE = 100;
    private static final int SINGLE_SIZE_ROUND = 0;
    private static final int REPEAT_ROUND = 1;
    private static final int REMOVE_TWICE_ROUND = 2;
    private static final int EMPTY_REMOVE_ROUND = 3;
    private static final int TWO_LABELS_ROUND = 4;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int[][] data = operations(rng, index);
        return new Case("the operations " + Values.list(data[0]) + " (1 add, 2 remove, 3 count, 4 size) on the labels "
                + Values.list(data[1]), Plot.of(1, 1), Call.method(RUN, Call.of(data[0]), Call.of(data[1])));
    }

    /** The operations and the labels of case round, as two arrays of the same length. */
    private static int[][] operations(CaseRng rng, int round) {
        int a = rng.nextInt(1, MOST_LABEL + 1);
        int b = (a - 1 + rng.nextInt(1, MOST_LABEL)) % MOST_LABEL + 1;
        switch (round) {
            case SINGLE_SIZE_ROUND:
                return new int[][] {{SIZE}, {a}};
            case REPEAT_ROUND:
                return new int[][] {{ADD, ADD, ADD, COUNT}, {a, a, a, a}};
            case REMOVE_TWICE_ROUND:
                return new int[][] {{ADD, REMOVE, REMOVE, SIZE}, {a, a, a, a}};
            case EMPTY_REMOVE_ROUND:
                return new int[][] {{REMOVE, COUNT}, {a, a}};
            case TWO_LABELS_ROUND:
                return new int[][] {{ADD, ADD, REMOVE, COUNT, COUNT, SIZE}, {a, b, a, a, b, a}};
            default: {
                int[] ops = new int[MOST_OPS];
                int[] labels = new int[MOST_OPS];
                for (int i = 0; i < MOST_OPS; i++) {
                    ops[i] = rng.nextBoolean() ? ADD : rng.nextInt(REMOVE, SIZE + 1);
                    labels[i] = rng.nextInt(1, MOST_LABEL + 1);
                }
                return new int[][] {ops, labels};
            }
        }
    }

    /** The right answer of every operation, from a table with one counter for each label. */
    private static int[] expected(int[] ops, int[] labels) {
        int[] counts = new int[TABLE_SIZE];
        int total = 0;
        int[] answers = new int[ops.length];
        for (int i = 0; i < ops.length; i++) {
            switch (ops[i]) {
                case ADD:
                    counts[labels[i]]++;
                    total++;
                    answers[i] = total;
                    break;
                case REMOVE:
                    if (counts[labels[i]] > 0) {
                        counts[labels[i]]--;
                        total--;
                        answers[i] = 1;
                    } else {
                        answers[i] = 0;
                    }
                    break;
                case COUNT:
                    answers[i] = counts[labels[i]];
                    break;
                default:
                    answers[i] = total;
                    break;
            }
        }
        return answers;
    }

    /** The operation in words, for the message. */
    private static String describe(int op, int label) {
        switch (op) {
            case ADD:
                return "add(" + label + ") then size()";
            case REMOVE:
                return "remove(" + label + ")";
            case COUNT:
                return "count(" + label + ")";
            default:
                return "size()";
        }
    }

    /** An answer in words: a remove answers true or false, which the driver turns into 1 or 0. */
    private static String shown(int op, int value) {
        if (op == REMOVE) {
            return value + (value == 0 ? " (false)" : " (true)");
        }
        return String.valueOf(value);
    }

    /** The shown test adds three crates with 2 different labels, then counts the label 2, so size and count differ. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] ops = {ADD, ADD, ADD, COUNT};
        int[] labels = {2, 5, 2, 2};
        return new Case("the operations " + Values.list(ops) + " (1 add, 2 remove, 3 count, 4 size) on the labels "
                + Values.list(labels), Plot.of(1, 1), Call.method(RUN, Call.of(ops), Call.of(labels)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("bag-right", "Wrong bag answer", CrateBagChecks::bagRight));
    }

    /** useBag returns the right answer for every operation, in order. */
    private static void bagRight(CaseState state, CheckResult result) {
        if (!state.returned()) {
            result.fail("your useBag method stopped with an error before it returned its answers");
            return;
        }
        int[] ops = state.call().args().get(0).intArray();
        int[] labels = state.call().args().get(1).intArray();
        int[] want = expected(ops, labels);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your useBag method returned null; it should return one answer for each operation");
            return;
        }
        if (got.length != want.length) {
            result.fail("your useBag method returned " + Values.count(got.length, "answer", "answers") + "; the right number is "
                    + want.length + ", one for each operation");
            return;
        }
        for (int i = 0; i < want.length; i++) {
            if (got[i] != want[i]) {
                result.fail("operation " + (i + 1) + ", " + describe(ops[i], labels[i]) + ", gave " + shown(ops[i], got[i])
                        + "; the right answer is " + shown(ops[i], want[i])
                        + ": every add puts one crate in, every remove takes one out");
                return;
            }
        }
        result.pass();
    }
}
