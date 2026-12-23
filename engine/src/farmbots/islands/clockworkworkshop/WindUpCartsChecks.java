package farmbots.islands.clockworkworkshop;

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
 * wind-up-carts (Clockwork Workshop, IB B3.1.1 objects): the player writes the class Cart (forward, back,
 * position, moves) in Cart.java; the read-only driver Strategy.wind(int[] carts, int[] steps) builds two carts,
 * winds them (carts[i] is 0 for the first cart, else the second; a positive step goes forward, a negative one
 * back by its size) and returns {first.position(), first.moves(), second.position(), second.moves()}. The
 * harness calls wind itself (one HARNESS requiresMethod rule; wrapper none), so every case calls wind. This
 * class cannot see Cart: it replays the same moves with its own reference and judges the returned list.
 *
 * <p>Rounds (case index), the same on every seed: round 0 has no moves; round 1 winds only the first cart
 * forward twice, so a class that shares its numbers between carts moves the second cart too; round 2 winds the
 * second cart forward 3 then back 5 (it stops at 0 after 2 moves); round 3 alternates both carts over 6 moves;
 * the other rounds are random, 0 to 12 moves of 1 to 9 steps.
 */
public final class WindUpCartsChecks implements ObjectiveChecks {
    private static final String RUN = "wind";
    private static final int MOST_MOVES = 12;
    private static final int MOST_STEP = 9;
    private static final int NO_MOVES_ROUND = 0;
    private static final int FIRST_ONLY_ROUND = 1;
    private static final int WALL_ROUND = 2;
    private static final int BOTH_ROUND = 3;
    private static final int BOTH_MOVES = 6;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int[][] moves = moves(rng, index);
        int[] carts = moves[0];
        int[] steps = moves[1];
        return new Case("the carts " + Values.list(carts) + " and steps " + Values.list(steps), Plot.of(1, 1),
                Call.method(RUN, Call.of(carts), Call.of(steps)));
    }

    /** The carts and the steps of case index: moves[0] is the carts, moves[1] the steps. */
    private static int[][] moves(CaseRng rng, int index) {
        switch (index) {
            case NO_MOVES_ROUND:
                return new int[][] {new int[0], new int[0]};
            case FIRST_ONLY_ROUND:
                return new int[][] {{0, 0}, {rng.nextInt(1, MOST_STEP + 1), rng.nextInt(1, MOST_STEP + 1)}};
            case WALL_ROUND:
                return new int[][] {{1, 1}, {3, -5}};
            case BOTH_ROUND:
                return new int[][] {{0, 1, 0, 1, 0, 1}, randomSteps(rng, BOTH_MOVES)};
            default: {
                int count = rng.nextInt(MOST_MOVES + 1);
                int[] carts = new int[count];
                for (int i = 0; i < count; i++) {
                    carts[i] = rng.nextInt(2);
                }
                return new int[][] {carts, randomSteps(rng, count)};
            }
        }
    }

    /** count steps, each 1 to MOST_STEP, forward or back: never 0. */
    private static int[] randomSteps(CaseRng rng, int count) {
        int[] steps = new int[count];
        for (int i = 0; i < count; i++) {
            steps[i] = rng.nextInt(1, MOST_STEP + 1);
            if (rng.nextBoolean()) {
                steps[i] = -steps[i];
            }
        }
        return steps;
    }

    /** The right report: {first position, first moves, second position, second moves}. */
    private static int[] expected(int[] carts, int[] steps) {
        int[] position = new int[2];
        int[] moves = new int[2];
        for (int i = 0; i < carts.length; i++) {
            int which = carts[i] == 0 ? 0 : 1;
            if (steps[i] > 0) {
                position[which] = position[which] + steps[i];
            } else {
                position[which] = Math.max(0, position[which] + steps[i]);
            }
            moves[which] = moves[which] + 1;
        }
        return new int[] {position[0], moves[0], position[1], moves[1]};
    }

    /** A report in words: where each cart stands and after how many moves. */
    private static String words(int[] report) {
        return "the first cart at position " + report[0] + " after " + Values.count(report[1], "move", "moves")
                + " and the second cart at position " + report[2] + " after " + Values.count(report[3], "move", "moves");
    }

    /** The shown test: both carts move, the second one once, and the first one goes forward and then back, so each cart keeps its own numbers. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] carts = {0, 1, 0};
        int[] steps = {3, 4, -1};
        return new Case("the carts " + Values.list(carts) + " and steps " + Values.list(steps), Plot.of(1, 1),
                Call.method(RUN, Call.of(carts), Call.of(steps)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("carts-right", "Wrong cart state", WindUpCartsChecks::cartsRight));
    }

    /** wind returns the position and the move count of each cart, each cart keeping its own numbers. */
    private static void cartsRight(CaseState state, CheckResult result) {
        int[] carts = state.call().args().get(0).intArray();
        int[] steps = state.call().args().get(1).intArray();
        int[] want = expected(carts, steps);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your wind method returned null; it should return a list of 4 numbers: " + words(want));
            return;
        }
        if (got.length != want.length) {
            result.fail("your wind method returned " + Values.list(got) + ", a list of " + got.length + " numbers; the right answer is "
                    + Values.list(want) + ": first position, first moves, second position, second moves");
            return;
        }
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your carts reported " + words(got) + "; the right report is " + words(want)
                + ": each cart keeps its own numbers; back stops at 0");
    }
}
