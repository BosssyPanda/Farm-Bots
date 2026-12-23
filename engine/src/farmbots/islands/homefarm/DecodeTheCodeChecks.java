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
 * decode-the-code (Home Farm, IB B2.1.1 variables and types: digits with % and /): the player fills in three
 * methods with one return expression each, reading one digit of a 4-digit code: {@code int ones(int code)} (code %
 * 10), {@code int tens(int code)} ((code / 10) % 10) and {@code int thousands(int code)} (code / 1000). The harness
 * calls each method itself (three HARNESS requiresMethod rules; wrapper none, user ruling 2026-12-12): case i calls
 * ones, tens or thousands as i % 3 is 0, 1 or 2, and each check judges only its own method's cases. v1 graded the
 * watched digits of 5238.
 *
 * <p>Codes run from 1000 to 9999. On every seed: the smallest code, 1000, for all three (cases 0, 4 and 5: its
 * ones and tens digits are 0) and the largest, 9999 (cases 3, 1 and 2); a code ending in 0 for ones (case 6); a
 * code whose tens digit is 0 while its hundreds and ones digits are not (case 7), so reading the wrong digit shows;
 * and a random code for thousands (case 8). The rest are random.
 */
public final class DecodeTheCodeChecks implements ObjectiveChecks {
    private static final String ONES = "ones";
    private static final String TENS = "tens";
    private static final String THOUSANDS = "thousands";
    private static final List<String> METHODS = List.of(ONES, TENS, THOUSANDS);
    private static final int MIN_CODE = 1000;
    private static final int MAX_CODE = 9999;
    /** The codes of cases 0 to 5: the smallest and the largest code for each method. */
    private static final List<Integer> PINNED_CODES = List.of(MIN_CODE, MAX_CODE, MAX_CODE, MAX_CODE, MIN_CODE, MIN_CODE);
    private static final int ENDS_IN_ZERO_CASE = 6;
    private static final int TENS_ZERO_CASE = 7;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int code;
        if (index < PINNED_CODES.size()) {
            code = PINNED_CODES.get(index);
        } else if (index == ENDS_IN_ZERO_CASE) {
            code = 10 * rng.nextInt(MIN_CODE / 10, MAX_CODE / 10 + 1);
        } else if (index == TENS_ZERO_CASE) {
            code = 1000 * rng.nextInt(1, 10) + 100 * rng.nextInt(1, 10) + rng.nextInt(1, 10);
        } else {
            code = rng.nextInt(MIN_CODE, MAX_CODE + 1);
        }
        return new Case(method + "(" + code + ")", Plot.of(1, 1), Call.method(method, Call.of(code)));
    }

    /** run.call.expected: the code's digit worth 1, 10 or 1000, by method, as judge computes it. */
    @Override
    public Object expected(Case kase) {
        int code = kase.call().args().get(0).intValue();
        String method = kase.call().name();
        if (method.equals(ONES)) {
            return code % 10;
        }
        if (method.equals(TENS)) {
            return code / 10 % 10;
        }
        if (method.equals(THOUSANDS)) {
            return code / 1000 % 10;
        }
        return null;
    }

    /**
     * The case the board shows: the task's own example, ones(5238), whose last digit is 8.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case(ONES + "(5238)", Plot.of(1, 1), Call.method(ONES, Call.of(5238)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("ones-right", "Wrong ones digit", DecodeTheCodeChecks::onesRight),
                new Check("tens-right", "Wrong tens digit", DecodeTheCodeChecks::tensRight),
                new Check("thousands-right", "Wrong thousands digit", DecodeTheCodeChecks::thousandsRight));
    }

    private static void onesRight(CaseState state, CheckResult result) {
        judge(state, result, ONES, 1);
    }

    private static void tensRight(CaseState state, CheckResult result) {
        judge(state, result, TENS, 10);
    }

    private static void thousandsRight(CaseState state, CheckResult result) {
        judge(state, result, THOUSANDS, 1000);
    }

    /** The method returns the code's digit worth place (1, 10 or 1000); the other methods' cases pass here. */
    private static void judge(CaseState state, CheckResult result, String method, int place) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int code = state.call().args().get(0).intValue();
        int expected = code / place % 10;
        int answer = state.returnedInt();
        if (answer != expected) {
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + code + " has the digits " + code / 1000 + ", "
                    + code / 100 % 10 + ", " + code / 10 % 10 + " and " + code % 10 + ", so its " + method + " digit is " + expected);
            return;
        }
        result.pass();
    }
}
