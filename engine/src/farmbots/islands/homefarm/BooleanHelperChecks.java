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
 * boolean-helper (Home Farm, IB B2.3.4 methods): the player writes {@code boolean isRipe(int growth)}, true when
 * the growth is {@link #RIPE_AT} or more. The harness calls it with each case's growth (a HARNESS requiresMethod
 * rule; wrapper none) and grades the boolean it returns; v1 graded the watched results of isRipe(3), (5) and (8).
 *
 * <p>Growth runs from 0 to 20. On every seed: case 0 is 0 and case 1 is 20, the extremes; case 2 is exactly 5,
 * where "more than 5" goes wrong, and case 3 is 4, just under it. The rest are random.
 */
public final class BooleanHelperChecks implements ObjectiveChecks {
    private static final String METHOD = "isRipe";
    private static final int RIPE_AT = 5;
    private static final int MAX_GROWTH = 20;
    private static final int LEAST_CASE = 0;
    private static final int MOST_CASE = 1;
    private static final int EXACTLY_RIPE_CASE = 2;
    private static final int JUST_UNDER_CASE = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int growth;
        if (index == LEAST_CASE) {
            growth = 0;
        } else if (index == MOST_CASE) {
            growth = MAX_GROWTH;
        } else if (index == EXACTLY_RIPE_CASE) {
            growth = RIPE_AT;
        } else if (index == JUST_UNDER_CASE) {
            growth = RIPE_AT - 1;
        } else {
            growth = rng.nextInt(MAX_GROWTH + 1);
        }
        return new Case(METHOD + "(" + growth + ")", Plot.of(1, 1), Call.method(METHOD, Call.of(growth)));
    }

    /** run.call.expected: whether the growth reaches RIPE_AT, as ripeRight judges. */
    @Override
    public Object expected(Case kase) {
        return kase.call().args().get(0).intValue() >= RIPE_AT;
    }

    /**
     * The call the board shows: isRipe(8), a clearly ripe crop, so the right answer is true and the start code's false is wrong.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int growth = 8;
        return new Case(METHOD + "(" + growth + ")", Plot.of(1, 1), Call.method(METHOD, Call.of(growth)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("ripe-right", "Wrong answer", BooleanHelperChecks::ripeRight));
    }

    /** isRipe returns growth >= RIPE_AT. */
    private static void ripeRight(CaseState state, CheckResult result) {
        int growth = state.call().args().get(0).intValue();
        boolean expected = growth >= RIPE_AT;
        boolean answer = state.returnedBoolean();
        if (answer != expected) {
            String why = expected ? "growth " + growth + " is " + RIPE_AT + " or more, so the crop is ripe"
                    : "growth " + growth + " is less than " + RIPE_AT + ", so the crop is not ripe yet";
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + why);
            return;
        }
        result.pass();
    }
}
