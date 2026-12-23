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
 * stock-the-stall (Market Town, IB B2.2.2 arrays): the player's Strategy declares total, lowest and highest,
 * each taking one stall's prices as an int[], and the harness calls them itself (wrapper none). Case i calls
 * the methods in turn (total, lowest, highest), so each method gets 8 of the 24 cases, and every check judges
 * only the cases that call its method. The checks grade the returned value against the prices the harness
 * passed in.
 *
 * <p>Rounds (case index / 3), the same on every seed: round 0 is a one-price stall and round 1 a 12-price
 * stall (the extremes); round 2 puts the lowest or highest price first and round 3 puts it last, each strictly
 * below or above every other price, so a loop that skips index 0 or the last index fails; the other rounds
 * are random stalls of 2 to 12 prices. Every price is at least 1, so a total or a lowest price that starts
 * at 0 and is never changed is always wrong.
 */
public final class StockTheStallChecks implements ObjectiveChecks {
    private static final String TOTAL = "total";
    private static final String LOWEST = "lowest";
    private static final String HIGHEST = "highest";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(TOTAL, LOWEST, HIGHEST);
    private static final int MOST_PRICES = 12;
    private static final int ONE_PRICE_ROUND = 0;
    private static final int MOST_PRICES_ROUND = 1;
    private static final int FIRST_EXTREME_ROUND = 2;
    private static final int LAST_EXTREME_ROUND = 3;
    /** Ordinary prices lie from LOW_PRICE to HIGH_PRICE; a pinned lowest lies below them, a pinned highest above. */
    private static final int CHEAPEST_PRICE = 1;
    private static final int LOW_PRICE = 10;
    private static final int HIGH_PRICE = 50;
    private static final int DEAREST_PRICE = 60;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int length = round == ONE_PRICE_ROUND ? 1 : round == MOST_PRICES_ROUND ? MOST_PRICES : rng.nextInt(2, MOST_PRICES + 1);
        int[] prices = new int[length];
        for (int i = 0; i < length; i++) {
            prices[i] = rng.nextInt(LOW_PRICE, HIGH_PRICE + 1);
        }
        if (round == FIRST_EXTREME_ROUND || round == LAST_EXTREME_ROUND) {
            int at = round == FIRST_EXTREME_ROUND ? 0 : length - 1;
            if (method.equals(LOWEST)) {
                prices[at] = rng.nextInt(CHEAPEST_PRICE, LOW_PRICE);
            } else if (method.equals(HIGHEST)) {
                prices[at] = rng.nextInt(HIGH_PRICE + 1, DEAREST_PRICE + 1);
            }
        }
        return new Case("the prices " + Values.list(prices), Plot.of(length, 1), Call.method(method, Call.of(prices)));
    }

    /** run.call.expected: the prices' sum, lowest or highest, by method, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[] prices = kase.call().args().get(0).intArray();
        String method = kase.call().name();
        if (method.equals(TOTAL)) {
            int sum = 0;
            for (int price : prices) {
                sum += price;
            }
            return sum;
        }
        if (method.equals(LOWEST)) {
            int lowest = prices[0];
            for (int price : prices) {
                lowest = Math.min(lowest, price);
            }
            return lowest;
        }
        if (method.equals(HIGHEST)) {
            int highest = prices[0];
            for (int price : prices) {
                highest = Math.max(highest, price);
            }
            return highest;
        }
        return null;
    }

    /** The shown stall: four ordinary prices, so total is 70 and the start code's 0 is plainly wrong. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] prices = {10, 20, 15, 25};
        return new Case("the prices " + Values.list(prices), Plot.of(prices.length, 1), Call.method(TOTAL, Call.of(prices)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("total-adds-up", "Wrong total", StockTheStallChecks::totalAddsUp),
                new Check("lowest-found", "Wrong lowest price", StockTheStallChecks::lowestFound),
                new Check("highest-found", "Wrong highest price", StockTheStallChecks::highestFound));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** The prices as the harness passed them (the method may have changed its own copy). */
    private static int[] prices(CaseState state) {
        return state.call().args().get(0).intArray();
    }

    /** total returns every price added together. */
    private static void totalAddsUp(CaseState state, CheckResult result) {
        if (!judges(state, TOTAL, result)) {
            return;
        }
        int sum = 0;
        for (int price : prices(state)) {
            sum += price;
        }
        int got = state.returnedInt();
        if (got == sum) {
            result.pass();
            return;
        }
        result.fail("your total method returned " + got + ", but the prices add up to " + sum + "; add every price, from prices[0] to the last one");
    }

    /** lowest returns the smallest price. */
    private static void lowestFound(CaseState state, CheckResult result) {
        if (!judges(state, LOWEST, result)) {
            return;
        }
        int[] prices = prices(state);
        int lowest = prices[0];
        for (int price : prices) {
            lowest = Math.min(lowest, price);
        }
        int got = state.returnedInt();
        if (got == lowest) {
            result.pass();
            return;
        }
        result.fail("your lowest method returned " + got + ", but the lowest price is " + lowest
                + "; start from prices[0], then keep any price that is smaller, up to the last one");
    }

    /** highest returns the largest price. */
    private static void highestFound(CaseState state, CheckResult result) {
        if (!judges(state, HIGHEST, result)) {
            return;
        }
        int[] prices = prices(state);
        int highest = prices[0];
        for (int price : prices) {
            highest = Math.max(highest, price);
        }
        int got = state.returnedInt();
        if (got == highest) {
            result.pass();
            return;
        }
        result.fail("your highest method returned " + got + ", but the highest price is " + highest
                + "; start from prices[0], then keep any price that is larger, up to the last one");
    }
}
