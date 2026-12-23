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
 * field-stats (Market Town, IB B2.2.2 arrays): the player's Strategy declares average and bestIndex, each
 * taking a list of harvest scores as an int[], and the harness calls them itself (wrapper none). Case i calls
 * average when i is even and bestIndex when it is odd, 12 cases each; each check judges only its method's
 * cases and grades the returned value against the scores the harness passed in.
 *
 * <p>Rounds (case index / 2), the same on every seed: round 0 is one score and round 1 twelve (the extremes).
 * For average, round 2's total leaves a remainder of at least half the length, so rounding the true average
 * gives a different answer from whole-number division. For bestIndex, round 2 puts a strictly highest score
 * first, round 3 puts it last, and round 4 ties two highest scores, where the first index is the answer (so
 * a comparison with >= fails). Other rounds are random lists of 2 to 12 scores, where ties can also occur.
 */
public final class FieldStatsChecks implements ObjectiveChecks {
    private static final String AVERAGE = "average";
    private static final String BEST_INDEX = "bestIndex";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(AVERAGE, BEST_INDEX);
    private static final int MOST_SCORES = 12;
    private static final int ONE_SCORE_ROUND = 0;
    private static final int MOST_SCORES_ROUND = 1;
    private static final int ROUNDING_ROUND = 2;
    private static final int BEST_FIRST_ROUND = 2;
    private static final int BEST_LAST_ROUND = 3;
    private static final int TIE_ROUND = 4;
    /** Ordinary scores lie from LOW_SCORE to TOP_SCORE; a pinned highest lies above ORDINARY_MAX. */
    private static final int LOW_SCORE = 40;
    private static final int ORDINARY_MAX = 94;
    private static final int TOP_SCORE = 100;
    /** Round 2's average scores stay at or below this, so adding up to 11 to one of them keeps it a score. */
    private static final int ROUNDING_MAX = 88;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int[] scores = method.equals(AVERAGE) ? averageScores(rng, round) : bestScores(rng, round);
        return new Case("the scores " + Values.list(scores), Plot.of(scores.length, 1), Call.method(method, Call.of(scores)));
    }

    private static int length(CaseRng rng, int round, int fewest) {
        return round == ONE_SCORE_ROUND ? 1 : round == MOST_SCORES_ROUND ? MOST_SCORES : rng.nextInt(fewest, MOST_SCORES + 1);
    }

    private static int[] random(CaseRng rng, int length, int lo, int hi) {
        int[] values = new int[length];
        for (int i = 0; i < length; i++) {
            values[i] = rng.nextInt(lo, hi + 1);
        }
        return values;
    }

    /** average's scores: in round 2 the total's remainder is length - 1, so rounding up and dropping the remainder differ. */
    private static int[] averageScores(CaseRng rng, int round) {
        if (round != ROUNDING_ROUND) {
            return random(rng, length(rng, round, 2), LOW_SCORE, TOP_SCORE);
        }
        int length = rng.nextInt(2, MOST_SCORES + 1);
        int[] scores = random(rng, length, LOW_SCORE, ROUNDING_MAX);
        int total = 0;
        for (int score : scores) {
            total += score;
        }
        scores[rng.nextInt(length)] += (length - 1 - total % length + length) % length;
        return scores;
    }

    /** bestIndex's scores: a strictly highest score first (round 2) or last (round 3), or two tied highest scores (round 4). */
    private static int[] bestScores(CaseRng rng, int round) {
        if (round == BEST_FIRST_ROUND || round == BEST_LAST_ROUND) {
            int[] scores = random(rng, rng.nextInt(2, MOST_SCORES + 1), LOW_SCORE, ORDINARY_MAX);
            scores[round == BEST_FIRST_ROUND ? 0 : scores.length - 1] = rng.nextInt(ORDINARY_MAX + 1, TOP_SCORE + 1);
            return scores;
        }
        if (round == TIE_ROUND) {
            int[] scores = random(rng, rng.nextInt(3, MOST_SCORES + 1), LOW_SCORE, ORDINARY_MAX);
            int first = rng.nextInt(scores.length - 1);
            int second = rng.nextInt(first + 1, scores.length);
            int best = rng.nextInt(ORDINARY_MAX + 1, TOP_SCORE + 1);
            scores[first] = best;
            scores[second] = best;
            return scores;
        }
        return random(rng, length(rng, round, 2), LOW_SCORE, TOP_SCORE);
    }

    /** run.call.expected: the whole-number average, or the first index of the highest score, by method, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[] scores = kase.call().args().get(0).intArray();
        if (kase.call().name().equals(AVERAGE)) {
            int total = 0;
            for (int score : scores) {
                total += score;
            }
            return total / scores.length;
        }
        if (kase.call().name().equals(BEST_INDEX)) {
            int best = 0;
            for (int i = 1; i < scores.length; i++) {
                if (scores[i] > scores[best]) {
                    best = i;
                }
            }
            return best;
        }
        return null;
    }

    /** The shown scores: four round numbers whose average, 75, is easy to check in the head. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] scores = {60, 70, 80, 90};
        return new Case("the scores " + Values.list(scores), Plot.of(scores.length, 1), Call.method(AVERAGE, Call.of(scores)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("average-found", "Wrong average", FieldStatsChecks::averageFound),
                new Check("best-index-found", "Wrong index", FieldStatsChecks::bestIndexFound));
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

    /** average returns the total divided by the number of scores, as whole numbers. */
    private static void averageFound(CaseState state, CheckResult result) {
        if (!judges(state, AVERAGE, result)) {
            return;
        }
        int[] scores = scores(state);
        int total = 0;
        for (int score : scores) {
            total += score;
        }
        int average = total / scores.length;
        int got = state.returnedInt();
        if (got == average) {
            result.pass();
            return;
        }
        result.fail("your average method returned " + got + ", but the right answer is " + total + " / " + scores.length + " = " + average
                + ", the total divided by scores.length; whole-number division drops the remainder");
    }

    /** bestIndex returns the first index of the highest score. */
    private static void bestIndexFound(CaseState state, CheckResult result) {
        if (!judges(state, BEST_INDEX, result)) {
            return;
        }
        int[] scores = scores(state);
        int best = 0;
        for (int i = 1; i < scores.length; i++) {
            if (scores[i] > scores[best]) {
                best = i;
            }
        }
        int got = state.returnedInt();
        if (got == best) {
            result.pass();
            return;
        }
        result.fail("your bestIndex method returned " + got + ", but the highest score, " + scores[best] + ", is first found at index " + best
                + "; keep the index of each new highest score, and on a tie keep the first one");
    }
}
