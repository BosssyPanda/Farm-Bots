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
 * compose-helpers (Home Farm, IB B2.3.4 methods): the player writes {@code int cropYield(int water)}, water * 2 +
 * 1, and {@code int totalYield(int maxWater)}, the yields of the levels 0 to maxWater added up. The harness calls
 * each method itself (two HARNESS requiresMethod rules; wrapper none): even cases call cropYield, odd ones
 * totalYield, and each check judges only its own method's cases. v1 graded the watched loop counter and
 * totalYield(4) = 25 from run().
 *
 * <p>Water runs from 0 to 50 and maxWater from 0 to 20. On every seed: case 0 is cropYield(0) and case 1
 * totalYield(20), case 2 cropYield(50) and case 3 totalYield(0), where a loop that stops before maxWater adds
 * nothing. The rest are random. Whether totalYield calls cropYield is a deeper-pass rule (requiresMethod with
 * the player as caller); here both methods only have to return the right numbers.
 */
public final class ComposeHelpersChecks implements ObjectiveChecks {
    private static final String YIELD = "cropYield";
    private static final String TOTAL = "totalYield";
    private static final int MAX_WATER = 50;
    private static final int MAX_LEVEL = 20;
    /** Levels up to this many are listed term by term in a message. */
    private static final int LISTED_LEVELS = 5;
    private static final int YIELD_LEAST_CASE = 0;
    private static final int TOTAL_MOST_CASE = 1;
    private static final int YIELD_MOST_CASE = 2;
    private static final int TOTAL_LEAST_CASE = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        if (index == YIELD_LEAST_CASE) {
            return yieldCase(0);
        }
        if (index == TOTAL_MOST_CASE) {
            return totalCase(MAX_LEVEL);
        }
        if (index == YIELD_MOST_CASE) {
            return yieldCase(MAX_WATER);
        }
        if (index == TOTAL_LEAST_CASE) {
            return totalCase(0);
        }
        return index % 2 == 0 ? yieldCase(rng.nextInt(MAX_WATER + 1)) : totalCase(rng.nextInt(MAX_LEVEL + 1));
    }

    private static Case yieldCase(int water) {
        return new Case(YIELD + "(" + water + ")", Plot.of(1, 1), Call.method(YIELD, Call.of(water)));
    }

    private static Case totalCase(int maxWater) {
        return new Case(TOTAL + "(" + maxWater + ")", Plot.of(1, 1), Call.method(TOTAL, Call.of(maxWater)));
    }

    /** run.call.expected: cropYield(water), or totalYield's sum of cropYield over 0 to maxWater, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int water = kase.call().args().get(0).intValue();
        if (kase.call().name().equals(YIELD)) {
            return cropYield(water);
        }
        if (kase.call().name().equals(TOTAL)) {
            int total = 0;
            for (int level = 0; level <= water; level++) {
                total += cropYield(level);
            }
            return total;
        }
        return null;
    }

    /**
     * The call the board shows: cropYield(3), the hint's example (3 * 2 + 1 = 7), the first method the player writes.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return yieldCase(3);
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("crop-yield-right", "Wrong yield", ComposeHelpersChecks::cropYieldRight),
                new Check("total-yield-right", "Wrong total", ComposeHelpersChecks::totalYieldRight));
    }

    private static int cropYield(int water) {
        return water * 2 + 1;
    }

    /** cropYield returns water * 2 + 1; a totalYield case passes here. */
    private static void cropYieldRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(YIELD)) {
            result.pass();
            return;
        }
        int water = state.call().args().get(0).intValue();
        int expected = cropYield(water);
        int answer = state.returnedInt();
        if (answer != expected) {
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": water " + water + " gives " + water + " * 2 + 1 = "
                    + expected + " crops");
            return;
        }
        result.pass();
    }

    /** totalYield returns cropYield(0) + ... + cropYield(maxWater); a cropYield case passes here. */
    private static void totalYieldRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(TOTAL)) {
            result.pass();
            return;
        }
        int maxWater = state.call().args().get(0).intValue();
        int expected = 0;
        StringBuilder terms = new StringBuilder();
        for (int level = 0; level <= maxWater; level++) {
            expected += cropYield(level);
            terms.append(level == 0 ? "" : " + ").append(cropYield(level));
        }
        int answer = state.returnedInt();
        if (answer != expected) {
            String why;
            if (maxWater == 0) {
                why = "level 0 alone gives cropYield(0) = 1";
            } else if (maxWater <= LISTED_LEVELS) {
                why = "the levels 0 to " + maxWater + " give " + terms + " = " + expected;
            } else {
                why = "the yields of the levels 0 to " + maxWater + " add up to " + expected;
            }
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + why);
            return;
        }
        result.pass();
    }
}
