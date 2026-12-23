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
 * improving-scores (Market Town, IB B2.2.2 arrays): the player's Strategy declares improved and finalAverage,
 * each taking a list of scores as an int[], and the harness calls them itself (wrapper none). The scores
 * improved when no score is lower than the one before it (equal scores still count). finalAverage averages
 * the back half (from index length / 2) when they improved, and every score otherwise, as whole numbers.
 * Case i calls improved when i is even and finalAverage when it is odd, 12 cases each; each check judges only
 * its method's cases and grades the returned value.
 *
 * <p>Rounds (case index / 2), the same on every seed: round 0 is one score and round 1 twelve rising scores
 * (the extremes); round 2 rises with two equal scores side by side, so a test that wants each score higher
 * fails; round 3 drops only at the last index and round 4 only at index 1, so a loop that skips either pair
 * fails; round 5 rises over an odd length, where the back half starts at the middle score; round 6 has two
 * scores; the other rounds are random, half rising and half with one drop at a random index.
 */
public final class ImprovingScoresChecks implements ObjectiveChecks {
    private static final String IMPROVED = "improved";
    private static final String FINAL_AVERAGE = "finalAverage";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(IMPROVED, FINAL_AVERAGE);
    private static final int MOST_SCORES = 12;
    private static final int ONE_SCORE_ROUND = 0;
    private static final int MOST_SCORES_ROUND = 1;
    private static final int EQUAL_PAIR_ROUND = 2;
    private static final int LAST_DROP_ROUND = 3;
    private static final int FIRST_DROP_ROUND = 4;
    private static final int ODD_LENGTH_ROUND = 5;
    private static final int TWO_SCORES_ROUND = 6;
    /** A rising list starts from FIRST_LOW to FIRST_HIGH and climbs by 0 to MOST_CLIMB each step: 95 at most. */
    private static final int FIRST_LOW = 20;
    private static final int FIRST_HIGH = 40;
    private static final int MOST_CLIMB = 5;
    /** A drop takes 1 to MOST_DROP off the score before it. */
    private static final int MOST_DROP = 10;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int[] scores = scores(rng, method, index / METHODS.size());
        return new Case("the scores " + Values.list(scores), Plot.of(scores.length, 1), Call.method(method, Call.of(scores)));
    }

    private static int[] scores(CaseRng rng, String method, int round) {
        switch (round) {
            case ONE_SCORE_ROUND:
                return rising(rng, 1);
            case MOST_SCORES_ROUND:
                return rising(rng, MOST_SCORES);
            case EQUAL_PAIR_ROUND: {
                int[] scores = rising(rng, rng.nextInt(3, MOST_SCORES + 1));
                int at = rng.nextInt(1, scores.length);
                scores[at] = scores[at - 1];
                return scores;
            }
            case LAST_DROP_ROUND: {
                int length = rng.nextInt(2, MOST_SCORES + 1);
                return withDrop(rng, length, length - 1);
            }
            case FIRST_DROP_ROUND:
                return withDrop(rng, rng.nextInt(3, MOST_SCORES + 1), 1);
            case ODD_LENGTH_ROUND:
                return rising(rng, 2 * rng.nextInt(1, MOST_SCORES / 2) + 1);
            case TWO_SCORES_ROUND:
                return method.equals(IMPROVED) ? withDrop(rng, 2, 1) : rising(rng, 2);
            default: {
                int length = rng.nextInt(2, MOST_SCORES + 1);
                return rng.nextBoolean() ? rising(rng, length) : withDrop(rng, length, rng.nextInt(1, length));
            }
        }
    }

    /** Scores that never drop: each is 0 to MOST_CLIMB above the one before. */
    private static int[] rising(CaseRng rng, int length) {
        int[] scores = new int[length];
        scores[0] = rng.nextInt(FIRST_LOW, FIRST_HIGH + 1);
        for (int i = 1; i < length; i++) {
            scores[i] = scores[i - 1] + rng.nextInt(MOST_CLIMB + 1);
        }
        return scores;
    }

    /** Rising scores with exactly one drop, at index at (1 or more): it falls below the score before it, and the rest rise again. */
    private static int[] withDrop(CaseRng rng, int length, int at) {
        int[] scores = rising(rng, length);
        scores[at] = scores[at - 1] - rng.nextInt(1, MOST_DROP + 1);
        return scores;
    }

    /**
     * run.call.expected: improved is whether the scores never drop; finalAverage averages the back half when they never drop
     * and every score when they do, as the checks judge.
     */
    @Override
    public Object expected(Case kase) {
        int[] scores = kase.call().args().get(0).intArray();
        boolean improved = firstDrop(scores) < 0;
        if (kase.call().name().equals(IMPROVED)) {
            return improved;
        }
        if (kase.call().name().equals(FINAL_AVERAGE)) {
            int start = improved ? scores.length / 2 : 0;
            int sum = 0;
            for (int i = start; i < scores.length; i++) {
                sum += scores[i];
            }
            return sum / (scores.length - start);
        }
        return null;
    }

    /** The shown scores: they never drop (one equal pair), so improved is true and the start code's false is wrong. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] scores = {50, 60, 60, 75};
        return new Case("the scores " + Values.list(scores), Plot.of(scores.length, 1), Call.method(IMPROVED, Call.of(scores)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("improvement-spotted", "Wrong answer", ImprovingScoresChecks::improvementSpotted),
                new Check("final-average-found", "Wrong average", ImprovingScoresChecks::finalAverageFound));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** The scores as the harness passed them (the method may have changed its own copy). */
    private static int[] scores(CaseState state) {
        return state.call().args().get(0).intArray();
    }

    /** The first index whose score is lower than the one before it, or -1 when the scores never drop. */
    private static int firstDrop(int[] scores) {
        for (int i = 1; i < scores.length; i++) {
            if (scores[i] < scores[i - 1]) {
                return i;
            }
        }
        return -1;
    }

    /** improved returns true exactly when no score is lower than the one before it. */
    private static void improvementSpotted(CaseState state, CheckResult result) {
        if (!judges(state, IMPROVED, result)) {
            return;
        }
        int[] scores = scores(state);
        int drop = firstDrop(scores);
        boolean answer = drop < 0;
        boolean got = state.returnedBoolean();
        if (got == answer) {
            result.pass();
            return;
        }
        result.fail("your improved method returned " + got + ", but " + (answer ? "no score is lower than the one before it"
                : "the score " + scores[drop] + " at index " + drop + " is lower than " + scores[drop - 1] + " just before it")
                + "; return false only when some score is lower than the one before it");
    }

    /** finalAverage averages the back half when the scores improved, and every score when they did not. */
    private static void finalAverageFound(CaseState state, CheckResult result) {
        if (!judges(state, FINAL_AVERAGE, result)) {
            return;
        }
        int[] scores = scores(state);
        boolean improved = firstDrop(scores) < 0;
        int start = improved ? scores.length / 2 : 0;
        int sum = 0;
        for (int i = start; i < scores.length; i++) {
            sum += scores[i];
        }
        int count = scores.length - start;
        int average = sum / count;
        int got = state.returnedInt();
        if (got == average) {
            result.pass();
            return;
        }
        String backHalf = start == scores.length - 1 ? "index " + start : "indexes " + start + " to " + (scores.length - 1);
        result.fail("your finalAverage method returned " + got + ", but the right answer is " + sum + " / " + count + " = " + average + ": "
                + (improved ? "the scores never drop, so average the back half, " + backHalf : "a score drops, so average every score")
                + "; whole-number division drops the remainder");
    }
}
