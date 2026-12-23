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
 * pick-the-best (Market Town, IB B2.4.3 selection sort): the harness calls void rank(Shelf prices, String[] crops) on
 * a row of 1 to 12 stalls, each with its own price (1 to 40, all different) and its own crop (all different), and
 * grades what the method leaves: the shelf from highest to lowest price; each crop beside its own price again (the
 * crops array as the method left it: v1's parallel arrays); and the swap count, read from the engine's operation
 * counter. Selection sort makes at most one swap per place, so at most n for n stalls; a sort that swaps neighbours
 * (bubble sort) makes one per pair out of order, n(n - 1)/2 on a row in the opposite order.
 *
 * <p>Case 0 is a single stall and case 1 is 12 stalls, never already ranked; case 2 is already ranked; case 3 runs
 * from lowest to highest price (4 to 12 stalls). The rest are random rows of 2 to 12 stalls.
 */
public final class PickTheBestChecks implements ObjectiveChecks {
    private static final String METHOD = "rank";
    private static final List<String> NAMES = List.of("wheat", "corn", "pumpkin", "carrot", "beet", "melon", "onion", "kale", "leek", "pea", "bean",
            "radish");
    private static final int MIN_STALLS = 2;
    /** One stall per crop name, so every crop in a row differs. */
    private static final int MAX_STALLS = NAMES.size();
    private static final int MIN_PRICE = 1;
    private static final int MAX_PRICE = 40;
    private static final int MIN_ASCENDING = 4;
    private static final int ONE_STALL_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final int RANKED_CASE = 2;
    private static final int ASCENDING_CASE = 3;
    private static final int CROPS_ARG = 1;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int size = size(index, rng);
        int[] prices = different(MIN_PRICE, MAX_PRICE, size, rng);
        if (index == RANKED_CASE) {
            prices = highestFirst(prices);
        } else if (index == ASCENDING_CASE) {
            prices = lowestFirst(prices);
        } else if (index == LARGEST_CASE) {
            prices = notRanked(prices);
        }
        int[] picks = different(0, NAMES.size() - 1, size, rng);
        String[] crops = new String[size];
        for (int i = 0; i < size; i++) {
            crops[i] = NAMES.get(picks[i]);
        }
        String label = "the prices " + Values.list(prices) + " and crops " + Values.strings(crops);
        return new Case(label, field().withShelf(prices), Call.method(METHOD, Call.shelf(), Call.of(crops)));
    }

    private static int size(int index, CaseRng rng) {
        if (index == ONE_STALL_CASE) {
            return 1;
        }
        if (index == LARGEST_CASE) {
            return MAX_STALLS;
        }
        return rng.nextInt(index == ASCENDING_CASE ? MIN_ASCENDING : MIN_STALLS, MAX_STALLS + 1);
    }

    /** size different whole numbers from low to high, in random order. */
    private static int[] different(int low, int high, int size, CaseRng rng) {
        int[] all = new int[high - low + 1];
        for (int i = 0; i < all.length; i++) {
            all[i] = low + i;
        }
        return Arrays.copyOf(rng.shuffle(all), size);
    }

    private static int[] lowestFirst(int[] prices) {
        int[] sorted = prices.clone();
        Arrays.sort(sorted);
        return sorted;
    }

    private static int[] highestFirst(int[] prices) {
        int[] sorted = lowestFirst(prices);
        int[] reversed = new int[sorted.length];
        for (int i = 0; i < sorted.length; i++) {
            reversed[i] = sorted[sorted.length - 1 - i];
        }
        return reversed;
    }

    /** Different prices, with the first two swapped when the row happens to be ranked already. */
    private static int[] notRanked(int[] prices) {
        int[] row = prices.clone();
        if (Arrays.equals(row, highestFirst(row))) {
            row[0] = prices[1];
            row[1] = prices[0];
        }
        return row;
    }

    /** The sort reads only its arguments; the harness still runs it on a field, the smallest one, built per case. */
    private static Plot field() {
        return Plot.of(1, 1);
    }

    /** The shown stalls: prices 12, 30, 20 with wheat, corn, melon, which rank to 30, 20, 12 with corn, melon, wheat. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] prices = {12, 30, 20};
        String[] crops = {"wheat", "corn", "melon"};
        String label = "the prices " + Values.list(prices) + " and crops " + Values.strings(crops);
        return new Case(label, field().withShelf(prices), Call.method(METHOD, Call.shelf(), Call.of(crops)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("ranked", "Not ranked", PickTheBestChecks::ranked),
                new Check("crops-follow-prices", "Crops mixed up", PickTheBestChecks::cropsFollowPrices),
                new Check("one-swap-per-place", "Too many swaps", PickTheBestChecks::oneSwapPerPlace));
    }

    /** The shelf ends in order from highest to lowest. */
    private static void ranked(CaseState state, CheckResult result) {
        int[] prices = state.shelf();
        for (int i = 1; i < prices.length; i++) {
            if (prices[i - 1] < prices[i]) {
                result.fail("your method left the prices as " + Values.list(prices) + "; put them in order from highest to lowest");
                return;
            }
        }
        result.pass();
    }

    /** Each index holds the crop that started beside the price now there (prices differ, so exactly one crop did). */
    private static void cropsFollowPrices(CaseState state, CheckResult result) {
        int[] startPrices = state.plot().shelf();
        String[] startCrops = state.call().args().get(CROPS_ARG).stringArray();
        int[] prices = state.shelf();
        String[] crops = state.argumentStringArray(CROPS_ARG);
        for (int i = 0; i < prices.length; i++) {
            String owner = startCrops[indexOf(startPrices, prices[i])];
            if (!owner.equals(crops[i])) {
                result.fail("your method left index " + i + " with the price " + prices[i] + " but the crop " + quoted(crops[i]) + "; " + prices[i]
                        + " is the price of " + quoted(owner) + ", so swap the two crops whenever you swap two prices");
                return;
            }
        }
        result.pass();
    }

    /** At most one swap per place: n swaps for n stalls. */
    private static void oneSwapPerPlace(CaseState state, CheckResult result) {
        int places = state.plot().shelf().length;
        int swaps = state.swaps();
        if (swaps <= places) {
            result.pass();
            return;
        }
        result.fail("your method made " + Values.count(swaps, "swap", "swaps") + "; picking the highest price left for each place, from the left, takes at most "
                + Values.count(places, "swap", "swaps") + ", one per place");
    }

    /** Where value stands in values; the shelf only reorders its prices, so it is always there. */
    private static int indexOf(int[] values, int value) {
        int i = 0;
        while (values[i] != value) {
            i++;
        }
        return i;
    }

    /** A crop name in double quotes, or null. */
    private static String quoted(String name) {
        return name == null ? "null" : "\"" + name + "\"";
    }
}
