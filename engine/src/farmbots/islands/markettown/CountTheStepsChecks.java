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
 * count-the-steps (Market Town, IB B2.4.1 Big O): the player works out, as a formula in n, the exact number of
 * checks three pieces of market code make. {@code long scanChecks(int n)} is n (one loop over n prices);
 * {@code long halvingChecks(int n)} is how many times n can be halved, by whole-number division, before it
 * reaches 0 (the loop {@code while (n > 0) { check; n = n / 2; }}); {@code long pairChecks(int n)} is
 * n * (n - 1) / 2 (a loop inside a loop, the inner one starting at i + 1). n runs from 1 to 1,000,000, so
 * counting the pair loops is too slow and the pair answer needs long. The harness calls each method itself
 * (three HARNESS requiresMethod rules; wrapper none): case i calls scanChecks, halvingChecks or pairChecks as
 * i % 3 is 0, 1 or 2, and round = i / 3 gives 8 rounds each.
 *
 * <p>Rounds, the same shape on every seed for every method: round 0 is n = 1; round 1 is n = 1,000,000; round 2
 * is a power of two, 2^k with k from 1 to 19; round 3 is one less than a power of two, 2^k - 1 with k from 2
 * to 19; round 4 is n from 50,000 to 99,999 (the pair product overflows an int there); rounds 5 to 7 are
 * random from 1 to 1,000,000. The starter returns 0 and fails scan-right on round 0.
 */
public final class CountTheStepsChecks implements ObjectiveChecks {
    private static final String SCAN = "scanChecks";
    private static final String HALVING = "halvingChecks";
    private static final String PAIR = "pairChecks";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(SCAN, HALVING, PAIR);
    private static final int MOST_ITEMS = 1_000_000;
    private static final int ONE_ROUND = 0;
    private static final int MOST_ROUND = 1;
    private static final int POWER_ROUND = 2;
    private static final int ONE_SHORT_ROUND = 3;
    private static final int OVERFLOW_ROUND = 4;
    private static final int LARGEST_POWER = 19;
    private static final int OVERFLOW_LOW = 50_000;
    private static final int OVERFLOW_HIGH = 99_999;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int n;
        switch (round) {
            case ONE_ROUND:
                n = 1;
                break;
            case MOST_ROUND:
                n = MOST_ITEMS;
                break;
            case POWER_ROUND:
                n = 1 << rng.nextInt(1, LARGEST_POWER + 1);
                break;
            case ONE_SHORT_ROUND:
                n = (1 << rng.nextInt(2, LARGEST_POWER + 1)) - 1;
                break;
            case OVERFLOW_ROUND:
                n = rng.nextInt(OVERFLOW_LOW, OVERFLOW_HIGH + 1);
                break;
            default:
                n = rng.nextInt(1, MOST_ITEMS + 1);
                break;
        }
        return new Case("n = " + n, Plot.of(1, 1), Call.method(method, Call.of(n)));
    }

    /** The reference for scanChecks: one check per item. */
    private static long scan(int n) {
        return n;
    }

    /** The reference for halvingChecks: how many times the loop runs before n reaches 0. */
    private static long halving(int n) {
        long checks = 0;
        int items = n;
        while (items > 0) {
            checks++;
            items = items / 2;
        }
        return checks;
    }

    /** The reference for pairChecks: n * (n - 1) / 2, worked in long. */
    private static long pairs(int n) {
        long stalls = n;
        return stalls * (stalls - 1) / 2;
    }

    /** run.call.expected: scan(n), halving(n) or pairs(n), each a long, by method, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int n = kase.call().args().get(0).intValue();
        String method = kase.call().name();
        if (method.equals(SCAN)) {
            return scan(n);
        }
        if (method.equals(HALVING)) {
            return halving(n);
        }
        if (method.equals(PAIR)) {
            return pairs(n);
        }
        return null;
    }

    /** The shown call: scanChecks for 5 prices, the starter's own example, whose answer is 5. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int n = 5;
        return new Case("n = " + n, Plot.of(1, 1), Call.method(SCAN, Call.of(n)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("scan-right", "Wrong scan count", CountTheStepsChecks::scanRight),
                new Check("halving-right", "Wrong halving count", CountTheStepsChecks::halvingRight),
                new Check("pair-right", "Wrong pair count", CountTheStepsChecks::pairRight));
    }

    /** scanChecks returns n; a case for another method passes here. */
    private static void scanRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(SCAN)) {
            result.pass();
            return;
        }
        int n = state.call().args().get(0).intValue();
        long want = scan(n);
        long got = state.returnedLong();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your scanChecks method returned " + got + "; the right answer is " + want
                + ": the loop checks each of the " + n + " prices once, so it makes " + n + " checks");
    }

    /** halvingChecks returns how many times n can be halved before it reaches 0; a case for another method passes here. */
    private static void halvingRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(HALVING)) {
            result.pass();
            return;
        }
        int n = state.call().args().get(0).intValue();
        long want = halving(n);
        long got = state.returnedLong();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your halvingChecks method returned " + got + "; the right answer is " + want
                + ": the loop checks once, then halves " + n + " (dropping any remainder), and stops when nothing is left; "
                + "it runs " + Values.count((int) want, "time", "times"));
    }

    /** pairChecks returns n * (n - 1) / 2; a case for another method passes here. */
    private static void pairRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(PAIR)) {
            result.pass();
            return;
        }
        int n = state.call().args().get(0).intValue();
        long want = pairs(n);
        long got = state.returnedLong();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your pairChecks method returned " + got + "; the right answer is " + want
                + ": the first stall meets " + (n - 1) + " others, the next one fewer, so the total is " + n + " * " + (n - 1)
                + " / 2; if your number is negative or too small, the multiplication overflowed int: do the sum in long");
    }
}
