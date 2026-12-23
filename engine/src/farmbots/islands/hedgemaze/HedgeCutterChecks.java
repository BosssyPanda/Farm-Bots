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
 * hedge-cutter (Hedge Maze, IB B2.4.4 recursion): the player's Strategy declares
 * {@code long cutCost(int length)} (a hedge of 2 or less costs 0; a longer one costs length coins for the
 * cut through the middle, plus the cost of its pieces length / 2 and length - length / 2) and
 * {@code int layers(int length)} (0 for 2 or less, else 1 more than the larger of the two pieces' layers).
 * The harness calls each method itself (wrapper none): case i calls cutCost when i is even and layers when it
 * is odd, 12 cases each, and each check judges only its own method's cases. Lengths run from 1 to 100,000.
 *
 * <p>Rounds (case index / 2), the same on every seed, for both methods: round 0 length 1, round 1 length 2,
 * round 2 length 3, round 3 length 5, round 4 length 100,000, round 5 a power of two 2^k with k from 2 to 16,
 * round 6 length 4; the other rounds are random from 1 to 100,000. The reference recurses the same way (about
 * 17 levels deep).
 */
public final class HedgeCutterChecks implements ObjectiveChecks {
    private static final String CUT_COST = "cutCost";
    private static final String LAYERS = "layers";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(CUT_COST, LAYERS);
    private static final int NO_CUT = 2;
    private static final int LARGEST = 100_000;
    private static final List<Integer> PINNED = List.of(1, 2, 3, 5, LARGEST);
    private static final int POWER_ROUND = 5;
    private static final int FOUR_ROUND = 6;
    private static final int SMALLEST_POWER = 2;
    private static final int LARGEST_POWER = 16;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int length;
        if (round < PINNED.size()) {
            length = PINNED.get(round);
        } else if (round == POWER_ROUND) {
            length = 1 << rng.nextInt(SMALLEST_POWER, LARGEST_POWER + 1);
        } else if (round == FOUR_ROUND) {
            length = 4;
        } else {
            length = rng.nextInt(1, LARGEST + 1);
        }
        return new Case("a hedge of length " + length, Plot.of(1, 1), Call.method(method, Call.of(length)));
    }

    /** The reference cost: the cut through the middle plus the cost of both pieces. */
    private static long cost(int length) {
        if (length <= NO_CUT) {
            return 0;
        }
        return length + cost(length / 2) + cost(length - length / 2);
    }

    /** The reference layers: one round more than the larger of the two pieces. */
    private static int layersOf(int length) {
        if (length <= NO_CUT) {
            return 0;
        }
        return 1 + Math.max(layersOf(length / 2), layersOf(length - length / 2));
    }

    /** run.call.expected: cutCost is cost(length), a long; layers is layersOf(length), as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int length = kase.call().args().get(0).intValue();
        if (kase.call().name().equals(CUT_COST)) {
            return cost(length);
        }
        if (kase.call().name().equals(LAYERS)) {
            return layersOf(length);
        }
        return null;
    }

    /** Shows a hedge of length 5, the example in the starter comment: cutCost(5) is 8. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int length = 5;
        return new Case("a hedge of length " + length, Plot.of(1, 1), Call.method("cutCost", Call.of(length)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("cost-right", "Wrong cutting cost", HedgeCutterChecks::costRight),
                new Check("layers-right", "Wrong layer count", HedgeCutterChecks::layersRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    private static void costRight(CaseState state, CheckResult result) {
        if (!judges(state, CUT_COST, result)) {
            return;
        }
        int length = state.call().args().get(0).intValue();
        long want = cost(length);
        long got = state.returnedLong();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (length <= NO_CUT) {
            why = "a hedge of " + length + " is " + NO_CUT + " or less, so it needs no cut and costs 0";
        } else {
            int left = length / 2;
            int right = length - left;
            why = "a hedge of " + length + " costs " + length + " to cut, then its pieces of " + left + " and " + right
                    + " cost " + cost(left) + " and " + cost(right);
        }
        result.fail("your cutCost method returned " + got + "; the right answer is " + want + ": " + why);
    }

    private static void layersRight(CaseState state, CheckResult result) {
        if (!judges(state, LAYERS, result)) {
            return;
        }
        int length = state.call().args().get(0).intValue();
        int want = layersOf(length);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (length <= NO_CUT) {
            why = "a hedge of " + length + " is " + NO_CUT + " or less, so it needs no cut and has 0 layers";
        } else {
            int left = length / 2;
            int right = length - left;
            why = "a hedge of " + length + " is cut once, then its pieces of " + left + " and " + right + " have "
                    + layersOf(left) + " and " + layersOf(right) + " layers, so the longest chain has 1 + "
                    + Math.max(layersOf(left), layersOf(right)) + " layers";
        }
        result.fail("your layers method returned " + got + "; the right answer is " + want + ": " + why);
    }
}
