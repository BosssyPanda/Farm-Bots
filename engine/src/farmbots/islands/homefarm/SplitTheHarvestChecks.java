package farmbots.islands.homefarm;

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
 * split-the-harvest (Home Farm, IB B2.1.1 variables and types): the player fills in two methods with one return
 * expression each: {@code int fullBaskets(int crops, int basketSize)}, the whole baskets the crops fill (int
 * division), and {@code double exactBaskets(int crops, int basketSize)}, the same division with its decimal kept.
 * The harness calls each method itself (two HARNESS requiresMethod rules; wrapper none, user ruling 2026-12-12):
 * even cases call fullBaskets, odd ones exactBaskets, and each check judges only its own method's cases. v1 graded
 * the watched results for 18 crops in baskets of 4.
 *
 * <p>Crops run from 0 to 999 and basket sizes from 1 to 12. On every seed, for each method: no crops (cases 0 and
 * 3), the largest inputs, 999 crops in baskets of 12 (cases 2 and 1), an exact number of baskets (cases 4 and 5),
 * fewer crops than one basket holds (cases 6 and 7), where int division gives 0, and baskets of 1 (cases 8 and 9).
 * Case 10 is one crop short of a whole number of baskets, where rounding up miscounts. The rest are random.
 * exactBaskets is compared with the reference's {@code (double) crops / basketSize} to within 1e-9, so another
 * correct way of keeping the decimal, such as {@code crops * 1.0 / basketSize}, passes too.
 */
public final class SplitTheHarvestChecks implements ObjectiveChecks {
    private static final String FULL = "fullBaskets";
    private static final String EXACT = "exactBaskets";
    private static final int MAX_CROPS = 999;
    private static final int MAX_SIZE = 12;
    private static final double TOLERANCE = 1e-9;
    private static final int FULL_NO_CROPS_CASE = 0;
    private static final int EXACT_LARGEST_CASE = 1;
    private static final int FULL_LARGEST_CASE = 2;
    private static final int EXACT_NO_CROPS_CASE = 3;
    private static final int FULL_EXACT_FIT_CASE = 4;
    private static final int EXACT_EXACT_FIT_CASE = 5;
    private static final int FULL_UNDER_ONE_CASE = 6;
    private static final int EXACT_UNDER_ONE_CASE = 7;
    private static final int FULL_SIZE_ONE_CASE = 8;
    private static final int EXACT_SIZE_ONE_CASE = 9;
    private static final int FULL_ONE_SHORT_CASE = 10;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = index % 2 == 0 ? FULL : EXACT;
        int crops;
        int size;
        if (index == FULL_NO_CROPS_CASE || index == EXACT_NO_CROPS_CASE) {
            crops = 0;
            size = rng.nextInt(1, MAX_SIZE + 1);
        } else if (index == FULL_LARGEST_CASE || index == EXACT_LARGEST_CASE) {
            crops = MAX_CROPS;
            size = MAX_SIZE;
        } else if (index == FULL_EXACT_FIT_CASE || index == EXACT_EXACT_FIT_CASE) {
            size = rng.nextInt(2, MAX_SIZE + 1);
            crops = size * rng.nextInt(1, MAX_CROPS / size + 1);
        } else if (index == FULL_UNDER_ONE_CASE || index == EXACT_UNDER_ONE_CASE) {
            size = rng.nextInt(2, MAX_SIZE + 1);
            crops = rng.nextInt(1, size);
        } else if (index == FULL_SIZE_ONE_CASE || index == EXACT_SIZE_ONE_CASE) {
            size = 1;
            crops = rng.nextInt(1, MAX_CROPS + 1);
        } else if (index == FULL_ONE_SHORT_CASE) {
            size = rng.nextInt(2, MAX_SIZE + 1);
            crops = size * rng.nextInt(1, MAX_CROPS / size + 1) - 1;
        } else {
            size = rng.nextInt(1, MAX_SIZE + 1);
            crops = rng.nextInt(MAX_CROPS + 1);
        }
        return new Case(method + "(" + crops + ", " + size + ")", Plot.of(1, 1), Call.method(method, Call.of(crops), Call.of(size)));
    }

    /** run.call.expected: fullBaskets is crops / size, exactBaskets (double) crops / size, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int crops = kase.call().args().get(0).intValue();
        int size = kase.call().args().get(1).intValue();
        if (kase.call().name().equals(FULL)) {
            return crops / size;
        }
        if (kase.call().name().equals(EXACT)) {
            return (double) crops / size;
        }
        return null;
    }

    /**
     * The case the board shows: the task's own example, fullBaskets(18, 4), 4 full baskets with 2 crops left over.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case(FULL + "(18, 4)", Plot.of(1, 1), Call.method(FULL, Call.of(18), Call.of(4)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("full-baskets-right", "Wrong full baskets", SplitTheHarvestChecks::fullBasketsRight),
                new Check("exact-baskets-right", "Wrong exact baskets", SplitTheHarvestChecks::exactBasketsRight));
    }

    /** "18 crops fill 4 full baskets of 4, with 2 left over", and the like for no basket and exact baskets. */
    private static String explain(int crops, int size) {
        int baskets = crops / size;
        int left = crops % size;
        if (crops == 0) {
            return "0 crops fill no basket";
        }
        if (baskets == 0) {
            return Values.count(crops, "crop", "crops") + " can't fill a basket of " + size;
        }
        if (left == 0) {
            return Values.count(crops, "crop", "crops") + (crops == 1 ? " fills" : " fill") + " exactly " + Values.count(baskets, "basket", "baskets")
                    + " of " + size;
        }
        return crops + " crops fill " + Values.count(baskets, "full basket", "full baskets") + " of " + size + ", with " + left + " left over";
    }

    /** fullBaskets returns crops / basketSize; an exactBaskets case passes here. */
    private static void fullBasketsRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(FULL)) {
            result.pass();
            return;
        }
        int crops = state.call().args().get(0).intValue();
        int size = state.call().args().get(1).intValue();
        int expected = crops / size;
        int answer = state.returnedInt();
        if (answer != expected) {
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + explain(crops, size));
            return;
        }
        result.pass();
    }

    /** exactBaskets returns (double) crops / basketSize, to within 1e-9; a fullBaskets case passes here. */
    private static void exactBasketsRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(EXACT)) {
            result.pass();
            return;
        }
        int crops = state.call().args().get(0).intValue();
        int size = state.call().args().get(1).intValue();
        double expected = (double) crops / size;
        double answer = state.returnedDouble();
        if (!(Math.abs(answer - expected) <= TOLERANCE)) {
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + crops + " / " + size + " is " + expected
                    + " when the division keeps its decimal");
            return;
        }
        result.pass();
    }
}
