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
 * growing-list (Market Town, IB B2.2.1 static and dynamic data structures): the player's Strategy declares
 * {@code int[] keepers(int[] weights, int min)}, which returns the weights that are min or more, in the same
 * order. The number that pass is not known in advance, so a fixed-size array cannot be made first: the point is
 * to grow an ArrayList and copy it into an int[] of the right size. The harness calls the method itself (one
 * HARNESS requiresMethod rule; wrapper none); case i is round i, and one check grades the returned array.
 *
 * <p>Weights are 1 to 99 and there are 0 to 12 of them; min is 1 to 100. Pinned rounds, the same on every seed:
 * round 0 has no weights (the answer is an empty array); round 1 has min 100, so nothing passes; round 2 has
 * min 1, so everything passes (the starter's empty array fails here); round 3 passes only the last weight;
 * round 4 passes only the first weight; round 5 has twelve weights with a random min of 20 to 80. The other
 * rounds are random: 0 to 12 weights and a min of 1 to 100.
 */
public final class GrowingListChecks implements ObjectiveChecks {
    private static final String KEEPERS = "keepers";
    private static final int MOST_WEIGHTS = 12;
    private static final int LIGHTEST = 1;
    private static final int HEAVIEST = 99;
    private static final int HIGHEST_MIN = 100;
    private static final int EMPTY_ROUND = 0;
    private static final int NONE_PASS_ROUND = 1;
    private static final int ALL_PASS_ROUND = 2;
    private static final int LAST_ONLY_ROUND = 3;
    private static final int FIRST_ONLY_ROUND = 4;
    private static final int TWELVE_ROUND = 5;
    private static final int FEW_LOW = 3;
    private static final int FEW_HIGH = 8;
    private static final int SPLIT_LOW = 30;
    private static final int SPLIT_HIGH = 80;
    private static final int TWELVE_MIN_LOW = 20;
    private static final int TWELVE_MIN_HIGH = 80;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int[] weights;
        int min;
        switch (index) {
            case EMPTY_ROUND:
                weights = new int[0];
                min = rng.nextInt(1, HIGHEST_MIN + 1);
                break;
            case NONE_PASS_ROUND:
                weights = anyWeights(rng, rng.nextInt(FEW_LOW, FEW_HIGH + 1));
                min = HIGHEST_MIN;
                break;
            case ALL_PASS_ROUND:
                weights = anyWeights(rng, rng.nextInt(FEW_LOW, FEW_HIGH + 1));
                min = 1;
                break;
            case LAST_ONLY_ROUND: {
                min = rng.nextInt(SPLIT_LOW, SPLIT_HIGH + 1);
                int length = rng.nextInt(2, FEW_HIGH + 1);
                weights = new int[length];
                for (int i = 0; i < length - 1; i++) {
                    weights[i] = rng.nextInt(LIGHTEST, min);
                }
                weights[length - 1] = rng.nextInt(min, HEAVIEST + 1);
                break;
            }
            case FIRST_ONLY_ROUND: {
                min = rng.nextInt(SPLIT_LOW, SPLIT_HIGH + 1);
                int length = rng.nextInt(2, FEW_HIGH + 1);
                weights = new int[length];
                weights[0] = rng.nextInt(min, HEAVIEST + 1);
                for (int i = 1; i < length; i++) {
                    weights[i] = rng.nextInt(LIGHTEST, min);
                }
                break;
            }
            case TWELVE_ROUND:
                weights = anyWeights(rng, MOST_WEIGHTS);
                min = rng.nextInt(TWELVE_MIN_LOW, TWELVE_MIN_HIGH + 1);
                break;
            default:
                weights = anyWeights(rng, rng.nextInt(MOST_WEIGHTS + 1));
                min = rng.nextInt(1, HIGHEST_MIN + 1);
                break;
        }
        return new Case("the weights " + Values.list(weights) + " and min " + min, Plot.of(1, 1),
                Call.method(KEEPERS, Call.of(weights), Call.of(min)));
    }

    /** length weights, each from 1 to 99. */
    private static int[] anyWeights(CaseRng rng, int length) {
        int[] weights = new int[length];
        for (int i = 0; i < length; i++) {
            weights[i] = rng.nextInt(LIGHTEST, HEAVIEST + 1);
        }
        return weights;
    }

    /** The reference: every weight that is min or more, in the same order. */
    private static int[] reference(int[] weights, int min) {
        int count = 0;
        for (int weight : weights) {
            if (weight >= min) {
                count++;
            }
        }
        int[] kept = new int[count];
        int next = 0;
        for (int weight : weights) {
            if (weight >= min) {
                kept[next] = weight;
                next++;
            }
        }
        return kept;
    }

    /** The shown weights: the starter's own example, 40 and 55 reach the minimum 30 and 12 does not. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] weights = {40, 12, 55};
        int min = 30;
        return new Case("the weights " + Values.list(weights) + " and min " + min, Plot.of(1, 1),
                Call.method(KEEPERS, Call.of(weights), Call.of(min)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("keepers-right", "Wrong list", GrowingListChecks::keepersRight));
    }

    /** keepers returns exactly the weights that are min or more, in order, in an array of the right size. */
    private static void keepersRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(KEEPERS)) {
            result.pass();
            return;
        }
        int[] weights = state.call().args().get(0).intArray();
        int min = state.call().args().get(1).intValue();
        int[] want = reference(weights, min);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your keepers method returned null; return an array, an empty one when nothing passes");
            return;
        }
        boolean same = got.length == want.length;
        for (int i = 0; same && i < got.length; i++) {
            if (got[i] != want[i]) {
                same = false;
            }
        }
        if (same) {
            result.pass();
            return;
        }
        result.fail("your keepers method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": keep every weight that is " + min + " or more, in the same order, in an array of exactly "
                + Values.count(want.length, "place", "places"));
    }
}
