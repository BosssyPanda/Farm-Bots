package farmbots.islands.hedgemaze;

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
 * mastery-garden (Hedge Maze, IB B2.4.5 recursion): the harness calls int sumTo(int n) for n from 0 to 100 and grades
 * the return value against 1 + 2 + ... + n. Case 0 is n = 0, the base case: a base case written only for 1 never
 * stops there, and one that returns 1 there is wrong. Case 1 is n = 100, the deepest; case 2 is n = 1; the rest are
 * random from 2 to 99. The first pass grades the answers only; the deeper pass adds the recursion rule and evidence.
 */
public final class MasteryGardenChecks implements ObjectiveChecks {
    private static final String METHOD = "sumTo";
    private static final int BASE_CASE = 0;
    private static final int DEEPEST_CASE = 1;
    private static final int ONE_ROW_CASE = 2;
    private static final int MAX_ROWS = 100;
    private static final int MIN_RANDOM = 2;
    private static final int N_ARG = 0;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int n;
        if (index == BASE_CASE) {
            n = 0;
        } else if (index == DEEPEST_CASE) {
            n = MAX_ROWS;
        } else if (index == ONE_ROW_CASE) {
            n = 1;
        } else {
            n = rng.nextInt(MIN_RANDOM, MAX_ROWS);
        }
        return new Case("the call sumTo(" + n + ")", field(), Call.method(METHOD, Call.of(n)));
    }

    /** The method reads only n; the harness still runs it on a field, the smallest one, built per case. */
    private static Plot field() {
        return Plot.of(1, 1);
    }

    /** run.call.expected: 1 + 2 + ... + n, as rightTotal judges. */
    @Override
    public Object expected(Case kase) {
        int n = kase.call().args().get(N_ARG).intValue();
        return n * (n + 1) / 2;
    }

    /** Shows sumTo(5): 5 + 4 + 3 + 2 + 1, a small typical case with a clear answer. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int n = 5;
        return new Case("the call sumTo(" + n + ")", field(), Call.method(METHOD, Call.of(n)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("right-total", "Wrong total", MasteryGardenChecks::rightTotal));
    }

    /** The method returned 1 + 2 + ... + n. */
    private static void rightTotal(CaseState state, CheckResult result) {
        int n = state.call().args().get(N_ARG).intValue();
        int expected = n * (n + 1) / 2;
        int answer = state.returnedInt();
        if (answer == expected) {
            result.pass();
            return;
        }
        result.fail("your method returned " + answer + "; the right answer is " + expected);
    }
}
