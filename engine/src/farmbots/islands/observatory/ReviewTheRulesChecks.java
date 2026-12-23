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
 * review-the-rules (Observatory, IB A4.4.2 technology and society): the player writes
 * {@code int yearsToReview(int users, int growth, int reviewAt)} (the years until the users are more than reviewAt),
 * {@code int countPervasive(int[] reach, int reviewAt)} (how many reach more than reviewAt) and
 * {@code int accessGap(int[] access)} (the largest percent minus the smallest). The harness calls each method itself
 * (wrapper none): case i calls METHODS.get(i % 3) and each check judges only its own method's cases. In yearsToReview round 1 the users land
 * exactly on reviewAt, and in countPervasive round 2 one reach equals reviewAt (it does not count); no other case sits on the edge.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: yearsToReview round 0 starts above reviewAt (0 years);
 * countPervasive round 0 has none pervasive and round 1 all of them; accessGap round 0 has equal groups (a gap of 0).
 * The other rounds are random.
 */
public final class ReviewTheRulesChecks implements ObjectiveChecks {
    private static final String YEARS = "yearsToReview";
    private static final String PERVASIVE = "countPervasive";
    private static final String GAP = "accessGap";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(YEARS, PERVASIVE, GAP);

    private static int yearsOf(int users, int growth, int reviewAt) {
        int years = 0;
        while (users <= reviewAt) {
            users += growth;
            years++;
        }
        return years;
    }

    private static int pervasiveOf(int[] reach, int reviewAt) {
        int total = 0;
        for (int value : reach) {
            if (value > reviewAt) {
                total++;
            }
        }
        return total;
    }

    private static int gapOf(int[] access) {
        int most = access[0];
        int least = access[0];
        for (int value : access) {
            most = Math.max(most, value);
            least = Math.min(least, value);
        }
        return most - least;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(YEARS)) {
            int users = rng.nextInt(1, 21);
            int growth = rng.nextInt(2, 10);
            int reviewAt;
            if (round == 0) {
                reviewAt = users - rng.nextInt(1, users + 1);
            } else if (round == 1) {
                reviewAt = users + growth * rng.nextInt(2, 8);
            } else {
                reviewAt = users + rng.nextInt(5, 60);
                while ((reviewAt - users) % growth == 0) {
                    reviewAt++;
                }
            }
            return new Case("the users " + users + ", the growth " + growth + " and the reviewAt " + reviewAt, Plot.of(1, 1),
                    Call.method(YEARS, Call.of(users), Call.of(growth), Call.of(reviewAt)));
        }
        if (method.equals(PERVASIVE)) {
            int length = rng.nextInt(4, 9);
            int reviewAt = rng.nextInt(300, 801);
            int[] reach = new int[length];
            for (int i = 0; i < length; i++) {
                boolean above = round == 1 || (round != 0 && rng.nextBoolean());
                reach[i] = above ? reviewAt + rng.nextInt(1, 700) : rng.nextInt(10, reviewAt);
            }
            if (round == 2) {
                reach[0] = reviewAt;
            }
            return new Case("the reach " + Values.list(reach) + " and the reviewAt " + reviewAt, Plot.of(1, 1),
                    Call.method(PERVASIVE, Call.of(reach), Call.of(reviewAt)));
        }
        int length = rng.nextInt(3, 7);
        int[] access = new int[length];
        int same = rng.nextInt(5, 96);
        for (int i = 0; i < length; i++) {
            access[i] = round == 0 ? same : rng.nextInt(5, 96);
        }
        return new Case("the access " + Values.list(access), Plot.of(1, 1), Call.method(GAP, Call.of(access)));
    }

    /** run.call.expected: the right years, count or gap (an int), as judge computes it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(YEARS)) {
            return yearsOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue(), kase.call().args().get(2).intValue());
        }
        if (method.equals(PERVASIVE)) {
            return pervasiveOf(kase.call().args().get(0).intArray(), kase.call().args().get(1).intValue());
        }
        if (method.equals(GAP)) {
            return gapOf(kase.call().args().get(0).intArray());
        }
        return null;
    }

    /** The briefing's example: 3 users and 4 more each year pass 20 after 5 years (the users never land on 20). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case("the users 3, the growth 4 and the reviewAt 20", Plot.of(1, 1),
                Call.method(YEARS, Call.of(3), Call.of(4), Call.of(20)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("years-right", "Wrong number of years", (state, result) -> judge(state, result, YEARS)),
                new Check("pervasive-right", "Wrong count of pervasive technologies", (state, result) -> judge(state, result, PERVASIVE)),
                new Check("gap-right", "Wrong access gap", (state, result) -> judge(state, result, GAP)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want;
        String working;
        if (method.equals(YEARS)) {
            int users = state.call().args().get(0).intValue();
            int growth = state.call().args().get(1).intValue();
            int reviewAt = state.call().args().get(2).intValue();
            want = yearsOf(users, growth, reviewAt);
            working = "start at " + users + " users, add " + growth + " each year, and count the years until the users are more than " + reviewAt;
        } else if (method.equals(PERVASIVE)) {
            int reviewAt = state.call().args().get(1).intValue();
            want = pervasiveOf(state.call().args().get(0).intArray(), reviewAt);
            working = want + " technologies reach more than " + reviewAt + " people";
        } else {
            int[] access = state.call().args().get(0).intArray();
            want = gapOf(access);
            working = "the largest percent minus the smallest percent of " + Values.list(access);
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
