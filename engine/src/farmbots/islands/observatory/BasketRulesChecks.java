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
 * basket-rules (Observatory, IB A4.3.5 association rules): each row of baskets is one market basket, the item
 * numbers (1 to 6, no repeats inside a basket) it holds. The player writes
 * {@code int together(int[][] baskets, int a, int b)}, how many baskets hold both items, and
 * {@code int confidence(int[][] baskets, int a, int b)}, the percentage of the baskets holding a that also hold
 * b, as a whole number (together * 100 / baskets holding a). The harness calls each method itself (wrapper
 * none): case i calls together when i is even and confidence when it is odd, 12 cases each, and each check
 * judges only its own method's cases. a and b differ, and at least one basket holds a in every confidence case.
 *
 * <p>Rounds (case index / 2), the same shape on every seed, 3 to 8 baskets of 1 to 5 items. together: round 0
 * has no basket holding both (0), round 1 every basket holding both, round 2 has a in most baskets and b in
 * one basket that has no a (0 again). confidence: round 0 has every basket with a also holding b (100), round 1
 * none of them (0), round 2 exactly 1 of 3 baskets with a also holding b (33), round 3 has a in 2 baskets both
 * with b while b is in 5 baskets (100: the rule runs one way). The other rounds are random.
 */
public final class BasketRulesChecks implements ObjectiveChecks {
    private static final String TOGETHER = "together";
    private static final String CONFIDENCE = "confidence";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(TOGETHER, CONFIDENCE);
    private static final int ITEMS = 6;
    private static final int FEWEST_BASKETS = 3;
    private static final int MOST_BASKETS = 8;
    private static final int MOST_IN_BASKET = 5;
    private static final int NONE_ROUND = 0;
    private static final int ALL_ROUND = 1;
    private static final int B_ALONE_ROUND = 2;
    private static final int ALWAYS_ROUND = 0;
    private static final int NEVER_ROUND = 1;
    private static final int ONE_OF_THREE_ROUND = 2;
    private static final int ONE_WAY_ROUND = 3;
    private static final int PERCENT = 100;
    /** In the one-way round, item b is in this many baskets (and a in 2 of them). */
    private static final int B_BASKETS = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int a = rng.nextInt(1, ITEMS + 1);
        int b = rng.nextInt(1, ITEMS);
        if (b >= a) {
            b++;
        }
        int[][] baskets = method.equals(TOGETHER) ? togetherBaskets(rng, round, a, b) : confidenceBaskets(rng, round, a, b);
        return new Case("the baskets " + Values.grid(baskets) + ", item " + a + " and item " + b, Plot.of(1, 1),
                Call.method(method, Call.of(baskets), Call.of(a), Call.of(b)));
    }

    private static int[][] togetherBaskets(CaseRng rng, int round, int a, int b) {
        int n = rng.nextInt(FEWEST_BASKETS, MOST_BASKETS + 1);
        int[][] baskets = new int[n][];
        switch (round) {
            case NONE_ROUND: {
                int skipped = rng.nextBoolean() ? a : b;
                for (int i = 0; i < n; i++) {
                    baskets[i] = basket(rng, new int[0], pool(skipped), 1, MOST_IN_BASKET);
                }
                return baskets;
            }
            case ALL_ROUND:
                for (int i = 0; i < n; i++) {
                    baskets[i] = basket(rng, new int[] {a, b}, pool(a, b), 0, 3);
                }
                return baskets;
            case B_ALONE_ROUND: {
                int alone = rng.nextInt(n);
                for (int i = 0; i < n; i++) {
                    int[] required = i == alone ? new int[] {b} : new int[] {a};
                    baskets[i] = basket(rng, required, pool(a, b), 0, 4);
                }
                return baskets;
            }
            default:
                for (int i = 0; i < n; i++) {
                    baskets[i] = basket(rng, new int[0], pool(), 1, MOST_IN_BASKET);
                }
                return baskets;
        }
    }

    private static int[][] confidenceBaskets(CaseRng rng, int round, int a, int b) {
        int n = round == ONE_WAY_ROUND ? rng.nextInt(B_BASKETS, MOST_BASKETS + 1) : rng.nextInt(FEWEST_BASKETS, MOST_BASKETS + 1);
        int[][] baskets = new int[n][];
        switch (round) {
            case ALWAYS_ROUND:
                for (int i = 0; i < n; i++) {
                    if (i == 0 || rng.nextBoolean()) {
                        baskets[i] = basket(rng, new int[] {a, b}, pool(a, b), 0, 3);
                    } else {
                        baskets[i] = basket(rng, new int[0], pool(a), 1, MOST_IN_BASKET);
                    }
                }
                return baskets;
            case NEVER_ROUND:
                for (int i = 0; i < n; i++) {
                    if (i == 0 || rng.nextBoolean()) {
                        baskets[i] = basket(rng, new int[] {a}, pool(a, b), 0, 4);
                    } else {
                        baskets[i] = basket(rng, new int[0], pool(a), 1, MOST_IN_BASKET);
                    }
                }
                return baskets;
            case ONE_OF_THREE_ROUND: {
                int[] order = rng.shuffle(identity(n));
                for (int r = 0; r < n; r++) {
                    int at = order[r];
                    if (r == 0) {
                        baskets[at] = basket(rng, new int[] {a, b}, pool(a, b), 0, 3);
                    } else if (r < 3) {
                        baskets[at] = basket(rng, new int[] {a}, pool(a, b), 0, 4);
                    } else {
                        baskets[at] = basket(rng, new int[0], pool(a), 1, MOST_IN_BASKET);
                    }
                }
                return baskets;
            }
            case ONE_WAY_ROUND: {
                int[] order = rng.shuffle(identity(n));
                for (int r = 0; r < n; r++) {
                    int at = order[r];
                    if (r < 2) {
                        baskets[at] = basket(rng, new int[] {a, b}, pool(a, b), 0, 3);
                    } else if (r < B_BASKETS) {
                        baskets[at] = basket(rng, new int[] {b}, pool(a, b), 0, 4);
                    } else {
                        baskets[at] = basket(rng, new int[0], pool(a, b), 1, 4);
                    }
                }
                return baskets;
            }
            default:
                for (int i = 0; i < n; i++) {
                    baskets[i] = basket(rng, new int[0], pool(), 1, MOST_IN_BASKET);
                }
                if (holding(baskets, a) == 0) {
                    baskets[0][0] = a;
                }
                return baskets;
        }
    }

    /** 0, 1, ... n - 1. */
    private static int[] identity(int n) {
        int[] out = new int[n];
        for (int i = 0; i < n; i++) {
            out[i] = i;
        }
        return out;
    }

    /** The items 1 to 6 except the skipped ones (the skipped items differ). */
    private static int[] pool(int... skip) {
        int[] out = new int[ITEMS - skip.length];
        int at = 0;
        for (int item = 1; item <= ITEMS; item++) {
            boolean skipped = false;
            for (int s : skip) {
                if (s == item) {
                    skipped = true;
                }
            }
            if (!skipped) {
                out[at] = item;
                at++;
            }
        }
        return out;
    }

    /**
     * A basket of the required items plus minExtra to maxExtra different extra items from the pool (which holds
     * none of the required items), in a random order. maxExtra never exceeds the pool's size, and the basket
     * never holds more than 5 items.
     */
    private static int[] basket(CaseRng rng, int[] required, int[] pool, int minExtra, int maxExtra) {
        int extra = rng.nextInt(minExtra, maxExtra + 1);
        int[] mixed = rng.shuffle(pool);
        int[] out = new int[required.length + extra];
        for (int i = 0; i < required.length; i++) {
            out[i] = required[i];
        }
        for (int j = 0; j < extra; j++) {
            out[required.length + j] = mixed[j];
        }
        return rng.shuffle(out);
    }

    private static boolean holds(int[] basket, int item) {
        for (int value : basket) {
            if (value == item) {
                return true;
            }
        }
        return false;
    }

    /** How many baskets hold the item. */
    private static int holding(int[][] baskets, int item) {
        int count = 0;
        for (int[] basket : baskets) {
            if (holds(basket, item)) {
                count++;
            }
        }
        return count;
    }

    /** How many baskets hold both items. */
    private static int both(int[][] baskets, int a, int b) {
        int count = 0;
        for (int[] basket : baskets) {
            if (holds(basket, a) && holds(basket, b)) {
                count++;
            }
        }
        return count;
    }

    /** run.call.expected: how many baskets hold both items, or that count * 100 / the baskets holding a (0 when none do), as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[][] baskets = kase.call().args().get(0).intGrid();
        int a = kase.call().args().get(1).intValue();
        int b = kase.call().args().get(2).intValue();
        if (kase.call().name().equals(TOGETHER)) {
            return both(baskets, a, b);
        }
        if (kase.call().name().equals(CONFIDENCE)) {
            int withA = holding(baskets, a);
            return withA == 0 ? 0 : both(baskets, a, b) * PERCENT / withA;
        }
        return null;
    }

    /** The briefing's example: 4 baskets, 2 of them hold both item 1 and item 2. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[][] baskets = {{1, 2}, {1, 3}, {1, 2, 3}, {2}};
        return new Case("the baskets " + Values.grid(baskets) + ", item 1 and item 2", Plot.of(1, 1),
                Call.method(TOGETHER, Call.of(baskets), Call.of(1), Call.of(2)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("together-right", "Wrong basket count", BasketRulesChecks::togetherRight),
                new Check("confidence-right", "Wrong confidence", BasketRulesChecks::confidenceRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** together returns how many baskets hold both items. */
    private static void togetherRight(CaseState state, CheckResult result) {
        if (!judges(state, TOGETHER, result)) {
            return;
        }
        int[][] baskets = state.call().args().get(0).intGrid();
        int a = state.call().args().get(1).intValue();
        int b = state.call().args().get(2).intValue();
        int want = both(baskets, a, b);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your together method returned " + got + "; the right answer is " + want + ": " + Values.count(want, "basket holds", "baskets hold")
                + " both item " + a + " and item " + b + " (" + Values.count(holding(baskets, a), "basket holds", "baskets hold") + " item " + a
                + " and " + Values.count(holding(baskets, b), "basket holds", "baskets hold") + " item " + b + ")");
    }

    /** confidence returns together * 100 / (baskets holding a), whole-number division. */
    private static void confidenceRight(CaseState state, CheckResult result) {
        if (!judges(state, CONFIDENCE, result)) {
            return;
        }
        int[][] baskets = state.call().args().get(0).intGrid();
        int a = state.call().args().get(1).intValue();
        int b = state.call().args().get(2).intValue();
        int withA = holding(baskets, a);
        int withBoth = both(baskets, a, b);
        int want = withA == 0 ? 0 : withBoth * PERCENT / withA;
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your confidence method returned " + got + "; the right answer is " + want + ": " + Values.count(withA, "basket holds", "baskets hold")
                + " item " + a + ", " + withBoth + " of them also hold item " + b + ", and " + withBoth + " * 100 / " + withA + " is " + want
                + " with whole-number division");
    }
}
