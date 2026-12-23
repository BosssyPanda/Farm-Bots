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
 * reward-trail (Observatory, IB A4.3.6 reinforcement learning): the player's Strategy declares
 * {@code double learn(double old, double reward, double bestNext, double rate, double discount)} (the value
 * update old + rate * (reward + discount * bestNext - old)), {@code int greedy(int[] values)} (the index of the
 * largest value, ties to the lowest index) and {@code int choose(int[] values, int roll, int explorePercent)}
 * (explore with roll % length when roll is below explorePercent, else greedy). The harness calls each method
 * itself (wrapper none). Case i calls METHODS.get(i % 3) in the order learn, greedy, choose; round = i / 3
 * (8 rounds each). Each check judges only its own method's cases.
 *
 * <p>Pinned rounds, the same shape on every seed. learn: 0 rate 1.0 with a reward of 1.0 or more and a
 * discount of 0.5 (the answer is never 0); 1 rate 0.0 (the old value comes back); 2 discount 0.0; 3 the
 * briefing's example. greedy: 0 the largest is first; 1 the largest is last; 2 the largest appears twice (the
 * lower index wins); 3 all values negative. choose: 0 explorePercent 0; 1 explorePercent 100; 2 roll equal to
 * explorePercent (exploit); 3 roll one below explorePercent (explore). The other rounds are random.
 */
