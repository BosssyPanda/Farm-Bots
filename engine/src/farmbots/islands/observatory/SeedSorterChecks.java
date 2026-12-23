package farmbots.islands.observatory;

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
 * seed-sorter (Observatory, IB A4.3.2 classification): known seed i sits at (xs[i], ys[i]) with labels[i]
 * (0 weed, 1 crop). The player writes {@code int distance(int x1, int y1, int x2, int y2)}, the squared distance,
 * and {@code int classify(int[] xs, int[] ys, int[] labels, int qx, int qy, int k)}, k-nearest neighbours: the
 * label most of the k nearest seeds carry, the lower index counting as nearer on a tie in squared distance.
 * The harness calls each method itself (wrapper none): case i calls distance when i is even and classify when
 * it is odd, 12 cases each, and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 2), the same shape on every seed. distance: round 0 is the same point twice, round 1
 * differs only in x, round 2 is (0, 0) to (20, 20). classify: round 0 is k = 1 with the new seed on a known seed,
 * round 1 is k = 3 where the nearest seed is a weed and the next two are crops (distances squared 1, 4 and 5,
 * two far weeds), round 2 is 5 seeds with k = 5, round 3 is k = 1 with two seeds equally near and different
 * labels (the lower index wins). The other rounds are random: 3 to 9 seeds, coordinates 0 to 20, k of 1, 3 or 5
 * and never more than the number of seeds.
 */
