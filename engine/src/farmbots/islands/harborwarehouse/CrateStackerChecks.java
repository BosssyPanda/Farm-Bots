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
import java.util.Arrays;
import java.util.List;

/**
 * crate-stacker (Harbor Warehouse, IB B2.2.3 stacks): the player builds a stack by hand on an array. moves is a
 * list of 0 to 12 numbers: 1 to 99 pushes that crate label, 0 pops the top crate onto the boat (a 0 on an empty
 * stack does nothing). The player's Strategy declares {@code int[] loaded(int[] moves)}, the labels in the order
 * they reached the boat, and {@code int top(int[] moves)}, the label on top after all moves or -1 when the stack
 * is empty. The harness calls both itself (wrapper none): case i calls loaded when i is even and top when it is
 * odd, 12 cases each, and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 2), the same shape for both methods on every seed: round 0 no moves; round 1 three to
 * five pushes and no 0; round 2 three to five pushes followed by as many 0s; round 3 a 0 on the empty stack,
 * then push a, push b, 0; round 4 push a, push b, 0, push c, 0, 0; round 5 twelve random moves; the other
 * rounds are random with length 0 to 12 and a 0 with chance 2 in 5. The pinned labels are all different.
 */
public final class CrateStackerChecks implements ObjectiveChecks {
    private static final String LOADED = "loaded";
    private static final String TOP = "top";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(LOADED, TOP);
    private static final int EMPTY = -1;
    private static final int MOST_MOVES = 12;
    private static final int MOST_LABEL = 99;
    private static final int MOST_PUSHES = 5;
    /** Pinned labels come from separate bands of this width, so they are different: 5 bands reach 90. */
    private static final int LABEL_BAND = 18;
    private static final int ZERO_CHANCE = 2;
    private static final int ZERO_OUT_OF = 5;
    private static final int NO_MOVES_ROUND = 0;
    private static final int ONLY_PUSHES_ROUND = 1;
    private static final int PUSH_THEN_POP_ROUND = 2;
    private static final int POP_ON_EMPTY_ROUND = 3;
    private static final int MIXED_ROUND = 4;
    private static final int FULL_ROUND = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int[] moves = moves(rng, index / METHODS.size());
        return new Case("the moves " + Values.list(moves), Plot.of(1, 1), Call.method(method, Call.of(moves)));
    }

    private static int[] moves(CaseRng rng, int round) {
        switch (round) {
            case NO_MOVES_ROUND:
                return new int[0];
            case ONLY_PUSHES_ROUND:
                return distinctLabels(rng, rng.nextInt(3, MOST_PUSHES + 1));
            case PUSH_THEN_POP_ROUND: {
                int[] labels = distinctLabels(rng, rng.nextInt(3, MOST_PUSHES + 1));
                int[] moves = new int[labels.length * 2];
                for (int i = 0; i < labels.length; i++) {
                    moves[i] = labels[i];
                }
                return moves;
            }
            case POP_ON_EMPTY_ROUND: {
                int[] labels = distinctLabels(rng, 2);
                return new int[] {0, labels[0], labels[1], 0};
            }
            case MIXED_ROUND: {
                int[] labels = distinctLabels(rng, 3);
                return new int[] {labels[0], labels[1], 0, labels[2], 0, 0};
            }
            case FULL_ROUND:
                return randomMoves(rng, MOST_MOVES);
            default:
                return randomMoves(rng, rng.nextInt(MOST_MOVES + 1));
        }
    }

    /** count different labels, in a shuffled order; count is at most MOST_PUSHES. */
    private static int[] distinctLabels(CaseRng rng, int count) {
        int[] labels = new int[count];
        for (int i = 0; i < count; i++) {
            labels[i] = rng.nextInt(1, LABEL_BAND + 1) + LABEL_BAND * i;
        }
        return rng.shuffle(labels);
    }

    private static int[] randomMoves(CaseRng rng, int length) {
        int[] moves = new int[length];
        for (int i = 0; i < length; i++) {
            if (rng.nextInt(ZERO_OUT_OF) < ZERO_CHANCE) {
                moves[i] = 0;
            } else {
                moves[i] = rng.nextInt(1, MOST_LABEL + 1);
            }
        }
        return moves;
    }

    /** The labels in the order they reach the boat. */
    private static int[] expectedLoaded(int[] moves) {
        int[] stack = new int[moves.length];
        int size = 0;
        int[] boat = new int[moves.length];
        int count = 0;
        for (int move : moves) {
            if (move == 0) {
                if (size > 0) {
                    size--;
                    boat[count] = stack[size];
                    count++;
                }
            } else {
                stack[size] = move;
                size++;
            }
        }
        return Arrays.copyOf(boat, count);
    }

    /** The label on top after all moves, or EMPTY. */
    private static int expectedTop(int[] moves) {
        int[] stack = new int[moves.length];
        int size = 0;
        for (int move : moves) {
            if (move == 0) {
                if (size > 0) {
                    size--;
                }
            } else {
                stack[size] = move;
                size++;
            }
        }
        if (size == 0) {
            return EMPTY;
        }
        return stack[size - 1];
    }

    /** The shown test is the example of the task text: pushes and pops mixed, so the player sees the newest crate leave first. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] moves = {5, 8, 0, 3, 0, 0};
        return new Case("the moves " + Values.list(moves), Plot.of(1, 1), Call.method(LOADED, Call.of(moves)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("loaded-right", "Wrong loading order", CrateStackerChecks::loadedRight),
                new Check("top-right", "Wrong top crate", CrateStackerChecks::topRight));
    }

    /** loaded returns the labels in the order they reached the boat; a top case passes here. */
    private static void loadedRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(LOADED)) {
            result.pass();
            return;
        }
        int[] moves = state.call().args().get(0).intArray();
        int[] want = expectedLoaded(moves);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your loaded method returned null; the right answer is " + Values.list(want)
                    + ": return an array, even when it is empty");
            return;
        }
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your loaded method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": each 0 lifts the crate on top onto the boat, so the newest crate leaves first");
    }

    /** top returns the label on top of the stack, or -1 when it is empty; a loaded case passes here. */
    private static void topRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(TOP)) {
            result.pass();
            return;
        }
        int[] moves = state.call().args().get(0).intArray();
        int want = expectedTop(moves);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your top method returned " + got + "; the right answer is " + want + ": "
                + (want == EMPTY ? "every crate was lifted off, so the stack is empty and the answer is -1"
                        : "the crate on top is the last one set down that has not been lifted"));
    }
}
