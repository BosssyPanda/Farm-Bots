package farmbots.islands.homefarm;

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
 * bug-hunt (Home Farm, IB B2.1.4 debugging): the player fixes a planted-bug method, {@code int longestRun(String row)},
 * the length of the longest unbroken run of R (ripe) in a row of 1 to 16 tiles, each R or U (unripe). The starter
 * starts its loop at index 1 (the first tile is never read) and never compares a run that reaches the end of the
 * row with the best so far. The harness calls the one method itself (one HARNESS requiresMethod rule; wrapper
 * none), so the case index is the round, 24 cases, and one check judges all of them.
 *
 * <p>Rounds, the same shape on every seed: 0 is "R" (the starter returns 0); 1 is 3 to 8 U only; 2 has its longest
 * run (3 to 5 tiles) at the very start, the row ends in U and the later run is shorter; 3 has its longest run at
 * the very end, after a shorter run; 4 is sixteen R; 5 has runs only in the middle, with U at both ends, where the
 * starter happens to be right. The other rounds are random: 1 to 16 tiles, each R with probability 3 in 5.
 */
public final class BugHuntChecks implements ObjectiveChecks {
    private static final String LONGEST_RUN = "longestRun";
    private static final int MOST_TILES = 16;
    private static final int RIPE_IN_FIVE = 3;
    private static final int ONE_RIPE_ROUND = 0;
    private static final int NO_RIPE_ROUND = 1;
    private static final int START_RUN_ROUND = 2;
    private static final int END_RUN_ROUND = 3;
    private static final int ALL_RIPE_ROUND = 4;
    private static final int MIDDLE_RUNS_ROUND = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String row = row(rng, index);
        return new Case("the row " + quoted(row), Plot.of(1, 1), Call.method(LONGEST_RUN, Call.of(row)));
    }

    private static String row(CaseRng rng, int round) {
        switch (round) {
            case ONE_RIPE_ROUND:
                return "R";
            case NO_RIPE_ROUND:
                return repeat('U', rng.nextInt(3, 9));
            case START_RUN_ROUND: {
                int start = rng.nextInt(3, 6);
                return repeat('R', start) + "UU" + repeat('R', rng.nextInt(1, start)) + "U";
            }
            case END_RUN_ROUND: {
                int first = rng.nextInt(1, 4);
                int last = rng.nextInt(first + 1, first + 4);
                return "U" + repeat('R', first) + "U" + repeat('R', last);
            }
            case ALL_RIPE_ROUND:
                return repeat('R', MOST_TILES);
            case MIDDLE_RUNS_ROUND: {
                int first = rng.nextInt(1, 4);
                int second = rng.nextInt(1, 5);
                return "U" + repeat('R', first) + "U" + repeat('R', second) + "U";
            }
            default: {
                int length = rng.nextInt(1, MOST_TILES + 1);
                StringBuilder out = new StringBuilder();
                for (int i = 0; i < length; i++) {
                    out.append(rng.nextInt(5) < RIPE_IN_FIVE ? 'R' : 'U');
                }
                return out.toString();
            }
        }
    }

    private static String repeat(char c, int count) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < count; i++) {
            out.append(c);
        }
        return out.toString();
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** The length of the first longest run of R, and the index where it starts. */
    private static int[] longest(String row) {
        int bestLength = 0;
        int bestStart = 0;
        int run = 0;
        for (int i = 0; i < row.length(); i++) {
            if (row.charAt(i) == 'R') {
                run = run + 1;
                if (run > bestLength) {
                    bestLength = run;
                    bestStart = i - run + 1;
                }
            } else {
                run = 0;
            }
        }
        return new int[] {bestLength, bestStart};
    }

    /** run.call.expected: the length of the longest run of R, as runRight judges. */
    @Override
    public Object expected(Case kase) {
        return longest(kase.call().args().get(0).stringValue())[0];
    }

    /**
     * The call the board shows: the row "RRURRR", where the longest run (3) sits at the end and both planted bugs
     * make the start code answer 1.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String row = "RRURRR";
        return new Case("the row " + quoted(row), Plot.of(1, 1), Call.method(LONGEST_RUN, Call.of(row)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("run-right", "Wrong run", BugHuntChecks::runRight));
    }

    /** longestRun returns the length of the longest unbroken run of R. */
    private static void runRight(CaseState state, CheckResult result) {
        String row = state.call().args().get(0).stringValue();
        int[] want = longest(row);
        int got = state.returnedInt();
        if (got == want[0]) {
            result.pass();
            return;
        }
        String where;
        if (want[0] == 0) {
            where = "the row has no R, so there is no run";
        } else if (want[0] == 1) {
            where = "tile " + (want[1] + 1) + " is the longest run of R";
        } else {
            where = "tiles " + (want[1] + 1) + " to " + (want[1] + want[0]) + " are the longest run of R";
        }
        result.fail("your longestRun method returned " + got + "; the right answer is " + want[0] + ": " + where
                + " (tiles are counted from 1)");
    }
}