public final class SeedSorterChecks implements ObjectiveChecks {
    private static final String DISTANCE = "distance";
    private static final String CLASSIFY = "classify";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(DISTANCE, CLASSIFY);
    private static final int MOST_COORD = 20;
    private static final int FEWEST_SEEDS = 3;
    private static final int MOST_SEEDS = 9;
    private static final int FIVE_SEEDS = 5;
    private static final int SAME_POINT_ROUND = 0;
    private static final int SAME_ROW_ROUND = 1;
    private static final int CORNERS_ROUND = 2;
    private static final int ON_A_SEED_ROUND = 0;
    private static final int THREE_VOTE_ROUND = 1;
    private static final int ALL_SEEDS_ROUND = 2;
    private static final int TIE_ROUND = 3;
    /** The centre of the pinned clusters runs from CENTRE_LOW to CENTRE_HIGH, so every offset stays inside 0 to 20. */
    private static final int CENTRE_LOW = 5;
    private static final int CENTRE_HIGH = 15;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(DISTANCE)) {
            return distanceCase(rng, round);
        }
        return classifyCase(rng, round);
    }

    private static Case distanceCase(CaseRng rng, int round) {
        int x1 = rng.nextInt(MOST_COORD + 1);
        int y1 = rng.nextInt(MOST_COORD + 1);
        int x2;
        int y2;
        switch (round) {
            case SAME_POINT_ROUND:
                x2 = x1;
                y2 = y1;
                break;
            case SAME_ROW_ROUND:
                x2 = (x1 + rng.nextInt(1, MOST_COORD + 1)) % (MOST_COORD + 1);
                y2 = y1;
                break;
            case CORNERS_ROUND:
                x1 = 0;
                y1 = 0;
                x2 = MOST_COORD;
                y2 = MOST_COORD;
                break;
            default:
                x2 = rng.nextInt(MOST_COORD + 1);
                y2 = rng.nextInt(MOST_COORD + 1);
                break;
        }
        return new Case("the points (" + x1 + ", " + y1 + ") and (" + x2 + ", " + y2 + ")", Plot.of(1, 1),
                Call.method(DISTANCE, Call.of(x1), Call.of(y1), Call.of(x2), Call.of(y2)));
    }

    private static Case classifyCase(CaseRng rng, int round) {
        switch (round) {
            case ON_A_SEED_ROUND: {
                int n = rng.nextInt(FEWEST_SEEDS, MOST_SEEDS + 1);
                int[] xs = randomCoords(rng, n);
                int[] ys = randomCoords(rng, n);
                int[] labels = randomLabels(rng, n);
                int on = rng.nextInt(n);
                return classifyCase(xs, ys, labels, xs[on], ys[on], 1);
            }
            case THREE_VOTE_ROUND: {
                int c = rng.nextInt(CENTRE_LOW, CENTRE_HIGH + 1);
                int[] px = {c + 1, c - 2, c + 1, 0, MOST_COORD};
                int[] py = {c, c, c + 2, 0, MOST_COORD};
                int[] pl = {0, 1, 1, 0, 0};
                return shuffled(rng, px, py, pl, c, c, 3);
            }
            case ALL_SEEDS_ROUND: {
                int[] xs = randomCoords(rng, FIVE_SEEDS);
                int[] ys = randomCoords(rng, FIVE_SEEDS);
                int[] labels = randomLabels(rng, FIVE_SEEDS);
                return classifyCase(xs, ys, labels, rng.nextInt(MOST_COORD + 1), rng.nextInt(MOST_COORD + 1), FIVE_SEEDS);
            }
            case TIE_ROUND: {
                int c = rng.nextInt(CENTRE_LOW, CENTRE_HIGH + 1);
                int a = rng.nextInt(2);
                int[] px = {c + 3, c - 3, 0, MOST_COORD, 0};
                int[] py = {c, c, 0, MOST_COORD, MOST_COORD};
                int[] pl = {a, 1 - a, rng.nextInt(2), rng.nextInt(2), rng.nextInt(2)};
                return shuffled(rng, px, py, pl, c, c, 1);
            }
            default: {
                int n = rng.nextInt(FEWEST_SEEDS, MOST_SEEDS + 1);
                int[] xs = randomCoords(rng, n);
                int[] ys = randomCoords(rng, n);
                int[] labels = randomLabels(rng, n);
                int k = 1 + 2 * rng.nextInt(n >= FIVE_SEEDS ? 3 : 2);
                return classifyCase(xs, ys, labels, rng.nextInt(MOST_COORD + 1), rng.nextInt(MOST_COORD + 1), k);
            }
        }
    }

    /** Five seeds listed in px, py, pl, put in a random order so the pinned seeds sit at random indexes. */
    private static Case shuffled(CaseRng rng, int[] px, int[] py, int[] pl, int qx, int qy, int k) {
        int[] order = rng.shuffle(new int[] {0, 1, 2, 3, 4});
        int[] xs = new int[order.length];
        int[] ys = new int[order.length];
        int[] labels = new int[order.length];
        for (int i = 0; i < order.length; i++) {
            xs[i] = px[order[i]];
            ys[i] = py[order[i]];
            labels[i] = pl[order[i]];
        }
        return classifyCase(xs, ys, labels, qx, qy, k);
    }

    private static Case classifyCase(int[] xs, int[] ys, int[] labels, int qx, int qy, int k) {
        return new Case("the seeds " + describe(xs, ys, labels) + ", a new seed at (" + qx + ", " + qy + ") and k " + k, Plot.of(1, 1),
                Call.method(CLASSIFY, Call.of(xs), Call.of(ys), Call.of(labels), Call.of(qx), Call.of(qy), Call.of(k)));
    }

    private static int[] randomCoords(CaseRng rng, int n) {
        int[] values = new int[n];
        for (int i = 0; i < n; i++) {
            values[i] = rng.nextInt(MOST_COORD + 1);
        }
        return values;
    }

    private static int[] randomLabels(CaseRng rng, int n) {
        int[] values = new int[n];
        for (int i = 0; i < n; i++) {
            values[i] = rng.nextInt(2);
        }
        return values;
    }

    private static String describe(int[] xs, int[] ys, int[] labels) {
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < xs.length; i++) {
            if (i > 0) {
                out.append(", ");
            }
            out.append('#').append(i).append(" (").append(xs[i]).append(", ").append(ys[i]).append(") label ").append(labels[i]);
        }
        return out.toString();
    }

    private static int squared(int x1, int y1, int x2, int y2) {
        int dx = x1 - x2;
        int dy = y1 - y2;
        return dx * dx + dy * dy;
    }

    /** The indexes of the k nearest seeds, nearest first; the lower index is nearer on a tie. */
    private static int[] nearest(int[] xs, int[] ys, int qx, int qy, int k) {
        boolean[] used = new boolean[xs.length];
        int[] picked = new int[k];
        for (int round = 0; round < k; round++) {
            int best = -1;
            for (int i = 0; i < xs.length; i++) {
                if (!used[i] && (best == -1 || squared(xs[i], ys[i], qx, qy) < squared(xs[best], ys[best], qx, qy))) {
                    best = i;
                }
            }
            used[best] = true;
            picked[round] = best;
        }
        return picked;
    }

    /** run.call.expected: the squared distance, or the label most of the k nearest seeds carry (1 only on a strict majority), as the checks judge. */
    @Override
    public Object expected(Case kase) {
        if (kase.call().name().equals(DISTANCE)) {
            return squared(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue(), kase.call().args().get(2).intValue(),
                    kase.call().args().get(3).intValue());
        }
        if (kase.call().name().equals(CLASSIFY)) {
            int[] labels = kase.call().args().get(2).intArray();
            int k = kase.call().args().get(5).intValue();
            int ones = 0;
            for (int seed : nearest(kase.call().args().get(0).intArray(), kase.call().args().get(1).intArray(), kase.call().args().get(3).intValue(),
                    kase.call().args().get(4).intValue(), k)) {
                ones += labels[seed];
            }
            return ones * 2 > k ? 1 : 0;
        }
        return null;
    }

    /** The briefing's example: from (1, 2) to (4, 6) is 3 across and 4 up, squared distance 25. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case("the points (1, 2) and (4, 6)", Plot.of(1, 1),
                Call.method(DISTANCE, Call.of(1), Call.of(2), Call.of(4), Call.of(6)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("distance-right", "Wrong distance", SeedSorterChecks::distanceRight),
                new Check("class-right", "Wrong class", SeedSorterChecks::classRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** distance returns (x1 - x2) squared plus (y1 - y2) squared. */
    private static void distanceRight(CaseState state, CheckResult result) {
        if (!judges(state, DISTANCE, result)) {
            return;
        }
        int x1 = state.call().args().get(0).intValue();
        int y1 = state.call().args().get(1).intValue();
        int x2 = state.call().args().get(2).intValue();
        int y2 = state.call().args().get(3).intValue();
        int want = squared(x1, y1, x2, y2);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your distance method returned " + got + "; the right answer is " + want + ": (" + x1 + " - " + x2 + ") * (" + x1 + " - "
                + x2 + ") + (" + y1 + " - " + y2 + ") * (" + y1 + " - " + y2 + ") is " + want);
    }

    /** classify returns the label most of the k nearest seeds carry. */
    private static void classRight(CaseState state, CheckResult result) {
        if (!judges(state, CLASSIFY, result)) {
            return;
        }
        int[] xs = state.call().args().get(0).intArray();
        int[] ys = state.call().args().get(1).intArray();
        int[] labels = state.call().args().get(2).intArray();
        int qx = state.call().args().get(3).intValue();
        int qy = state.call().args().get(4).intValue();
        int k = state.call().args().get(5).intValue();
        int[] picked = nearest(xs, ys, qx, qy, k);
        int ones = 0;
        StringBuilder list = new StringBuilder();
        for (int i = 0; i < picked.length; i++) {
            int seed = picked[i];
            ones += labels[seed];
            if (i > 0) {
                list.append(", ");
            }
            list.append('#').append(seed).append(" (distance ").append(squared(xs[seed], ys[seed], qx, qy)).append(", label ")
                    .append(labels[seed]).append(')');
        }
        int want = ones * 2 > k ? 1 : 0;
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your classify method returned " + got + "; the right answer is " + want + ": the " + k + " nearest seeds are " + list
                + ", and " + ones + " of them carry label 1 out of " + k);
    }
}
