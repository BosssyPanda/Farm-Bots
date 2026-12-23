package farmbots.islands.hedgemaze;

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
 * pick-the-cable (Hedge Maze, IB A2.3.2 transmission media compared): the harness calls three methods itself (wrapper
 * none). {@code int signalLeft(int strength, int lossPerUnit, int distance)}: attenuation, strength minus loss times
 * distance, never below 0. {@code int repeatersNeeded(int distance, int range)}: how many times range must be added
 * to range before it covers the distance. {@code int bestMedium(int[][] media, int[] weights)}: the medium with the
 * highest weighted total, the lower number on a tie. Case i calls METHODS.get(i % 3) and each check judges only its
 * own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: round 0 gives a signal that lands exactly on 0, a distance
 * equal to the range and a best first medium; round 1 gives a signal that would go far below 0, a distance 1 over
 * the range and a best last medium; round 2 gives a signal that stays positive, a distance of whole ranges and a tie
 * for best (the lower number must win). Every medium except the best ones has a rating of at most 4 in factor 0, so
 * only a row of all 5s can match the best total. The other rounds are random.
 */
public final class PickTheCableChecks implements ObjectiveChecks {
    private static final String SIGNAL = "signalLeft";
    private static final String REPEATERS = "repeatersNeeded";
    private static final String MEDIUM = "bestMedium";
    private static final List<String> METHODS = List.of(SIGNAL, REPEATERS, MEDIUM);
    private static final int EXACT_ROUND = 0;
    private static final int EDGE_ROUND = 1;
    private static final int TIE_ROUND = 2;
    private static final int FACTORS = 4;
    private static final int TOP = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SIGNAL)) {
            int loss = rng.nextInt(1, 6);
            int distance = rng.nextInt(1, 9);
            int strength;
            if (round == EXACT_ROUND) {
                strength = loss * distance;
            } else if (round == EDGE_ROUND) {
                strength = Math.max(0, loss * distance - rng.nextInt(2, 12));
            } else if (round == TIE_ROUND) {
                strength = loss * distance + rng.nextInt(1, 12);
            } else {
                strength = rng.nextInt(1, 41);
            }
            return new Case("strength " + strength + ", loss " + loss + " and distance " + distance, Plot.of(1, 1), Call.method(SIGNAL, Call.of(strength), Call.of(loss), Call.of(distance)));
        }
        if (method.equals(REPEATERS)) {
            int range = rng.nextInt(2, 10);
            int distance;
            if (round == EXACT_ROUND) {
                distance = range;
            } else if (round == EDGE_ROUND) {
                distance = range + 1;
            } else if (round == TIE_ROUND) {
                distance = range * rng.nextInt(2, 6);
            } else {
                distance = rng.nextInt(1, 61);
            }
            return new Case("distance " + distance + " and range " + range, Plot.of(1, 1), Call.method(REPEATERS, Call.of(distance), Call.of(range)));
        }
        return mediumCase(rng, round);
    }

    private static Case mediumCase(CaseRng rng, int round) {
        int rows = rng.nextInt(3, 6);
        int[][] media = new int[rows][FACTORS];
        for (int m = 0; m < rows; m++) {
            for (int j = 0; j < FACTORS; j++) {
                media[m][j] = rng.nextInt(1, TOP + 1);
            }
            media[m][0] = Math.min(media[m][0], TOP - 1);
        }
        int[] weights = new int[FACTORS];
        for (int j = 0; j < FACTORS; j++) {
            weights[j] = rng.nextInt(1, 5);
        }
        if (round == EXACT_ROUND) {
            java.util.Arrays.fill(media[0], TOP);
        } else if (round == EDGE_ROUND) {
            java.util.Arrays.fill(media[rows - 1], TOP);
        } else if (round == TIE_ROUND) {
            java.util.Arrays.fill(media[1], TOP);
            java.util.Arrays.fill(media[rows - 1], TOP);
        }
        String label = "the media " + Values.grid(media) + " and weights " + Values.list(weights);
        return new Case(label, Plot.of(1, 1), Call.method(MEDIUM, Call.of(media), Call.of(weights)));
    }

    private static int signal(int strength, int loss, int distance) {
        return Math.max(0, strength - loss * distance);
    }

    private static int repeaters(int distance, int range) {
        int count = 0;
        int covered = range;
        while (covered < distance) {
            count++;
            covered += range;
        }
        return count;
    }

    private static int[] totals(int[][] media, int[] weights) {
        int[] totals = new int[media.length];
        for (int m = 0; m < media.length; m++) {
            for (int j = 0; j < weights.length; j++) {
                totals[m] += weights[j] * media[m][j];
            }
        }
        return totals;
    }

    private static int best(int[][] media, int[] weights) {
        int[] totals = totals(media, weights);
        int best = 0;
        for (int m = 1; m < totals.length; m++) {
            if (totals[m] > totals[best]) {
                best = m;
            }
        }
        return best;
    }

    private static int answer(String method, List<Call.Arg> args) {
        if (method.equals(SIGNAL)) {
            return signal(args.get(0).intValue(), args.get(1).intValue(), args.get(2).intValue());
        }
        if (method.equals(REPEATERS)) {
            return repeaters(args.get(0).intValue(), args.get(1).intValue());
        }
        return best(args.get(0).intGrid(), args.get(1).intArray());
    }

    @Override
    public Object expected(Case kase) {
        return answer(kase.call().name(), kase.call().args());
    }

    /** Shows strength 10, loss 3 and distance 2, the example in the starter comment: 4 is left. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int strength = 10;
        int loss = 3;
        int distance = 2;
        return new Case("strength " + strength + ", loss " + loss + " and distance " + distance, Plot.of(1, 1), Call.method("signalLeft", Call.of(strength), Call.of(loss), Call.of(distance)));
    }

    @Override
    public List<Check> checks() {
        return List.of(
                new Check("signal-right", "Wrong signal strength", (state, result) -> judge(state, result, SIGNAL)),
                new Check("repeaters-right", "Wrong number of repeaters", (state, result) -> judge(state, result, REPEATERS)),
                new Check("medium-right", "Wrong best medium", (state, result) -> judge(state, result, MEDIUM)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        List<Call.Arg> args = state.call().args();
        int want = answer(method, args);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String working;
        if (method.equals(SIGNAL)) {
            working = "the loss repeats for every unit, so take lossPerUnit * distance away from the strength, and a signal never drops below 0";
        } else if (method.equals(REPEATERS)) {
            working = "the signal reaches range units, and every repeater adds range more: count the repeaters until the reach covers the distance";
        } else {
            int[] totals = totals(args.get(0).intGrid(), args.get(1).intArray());
            working = "the totals are " + Values.list(totals) + "; the highest wins, and on a tie the lower number wins";
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
