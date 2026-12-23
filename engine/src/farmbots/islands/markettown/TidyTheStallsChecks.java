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
import java.util.Arrays;
import java.util.List;

/**
 * tidy-the-stalls (Market Town, IB B2.4.3 bubble sort): the harness calls void tidy(Shelf prices) on a row of 1 to 12
 * stall prices from 1 to 30 (equal prices allowed) and grades the shelf the method leaves, which must run from lowest
 * to highest, and its swap count, read from the engine's operation counter.
 *
 * <p>Bubble sort swaps two neighbours only when they are out of order, and each such swap fixes exactly one pair that
 * is out of order (a higher price left of a lower one). So a row sorted that way took exactly as many swaps as it
 * started with pairs out of order: a sort that swaps stalls further apart (selection sort) makes fewer, and one that
 * also swaps neighbours that are in order or equal makes more. The swap check judges only rows the method sorted; the
 * sorted check reports the rest.
 *
 * <p>Case 0 is a single stall and case 1 is 12 different prices, never already in order; case 2 is already in order
 * with two equal neighbours, so it needs no swap; case 3 runs from highest to lowest (4 to 12 different prices), so
 * every pair is out of order. The rest are random rows of 2 to 12 prices.
 */
public final class TidyTheStallsChecks implements ObjectiveChecks {
    private static final String METHOD = "tidy";
    private static final int MIN_STALLS = 2;
    private static final int MAX_STALLS = 12;
    private static final int MIN_PRICE = 1;
    private static final int MAX_PRICE = 30;
    private static final int MIN_TIED = 3;
    private static final int MAX_TIED = 8;
    private static final int MIN_REVERSED = 4;
    private static final int ONE_STALL_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final int IN_ORDER_CASE = 2;
    private static final int REVERSED_CASE = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int[] prices;
        switch (index) {
            case ONE_STALL_CASE:
                prices = random(1, rng);
                break;
            case LARGEST_CASE:
                prices = notInOrder(different(MAX_STALLS, rng));
                break;
            case IN_ORDER_CASE:
                prices = inOrderWithTie(rng.nextInt(MIN_TIED, MAX_TIED + 1), rng);
                break;
            case REVERSED_CASE:
                prices = highestFirst(different(rng.nextInt(MIN_REVERSED, MAX_STALLS + 1), rng));
                break;
            default:
                prices = random(rng.nextInt(MIN_STALLS, MAX_STALLS + 1), rng);
                break;
        }
        return new Case("the prices " + Values.list(prices), field().withShelf(prices), Call.method(METHOD, Call.shelf()));
    }

    /** size prices from MIN_PRICE to MAX_PRICE; equal prices may repeat. */
    private static int[] random(int size, CaseRng rng) {
        int[] prices = new int[size];
        for (int i = 0; i < size; i++) {
            prices[i] = rng.nextInt(MIN_PRICE, MAX_PRICE + 1);
        }
        return prices;
    }

    /** size different prices from MIN_PRICE to MAX_PRICE, in random order. */
    private static int[] different(int size, CaseRng rng) {
        int[] all = new int[MAX_PRICE - MIN_PRICE + 1];
        for (int i = 0; i < all.length; i++) {
            all[i] = MIN_PRICE + i;
        }
        return Arrays.copyOf(rng.shuffle(all), size);
    }

    /** Different prices, with the first two swapped when the row happens to be in order already. */
    private static int[] notInOrder(int[] prices) {
        int[] row = prices.clone();
        if (pairsOutOfOrder(row) == 0) {
            row[0] = prices[1];
            row[1] = prices[0];
        }
        return row;
    }

    /** size prices in order from lowest to highest, with at least one pair of equal neighbours. */
    private static int[] inOrderWithTie(int size, CaseRng rng) {
        int[] prices = random(size, rng);
        Arrays.sort(prices);
        int left = rng.nextInt(size - 1);
        prices[left + 1] = prices[left];
        return prices;
    }

    /** The prices from highest to lowest. */
    private static int[] highestFirst(int[] prices) {
        int[] sorted = prices.clone();
        Arrays.sort(sorted);
        int[] reversed = new int[sorted.length];
        for (int i = 0; i < sorted.length; i++) {
            reversed[i] = sorted[sorted.length - 1 - i];
        }
        return reversed;
    }

    /** Pairs i &lt; j with prices[i] &gt; prices[j]: a swap of two out-of-order neighbours fixes exactly one of them. */
    private static int pairsOutOfOrder(int[] prices) {
        int pairs = 0;
        for (int i = 0; i < prices.length; i++) {
            for (int j = i + 1; j < prices.length; j++) {
                if (prices[i] > prices[j]) {
                    pairs++;
                }
            }
        }
        return pairs;
    }

    /** The sort reads only the shelf; the harness still runs it on a field, the smallest one, built per case. */
    private static Plot field() {
        return Plot.of(1, 1);
    }

    /** The shown shelf: four different prices out of order, which need 4 neighbour swaps to reach 5, 10, 15, 20. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] prices = {20, 5, 15, 10};
        return new Case("the prices " + Values.list(prices), field().withShelf(prices), Call.method(METHOD, Call.shelf()));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("sorted", "Not sorted", TidyTheStallsChecks::sorted),
                new Check("neighbour-swaps", "Wrong swaps", TidyTheStallsChecks::neighbourSwaps));
    }

    /** The shelf ends in order from lowest to highest. */
    private static void sorted(CaseState state, CheckResult result) {
        int[] prices = state.shelf();
        if (pairsOutOfOrder(prices) == 0) {
            result.pass();
            return;
        }
        result.fail("your method left them as " + Values.list(prices) + "; put them in order from lowest to highest");
    }

    /**
     * On a shelf the method sorted, the swaps equal the pairs that started out of order, since each swap of two
     * out-of-order neighbours fixes exactly one. A shelf left unsorted passes here: the sorted check reports it.
     */
    private static void neighbourSwaps(CaseState state, CheckResult result) {
        int needed = pairsOutOfOrder(state.plot().shelf());
        int swaps = state.swaps();
        if (pairsOutOfOrder(state.shelf()) > 0 || swaps == needed) {
            result.pass();
            return;
        }
        String advice = swaps > needed ? "; swap two neighbours only when the left price is higher than the right one"
                : ", so some swaps moved stalls that are not neighbours; swap only stall i with stall i + 1";
        result.fail("your method made " + Values.count(swaps, "swap", "swaps") + ", but sorting these prices by swapping neighbours takes exactly "
                + Values.count(needed, "swap", "swaps") + ", one for each pair that starts out of order" + advice);
    }
}
