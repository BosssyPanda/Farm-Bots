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
 * recursive-power (Hedge Maze, IB B2.4.5 recursion): the harness calls int power(int base, int exp) for a base from -9
 * to 10 and an exp of 0 or more whose answer fits in an int, and grades the return value against base multiplied by
 * itself exp times. Case 0 has exp 0, the base case, with a base from 2 to 9 (so returning base there is wrong); case
 * 1 is power(2, 30), the deepest; case 2 has base 0; case 3 a negative base with an odd exp, so the answer is
 * negative. The rest are random. The first pass grades the answers only; the deeper pass adds the recursion rule and
 * evidence.
 */
public final class RecursivePowerChecks implements ObjectiveChecks {
    private static final String METHOD = "power";
    private static final int BASE_CASE = 0;
    private static final int DEEPEST_CASE = 1;
    private static final int ZERO_BASE_CASE = 2;
    private static final int NEGATIVE_BASE_CASE = 3;
    private static final int DEEPEST_BASE = 2;
    private static final int DEEPEST_EXP = 30;
    private static final int MIN_BASE = -9;
    private static final int MAX_BASE = 10;
    /** The smallest and largest size of base for cases 0 and 3. */
    private static final int MIN_BIG_BASE = 2;
    private static final int MAX_BIG_BASE = 9;
    /** The largest exp for a base of -1, 0 or 1, whose powers never grow. */
    private static final int SMALL_BASE_MAX_EXP = 20;
    private static final int MAX_ZERO_BASE_EXP = 9;
    private static final int BASE_ARG = 0;
    private static final int EXP_ARG = 1;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int base;
        int exp;
        switch (index) {
            case BASE_CASE:
                base = rng.nextInt(MIN_BIG_BASE, MAX_BIG_BASE + 1);
                exp = 0;
                break;
            case DEEPEST_CASE:
                base = DEEPEST_BASE;
                exp = DEEPEST_EXP;
                break;
            case ZERO_BASE_CASE:
                base = 0;
                exp = rng.nextInt(1, MAX_ZERO_BASE_EXP + 1);
                break;
            case NEGATIVE_BASE_CASE:
                base = -rng.nextInt(MIN_BIG_BASE, MAX_BIG_BASE + 1);
                exp = 2 * rng.nextInt((maxExp(base) + 1) / 2) + 1;
                break;
            default:
                base = rng.nextInt(MIN_BASE, MAX_BASE + 1);
                exp = rng.nextInt(1, maxExp(base) + 1);
                break;
        }
        return new Case("the call power(" + base + ", " + exp + ")", field(), Call.method(METHOD, Call.of(base), Call.of(exp)));
    }

    /** The largest exp for which base to the power exp fits in an int (SMALL_BASE_MAX_EXP for -1, 0 and 1). */
    private static int maxExp(int base) {
        long size = Math.abs((long) base);
        if (size <= 1) {
            return SMALL_BASE_MAX_EXP;
        }
        int exp = 0;
        long value = 1;
        while (value * size <= Integer.MAX_VALUE) {
            value *= size;
            exp++;
        }
        return exp;
    }

    /** The method reads only its two numbers; the harness still runs it on a field, the smallest one, built per case. */
    private static Plot field() {
        return Plot.of(1, 1);
    }

    /** base multiplied by itself exp times (1 for exp 0), in a long so a value past int's range shows whole. */
    private static long power(int base, int exp) {
        long product = 1;
        for (int k = 0; k < exp; k++) {
            product *= base;
        }
        return product;
    }

    /** run.call.expected: base to the power exp, as rightAnswer judges; null when it does not fit the method's int. */
    @Override
    public Object expected(Case kase) {
        long right = power(kase.call().args().get(BASE_ARG).intValue(), kase.call().args().get(EXP_ARG).intValue());
        return right == (int) right ? Integer.valueOf((int) right) : null;
    }

    /** Shows power(2, 6), the example of the hint: 2 doubled 6 times. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int base = 2;
        int exp = 6;
        return new Case("the call power(" + base + ", " + exp + ")", field(), Call.method(METHOD, Call.of(base), Call.of(exp)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("right-answer", "Wrong result", RecursivePowerChecks::rightAnswer));
    }

    /** The method returned base multiplied by itself exp times (1 for exp 0). */
    private static void rightAnswer(CaseState state, CheckResult result) {
        int base = state.call().args().get(BASE_ARG).intValue();
        int exp = state.call().args().get(EXP_ARG).intValue();
        long expected = power(base, exp);
        int answer = state.returnedInt();
        if (answer == expected) {
            result.pass();
            return;
        }
        result.fail("your method returned " + answer + "; the right answer is " + expected);
    }
}
