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
 * recursive-factorial (Hedge Maze, IB B2.4.5 recursion): the harness calls int factorial(int n) for n from 0 to 12
 * (12! is the largest factorial an int holds) and grades the return value against 1 * 2 * ... * n. Case 0 is n = 0,
 * the base case; case 1 is n = 12, the deepest; case 2 is n = 1; the rest are random from 2 to 11. The first pass
 * grades the answers only; the deeper pass adds the recursion rule and evidence.
 */
public final class RecursiveFactorialChecks implements ObjectiveChecks {
    private static final String METHOD = "factorial";
    private static final int BASE_CASE = 0;
    private static final int DEEPEST_CASE = 1;
    private static final int ONE_CASE = 2;
    private static final int MAX_N = 12;
    private static final int MIN_RANDOM = 2;
    private static final int N_ARG = 0;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int n;
        if (index == BASE_CASE) {
            n = 0;
        } else if (index == DEEPEST_CASE) {
            n = MAX_N;
        } else if (index == ONE_CASE) {
            n = 1;
        } else {
            n = rng.nextInt(MIN_RANDOM, MAX_N);
        }
        return new Case("the call factorial(" + n + ")", field(), Call.method(METHOD, Call.of(n)));
    }

    /** The method reads only n; the harness still runs it on a field, the smallest one, built per case. */
    private static Plot field() {
        return Plot.of(1, 1);
    }

    /** 1 * 2 * ... * n (1 for n = 0), in a long so a value past int's range shows whole. */
    private static long factorial(int n) {
        long product = 1;
        for (int k = 2; k <= n; k++) {
            product *= k;
        }
        return product;
    }

    /** run.call.expected: n!, as rightAnswer judges; null when it does not fit the method's int, since no answer could match. */
    @Override
    public Object expected(Case kase) {
        long right = factorial(kase.call().args().get(N_ARG).intValue());
        return right == (int) right ? Integer.valueOf((int) right) : null;
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("right-answer", "Wrong result", RecursiveFactorialChecks::rightAnswer));
    }

    /** The method returned 1 * 2 * ... * n (1 for n = 0). */
    private static void rightAnswer(CaseState state, CheckResult result) {
        int n = state.call().args().get(N_ARG).intValue();
        long expected = factorial(n);
        int answer = state.returnedInt();
        if (answer == expected) {
            result.pass();
            return;
        }
        result.fail("your method returned " + answer + "; the right answer is " + expected);
    }
}
