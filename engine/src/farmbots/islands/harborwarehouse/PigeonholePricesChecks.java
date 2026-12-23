package farmbots.islands.harborwarehouse;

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
 * pigeonhole-prices (Harbor Warehouse, IB B4.1.6 hash tables): the player's Strategy declares
 * {@code int bucket(String label, int buckets)}, the sum of the character codes of the label's letters taken
 * modulo buckets (label 1 to 8 capital letters, buckets 2 to 16), and
 * {@code int orderTotal(String[] names, int[] prices, String[] order)}: names[i] costs prices[i] (1 to 8 different
 * names, prices 1 to 50), order lists 0 to 12 names with repeats allowed, and a name that is not on the price
 * list costs 0. The harness calls both itself (wrapper none): case i calls bucket when i is even and orderTotal
 * when it is odd, 12 cases each, and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 2). bucket: round 0 the label "A" with 2 buckets (the answer is 1); round 1 the label
 * "BA", which has the same letters as "AB" (the lesson's collision), with random buckets; round 2 eight random
 * letters with 16 buckets; the other rounds are random. orderTotal: round 0 an empty order; round 1 one listed
 * name ordered three times; round 2 only unknown names (the answer is 0); round 3 every listed name once, in a
 * shuffled order; the other rounds are random, about 1 order name in 5 unknown. Listed names come from a pool of
 * 13 crop names and unknown names from a second pool that shares none of them. Every ordered name is a new String object with the same letters, so comparing text with == finds nothing: only equals matches.
 */
public final class PigeonholePricesChecks implements ObjectiveChecks {
    private static final String BUCKET = "bucket";
    private static final String ORDER_TOTAL = "orderTotal";
    private static final List<String> CROPS = List.of("WHEAT", "CORN", "CARROT", "PUMPKIN", "BEAN", "MELON", "TURNIP",
            "RADISH", "BEET", "KALE", "ONION", "PEPPER", "GARLIC");
    private static final List<String> UNKNOWN = List.of("APPLE", "PEACH", "LEMON", "BERRY", "PLUM", "GRAPE", "MANGO",
            "OLIVE");
    private static final int LETTER_COUNT = 26;
    private static final int MOST_LABEL = 8;
    private static final int MOST_BUCKETS = 16;
    private static final int MOST_NAMES = 8;
    private static final int MOST_ORDER = 12;
    private static final int MOST_PRICE = 50;
    private static final int UNKNOWN_ONE_IN = 5;
    private static final int SINGLE_LETTER_ROUND = 0;
    private static final int COLLISION_ROUND = 1;
    private static final int LONGEST_LABEL_ROUND = 2;
    private static final int EMPTY_ORDER_ROUND = 0;
    private static final int REPEATED_NAME_ROUND = 1;
    private static final int UNKNOWN_ONLY_ROUND = 2;
    private static final int EVERY_NAME_ROUND = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int round = index / 2;
        if (index % 2 == 0) {
            return bucketCase(rng, round);
        }
        return orderCase(rng, round);
    }

    private static Case bucketCase(CaseRng rng, int round) {
        String label;
        int buckets;
        switch (round) {
            case SINGLE_LETTER_ROUND:
                label = "A";
                buckets = 2;
                break;
            case COLLISION_ROUND:
                label = "BA";
                buckets = rng.nextInt(2, MOST_BUCKETS + 1);
                break;
            case LONGEST_LABEL_ROUND:
                label = letters(rng, MOST_LABEL);
                buckets = MOST_BUCKETS;
                break;
            default:
                label = letters(rng, rng.nextInt(1, MOST_LABEL + 1));
                buckets = rng.nextInt(2, MOST_BUCKETS + 1);
                break;
        }
        return new Case("the label " + quoted(label) + " and " + Values.count(buckets, "bucket", "buckets"),
                Plot.of(1, 1), Call.method(BUCKET, Call.of(label), Call.of(buckets)));
    }

    private static Case orderCase(CaseRng rng, int round) {
        List<String> pool = rng.shuffle(CROPS);
        int count = rng.nextInt(1, MOST_NAMES + 1);
        String[] names = new String[count];
        int[] prices = new int[count];
        for (int i = 0; i < count; i++) {
            names[i] = pool.get(i);
            prices[i] = rng.nextInt(1, MOST_PRICE + 1);
        }
        String[] order = order(rng, round, names);
        for (int i = 0; i < order.length; i++) {
            order[i] = new String(order[i]);
        }
        return new Case("the names " + Values.strings(names) + ", the prices " + Values.list(prices) + " and the order "
                + Values.strings(order), Plot.of(1, 1),
                Call.method(ORDER_TOTAL, Call.of(names), Call.of(prices), Call.of(order)));
    }

    private static String[] order(CaseRng rng, int round, String[] names) {
        switch (round) {
            case EMPTY_ORDER_ROUND:
                return new String[0];
            case REPEATED_NAME_ROUND: {
                String name = names[rng.nextInt(names.length)];
                return new String[] {name, name, name};
            }
            case UNKNOWN_ONLY_ROUND: {
                String[] order = new String[rng.nextInt(1, 5)];
                for (int i = 0; i < order.length; i++) {
                    order[i] = UNKNOWN.get(rng.nextInt(UNKNOWN.size()));
                }
                return order;
            }
            case EVERY_NAME_ROUND: {
                List<String> shuffled = rng.shuffle(List.of(names));
                String[] order = new String[names.length];
                for (int i = 0; i < order.length; i++) {
                    order[i] = shuffled.get(i);
                }
                return order;
            }
            default: {
                String[] order = new String[rng.nextInt(MOST_ORDER + 1)];
                for (int i = 0; i < order.length; i++) {
                    if (rng.nextInt(UNKNOWN_ONE_IN) == 0) {
                        order[i] = UNKNOWN.get(rng.nextInt(UNKNOWN.size()));
                    } else {
                        order[i] = names[rng.nextInt(names.length)];
                    }
                }
                return order;
            }
        }
    }

    /** length random capital letters. */
    private static String letters(CaseRng rng, int length) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < length; i++) {
            out.append((char) ('A' + rng.nextInt(LETTER_COUNT)));
        }
        return out.toString();
    }

    private static String quoted(String text) {
        return "\"" + text + "\"";
    }

    /** The sum of the character codes of the label's letters. */
    private static int codeSum(String label) {
        int sum = 0;
        for (int i = 0; i < label.length(); i++) {
            sum += label.charAt(i);
        }
        return sum;
    }

    /** The total price of the order: each ordered name adds its price, and a name that is not listed adds 0. */
    private static int expectedTotal(String[] names, int[] prices, String[] order) {
        int total = 0;
        for (String ordered : order) {
            for (int i = 0; i < names.length; i++) {
                if (names[i].equals(ordered)) {
                    total += prices[i];
                }
            }
        }
        return total;
    }

    /** run.call.expected: bucket is the label's code sum modulo buckets; orderTotal is expectedTotal, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        if (kase.call().name().equals(BUCKET)) {
            return codeSum(kase.call().args().get(0).stringValue()) % kase.call().args().get(1).intValue();
        }
        if (kase.call().name().equals(ORDER_TOTAL)) {
            return expectedTotal(kase.call().args().get(0).stringArray(), kase.call().args().get(1).intArray(), kase.call().args().get(2).stringArray());
        }
        return null;
    }

    /** The shown test is the example of the task text: the label "AB" in 8 buckets. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String label = "AB";
        int buckets = 8;
        return new Case("the label " + quoted(label) + " and " + Values.count(buckets, "bucket", "buckets"),
                Plot.of(1, 1), Call.method(BUCKET, Call.of(label), Call.of(buckets)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("bucket-right", "Wrong pigeonhole", PigeonholePricesChecks::bucketRight),
                new Check("total-right", "Wrong order total", PigeonholePricesChecks::totalRight));
    }

    /** bucket returns the code sum of the label modulo buckets; an orderTotal case passes here. */
    private static void bucketRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(BUCKET)) {
            result.pass();
            return;
        }
        String label = state.call().args().get(0).stringValue();
        int buckets = state.call().args().get(1).intValue();
        int sum = codeSum(label);
        int want = sum % buckets;
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your bucket method returned " + got + "; the right answer is " + want + ": the letters of "
                + quoted(label) + " have character codes that add up to " + sum + ", and " + sum + " % " + buckets
                + " is " + want);
    }

    /** orderTotal adds the price of every ordered name; a bucket case passes here. */
    private static void totalRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(ORDER_TOTAL)) {
            result.pass();
            return;
        }
        String[] names = state.call().args().get(0).stringArray();
        int[] prices = state.call().args().get(1).intArray();
        String[] order = state.call().args().get(2).stringArray();
        int want = expectedTotal(names, prices, order);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your orderTotal method returned " + got + "; the right answer is " + want
                + ": add the price of each name in the order, every time it appears, and 0 for a name that is not on the price list");
    }
}