public final class RewardTrailChecks implements ObjectiveChecks {
    private static final String LEARN = "learn";
    private static final String GREEDY = "greedy";
    private static final String CHOOSE = "choose";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(LEARN, GREEDY, CHOOSE);
    private static final List<Double> RATES = List.of(0.0, 0.1, 0.2, 0.5, 1.0);
    private static final List<Double> DISCOUNTS = List.of(0.0, 0.5, 0.9, 1.0);
    private static final int MOST_TENTHS = 100;
    private static final int LOWEST_VALUE = -50;
    private static final int HIGHEST_VALUE = 100;
    /** Values below this are "ordinary"; a pinned winner is drawn from LEADER_LOW to HIGHEST_VALUE. */
    private static final int ORDINARY_HIGH = 60;
    private static final int LEADER_LOW = 61;
    private static final int FEWEST_MOVES = 2;
    private static final int MOST_MOVES = 4;
    private static final int ROLLS = 100;
    private static final double TOLERANCE = 1e-6;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(LEARN)) {
            return learnCase(rng, round);
        }
        if (method.equals(GREEDY)) {
            return greedyCase(rng, round);
        }
        return chooseCase(rng, round);
    }

    /** A number from -10.0 to 10.0 in steps of a tenth. */
    private static double tenths(CaseRng rng) {
        return rng.nextInt(-MOST_TENTHS, MOST_TENTHS + 1) / 10.0;
    }

    private static Case learnCase(CaseRng rng, int round) {
        double old = tenths(rng);
        double reward = tenths(rng);
        double bestNext = tenths(rng);
        double rate = RATES.get(rng.nextInt(RATES.size()));
        double discount = DISCOUNTS.get(rng.nextInt(DISCOUNTS.size()));
        switch (round) {
            case 0:
                reward = rng.nextInt(10, MOST_TENTHS + 1) / 10.0;
                bestNext = rng.nextInt(0, MOST_TENTHS + 1) / 10.0;
                rate = 1.0;
                discount = 0.5;
                break;
            case 1:
                rate = 0.0;
                break;
            case 2:
                discount = 0.0;
                break;
            case 3:
                old = 2.0;
                reward = 10.0;
                bestNext = 4.0;
                rate = 0.5;
                discount = 0.5;
                break;
            default:
                break;
        }
        String label = "the old value " + old + ", reward " + reward + ", best next value " + bestNext + ", rate " + rate
                + " and discount " + discount;
        return new Case(label, Plot.of(1, 1), Call.method(LEARN, Call.of(old), Call.of(reward), Call.of(bestNext),
                Call.of(rate), Call.of(discount)));
    }

    private static int[] moves(CaseRng rng, int high) {
        int[] values = new int[rng.nextInt(FEWEST_MOVES, MOST_MOVES + 1)];
        for (int i = 0; i < values.length; i++) {
            values[i] = rng.nextInt(LOWEST_VALUE, high);
        }
        return values;
    }

    private static Case greedyCase(CaseRng rng, int round) {
        int[] values;
        switch (round) {
            case 0:
                values = moves(rng, ORDINARY_HIGH);
                values[0] = rng.nextInt(LEADER_LOW, HIGHEST_VALUE + 1);
                break;
            case 1:
                values = moves(rng, ORDINARY_HIGH);
                values[values.length - 1] = rng.nextInt(LEADER_LOW, HIGHEST_VALUE + 1);
                break;
            case 2: {
                values = new int[rng.nextInt(3, MOST_MOVES + 1)];
                for (int i = 0; i < values.length; i++) {
                    values[i] = rng.nextInt(LOWEST_VALUE, ORDINARY_HIGH);
                }
                int first = rng.nextInt(values.length - 1);
                int second = rng.nextInt(first + 1, values.length);
                int top = rng.nextInt(LEADER_LOW, HIGHEST_VALUE + 1);
                values[first] = top;
                values[second] = top;
                break;
            }
            case 3:
                values = moves(rng, 0);
                break;
            default:
                values = moves(rng, HIGHEST_VALUE + 1);
                break;
        }
        return new Case("the values " + Values.list(values), Plot.of(1, 1), Call.method(GREEDY, Call.of(values)));
    }

    private static Case chooseCase(CaseRng rng, int round) {
        int[] values = moves(rng, HIGHEST_VALUE + 1);
        int roll = rng.nextInt(ROLLS);
        int explore = rng.nextInt(ROLLS + 1);
        switch (round) {
            case 0:
                explore = 0;
                break;
            case 1:
                explore = ROLLS;
                break;
            case 2:
                explore = rng.nextInt(1, ROLLS);
                roll = explore;
                break;
            case 3:
                explore = rng.nextInt(1, ROLLS + 1);
                roll = explore - 1;
                break;
            default:
                break;
        }
        return new Case("the values " + Values.list(values) + ", roll " + roll + " and explore percent " + explore,
                Plot.of(1, 1), Call.method(CHOOSE, Call.of(values), Call.of(roll), Call.of(explore)));
    }

    private static double learnReference(double old, double reward, double bestNext, double rate, double discount) {
        return old + rate * (reward + discount * bestNext - old);
    }

    private static int greedyReference(int[] values) {
        int best = 0;
        for (int i = 1; i < values.length; i++) {
            if (values[i] > values[best]) {
                best = i;
            }
        }
        return best;
    }

    private static int chooseReference(int[] values, int roll, int explorePercent) {
        if (roll < explorePercent) {
            return roll % values.length;
        }
        return greedyReference(values);
    }

    /**
     * run.call.expected: the updated value (a double; a passing answer may differ in its last digits, since the check allows
     * a relative tolerance of 1e-6), the greedy index (lowest on a tie) or the chosen move, as the checks judge.
     */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(LEARN)) {
            return learnReference(kase.call().args().get(0).doubleValue(), kase.call().args().get(1).doubleValue(),
                    kase.call().args().get(2).doubleValue(), kase.call().args().get(3).doubleValue(), kase.call().args().get(4).doubleValue());
        }
        if (method.equals(GREEDY)) {
            return greedyReference(kase.call().args().get(0).intArray());
        }
        if (method.equals(CHOOSE)) {
            return chooseReference(kase.call().args().get(0).intArray(), kase.call().args().get(1).intValue(), kase.call().args().get(2).intValue());
        }
        return null;
    }

    /** The briefing's example: old 2.0, reward 10.0, best next 4.0, rate 0.5 and discount 0.5 give 7.0. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case("the old value 2.0, reward 10.0, best next value 4.0, rate 0.5 and discount 0.5", Plot.of(1, 1),
                Call.method(LEARN, Call.of(2.0), Call.of(10.0), Call.of(4.0), Call.of(0.5), Call.of(0.5)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("learn-right", "Wrong learned value", RewardTrailChecks::learnRight),
                new Check("greedy-right", "Wrong best move", RewardTrailChecks::greedyRight),
                new Check("choose-right", "Wrong chosen move", RewardTrailChecks::chooseRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** A number rounded to 6 places for a message; a NaN or infinite number stays as it is. */
    private static double shown(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) {
            return value;
        }
        return Math.round(value * 1e6) / 1e6;
    }

    private static boolean close(double got, double want) {
        return Math.abs(got - want) <= TOLERANCE * Math.max(1.0, Math.abs(want));
    }

    /** learn returns old + rate * (reward + discount * bestNext - old). */
    private static void learnRight(CaseState state, CheckResult result) {
        if (!judges(state, LEARN, result)) {
            return;
        }
        double old = state.call().args().get(0).doubleValue();
        double reward = state.call().args().get(1).doubleValue();
        double bestNext = state.call().args().get(2).doubleValue();
        double rate = state.call().args().get(3).doubleValue();
        double discount = state.call().args().get(4).doubleValue();
        double want = learnReference(old, reward, bestNext, rate, discount);
        double got = state.returnedDouble();
        if (close(got, want)) {
            result.pass();
            return;
        }
        result.fail("your learn method returned " + shown(got) + "; the right answer is " + shown(want) + ": " + old + " + "
                + rate + " * (" + reward + " + " + discount + " * " + bestNext + " - " + old + ")");
    }

    /** greedy returns the index of the largest value, the lowest index on a tie. */
    private static void greedyRight(CaseState state, CheckResult result) {
        if (!judges(state, GREEDY, result)) {
            return;
        }
        int[] values = state.call().args().get(0).intArray();
        int want = greedyReference(values);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your greedy method returned " + got + "; the right answer is " + want + ": the largest value is "
                + values[want] + " at index " + want + ", and a tie goes to the lowest index");
    }

    /** choose explores (roll % length) when roll is below explorePercent, and otherwise returns greedy. */
    private static void chooseRight(CaseState state, CheckResult result) {
        if (!judges(state, CHOOSE, result)) {
            return;
        }
        int[] values = state.call().args().get(0).intArray();
        int roll = state.call().args().get(1).intValue();
        int explore = state.call().args().get(2).intValue();
        int want = chooseReference(values, roll, explore);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (roll < explore) {
            why = "the roll " + roll + " is below " + explore + ", so explore: " + roll + " % " + values.length + " is " + want;
        } else {
            why = "the roll " + roll + " is not below " + explore + ", so exploit: the largest value is at index " + want;
        }
        result.fail("your choose method returned " + got + "; the right answer is " + want + ": " + why);
    }
}
