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
 * fast-market (Market Town, IB B2.4.2 binary search): the harness calls int foundIndex(Ledger prices, int target) on a
 * price board of 1 to 31 prices, strictly increasing in steps of 2 to 9 (so every gap holds a missing price), and
 * grades the index it returns (-1 when the board lacks the target) and its probes, read from the engine's operation
 * counter: at most ceil(log2(n + 1)) for n prices, the most a binary search needs (AGENTS.md §5.3).
 *
 * <p>Case 0 is the 1-price board holding the target and case 1 the 31-price board with the target last, where reading
 * every price takes 31 probes against 5; cases 2 to 4 lack the target (below the lowest price, above the highest,
 * between two), and case 5 holds it first. The rest are random: 1 to 31 prices, a third of them without the target.
 */
public final class FastMarketChecks implements ObjectiveChecks {
    private static final String METHOD = "foundIndex";
    private static final int MIN_PRICES = 1;
    private static final int MAX_PRICES = 31;
    /** The fewest prices a gap between two of them needs. */
    private static final int PAIR = 2;
    private static final int LOWEST_FIRST = 3;
    private static final int HIGHEST_FIRST = 12;
    private static final int MIN_STEP = 2;
    private static final int MAX_STEP = 9;
    private static final int MAX_ABOVE = 9;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final int BELOW_CASE = 2;
    private static final int ABOVE_CASE = 3;
    private static final int BETWEEN_CASE = 4;
    private static final int FIRST_PRICE_CASE = 5;
    private static final int BELOW = 0;
    private static final int ABOVE = 1;
    private static final int BETWEEN = 2;
    private static final int PLACES_TO_MISS = 3;
    /** In the random cases, 1 in MISS_ODDS lacks the target. */
    private static final int MISS_ODDS = 3;
    private static final int TARGET_ARG = 1;
    private static final int NOT_FOUND = -1;
    private static final int INT_BITS = 32;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int size = size(index, rng);
        int[] prices = new int[size];
        int price = rng.nextInt(LOWEST_FIRST, HIGHEST_FIRST + 1);
        for (int i = 0; i < size; i++) {
            prices[i] = price;
            price += rng.nextInt(MIN_STEP, MAX_STEP + 1);
        }
        int target = target(index, prices, rng);
        String label = "the prices " + Values.list(prices) + " and target " + target;
        return new Case(label, field().withLedger(prices), Call.method(METHOD, Call.ledger(), Call.of(target)));
    }

    /** Case 0 has 1 price and case 1 has 31; the cases that look between two prices, or at the first, have at least 2. */
    private static int size(int index, CaseRng rng) {
        if (index == SMALLEST_CASE) {
            return MIN_PRICES;
        }
        if (index == LARGEST_CASE) {
            return MAX_PRICES;
        }
        int least = index == BETWEEN_CASE || index == FIRST_PRICE_CASE ? PAIR : MIN_PRICES;
        return rng.nextInt(least, MAX_PRICES + 1);
    }

    private static int target(int index, int[] prices, CaseRng rng) {
        switch (index) {
            case SMALLEST_CASE:
            case FIRST_PRICE_CASE:
                return prices[0];
            case LARGEST_CASE:
                return prices[prices.length - 1];
            case BELOW_CASE:
                return missing(BELOW, prices, rng);
            case ABOVE_CASE:
                return missing(ABOVE, prices, rng);
            case BETWEEN_CASE:
                return missing(BETWEEN, prices, rng);
            default:
                if (rng.nextInt(MISS_ODDS) == 0) {
                    int where = rng.nextInt(PLACES_TO_MISS);
                    return missing(where == BETWEEN && prices.length < PAIR ? ABOVE : where, prices, rng);
                }
                return prices[rng.nextInt(prices.length)];
        }
    }

    /** A price the board lacks: below its lowest price, above its highest, or between two neighbours (steps are at least 2). */
    private static int missing(int where, int[] prices, CaseRng rng) {
        int last = prices.length - 1;
        if (where == BELOW) {
            return rng.nextInt(1, prices[0]);
        }
        if (where == ABOVE) {
            return prices[last] + rng.nextInt(1, MAX_ABOVE + 1);
        }
        int left = rng.nextInt(last);
        return rng.nextInt(prices[left] + 1, prices[left + 1]);
    }

    /** The search reads only the ledger and its target; the harness still runs it on a field, the smallest one, built per case. */
    private static Plot field() {
        return Plot.of(1, 1);
    }

    /** The target's index on the board, or NOT_FOUND when the board lacks it. */
    private static int indexOn(int[] prices, int target) {
        int index = NOT_FOUND;
        for (int i = 0; i < prices.length; i++) {
            if (prices[i] == target) {
                index = i;
            }
        }
        return index;
    }

    /** run.call.expected: the target's index on the board, or -1, as foundThePrice judges. */
    @Override
    public Object expected(Case kase) {
        return indexOn(kase.plot().ledger(), kase.call().args().get(TARGET_ARG).intValue());
    }

    /** The shown board: seven prices in steps of 5 and the target 30 near the end, which reading every price takes 6 probes to find and a halving search 2. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] prices = {5, 10, 15, 20, 25, 30, 35};
        int target = 30;
        String label = "the prices " + Values.list(prices) + " and target " + target;
        return new Case(label, field().withLedger(prices), Call.method(METHOD, Call.ledger(), Call.of(target)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("found-the-price", "Wrong result", FastMarketChecks::foundThePrice),
                new Check("probe-budget", "Too many probes", FastMarketChecks::probeBudget));
    }

    /** The method returned the target's index on the board, or -1 when the board lacks it. */
    private static void foundThePrice(CaseState state, CheckResult result) {
        int target = state.call().args().get(TARGET_ARG).intValue();
        int expected = indexOn(state.plot().ledger(), target);
        int answer = state.returnedInt();
        if (answer == expected) {
            result.pass();
            return;
        }
        result.fail("your method returned " + answer + "; the right answer is " + expected
                + (expected == NOT_FOUND ? ", because the board does not list " + target : ""));
    }

    /** At most ceil(log2(n + 1)) probes for n prices: the bit length of n, the most a binary search makes. */
    private static void probeBudget(CaseState state, CheckResult result) {
        int size = state.plot().ledger().length;
        int allowed = INT_BITS - Integer.numberOfLeadingZeros(size);
        int probes = state.probes();
        if (probes <= allowed) {
            result.pass();
            return;
        }
        result.fail("your method made " + Values.count(probes, "probe", "probes") + "; " + Values.count(allowed, "probe is", "probes are")
                + " enough for " + Values.count(size, "price", "prices")
                + ": probe the middle of the range that can still hold the target, then keep only the half on the target's side");
    }
}
