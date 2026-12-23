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
 * three-ways-to-learn (Observatory, IB A4.1.1 types of machine learning): the player writes
 * {@code int labelOf(int[] size, int[] label, int newSize)} (supervised: the label of the closest example),
 * {@code int countGroups(int[] values, int maxJump)} (unsupervised: groups in an ascending list) and
 * {@code int bestAction(int[] action, int[] reward, int actions)} (reinforcement: the action with the largest total
 * reward). The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 3) and each check judges
 * only its own method's cases. The closest example and the best action are always 1 alone, and only countGroups round 2 has a jump exactly
 * maxJump (it starts no new group).
 *
 * <p>Rounds (case index / 3), the same shape on every seed: countGroups round 0 has 1 group (every jump small) and round
 * 1 has a group for every value (every jump large); bestAction round 0 has a best action that is not action 0 and
 * the last one. The other rounds are random.
 */
public final class ThreeWaysToLearnChecks implements ObjectiveChecks {
    private static final String LABEL = "labelOf";
    private static final String GROUPS = "countGroups";
    private static final String ACTION = "bestAction";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(LABEL, GROUPS, ACTION);

    private static int closest(int[] size, int newSize) {
        int near = 0;
        for (int i = 1; i < size.length; i++) {
            if (Math.abs(size[i] - newSize) < Math.abs(size[near] - newSize)) {
                near = i;
            }
        }
        return near;
    }

    /** Draws a size 0 to 40 that differs from the sizes before place i, so no size is there twice. */
    private static int nextNew(CaseRng rng, int[] size, int i) {
        int value = rng.nextInt(0, 41);
        boolean again = true;
        while (again) {
            again = false;
            for (int j = 0; j < i; j++) {
                if (size[j] == value) {
                    again = true;
                }
            }
            if (again) {
                value = rng.nextInt(0, 41);
            }
        }
        return value;
    }

    /** Whether 2 examples are equally close to newSize (then no single closest example exists). */
    private static boolean tied(int[] size, int newSize) {
        int best = Math.abs(size[closest(size, newSize)] - newSize);
        int count = 0;
        for (int value : size) {
            if (Math.abs(value - newSize) == best) {
                count++;
            }
        }
        return count > 1;
    }

    private static int groupsOf(int[] values, int maxJump) {
        int groups = 1;
        for (int i = 1; i < values.length; i++) {
            if (values[i] - values[i - 1] > maxJump) {
                groups++;
            }
        }
        return groups;
    }

    private static int[] totals(int[] action, int[] reward, int actions) {
        int[] score = new int[actions];
        for (int i = 0; i < action.length; i++) {
            score[action[i]] += reward[i];
        }
        return score;
    }

    private static int bestOf(int[] action, int[] reward, int actions) {
        int[] score = totals(action, reward, actions);
        int best = 0;
        for (int a = 1; a < actions; a++) {
            if (score[a] > score[best]) {
                best = a;
            }
        }
        return best;
    }

    /** Whether 2 actions share the largest total. */
    private static boolean bestTied(int[] action, int[] reward, int actions) {
        int[] score = totals(action, reward, actions);
        int best = score[bestOf(action, reward, actions)];
        int count = 0;
        for (int value : score) {
            if (value == best) {
                count++;
            }
        }
        return count > 1;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(LABEL)) {
            int length = rng.nextInt(3, 7);
            int[] size = new int[length];
            int[] label = new int[length];
            for (int i = 0; i < length; i++) {
                size[i] = nextNew(rng, size, i);
                label[i] = rng.nextInt(0, 3);
            }
            int newSize = rng.nextInt(0, 41);
            while (tied(size, newSize)) {
                newSize++;
            }
            return new Case("the sizes " + Values.list(size) + ", the labels " + Values.list(label) + " and the new size " + newSize, Plot.of(1, 1),
                    Call.method(LABEL, Call.of(size), Call.of(label), Call.of(newSize)));
        }
        if (method.equals(GROUPS)) {
            int maxJump = rng.nextInt(2, 6);
            int length = rng.nextInt(4, 9);
            int[] values = new int[length];
            values[0] = rng.nextInt(0, 6);
            for (int i = 1; i < length; i++) {
                boolean big = round == 1 || (round != 0 && rng.nextBoolean());
                values[i] = values[i - 1] + (big ? maxJump + rng.nextInt(1, 6) : rng.nextInt(0, maxJump));
            }
            if (round == 2) {
                values[1] = values[0] + maxJump;
                for (int i = 2; i < length; i++) {
                    boolean big = rng.nextBoolean();
                    values[i] = values[i - 1] + (big ? maxJump + rng.nextInt(1, 6) : rng.nextInt(0, maxJump));
                }
            }
            return new Case("the values " + Values.list(values) + " and the maxJump " + maxJump, Plot.of(1, 1),
                    Call.method(GROUPS, Call.of(values), Call.of(maxJump)));
        }
        int actions = rng.nextInt(2, 5);
        int trials = rng.nextInt(actions * 2, actions * 2 + 5);
        int[] action = new int[trials];
        int[] reward = new int[trials];
        for (int i = 0; i < trials; i++) {
            action[i] = i < actions ? i : rng.nextInt(actions);
            reward[i] = rng.nextInt(0, 10);
        }
        if (round == 0) {
            for (int i = 0; i < trials; i++) {
                if (action[i] == actions - 1) {
                    reward[i] = 9;
                }
            }
        }
        while (bestTied(action, reward, actions)) {
            reward[rng.nextInt(trials)]++;
        }
        return new Case("the actions " + Values.list(action) + ", the rewards " + Values.list(reward) + " and " + actions + " actions", Plot.of(1, 1),
                Call.method(ACTION, Call.of(action), Call.of(reward), Call.of(actions)));
    }

    /** run.call.expected: the right label, group count or action (an int), as judge computes it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(LABEL)) {
            return kase.call().args().get(1).intArray()[closest(kase.call().args().get(0).intArray(), kase.call().args().get(2).intValue())];
        }
        if (method.equals(GROUPS)) {
            return groupsOf(kase.call().args().get(0).intArray(), kase.call().args().get(1).intValue());
        }
        if (method.equals(ACTION)) {
            return bestOf(kase.call().args().get(0).intArray(), kase.call().args().get(1).intArray(), kase.call().args().get(2).intValue());
        }
        return null;
    }

    /** The briefing's example: the new size 7 is closest to the example of size 6, whose label is 1. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] size = {2, 6, 9};
        int[] label = {0, 1, 2};
        return new Case("the sizes " + Values.list(size) + ", the labels " + Values.list(label) + " and the new size 7", Plot.of(1, 1),
                Call.method(LABEL, Call.of(size), Call.of(label), Call.of(7)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("label-right", "Wrong label", (state, result) -> judge(state, result, LABEL)),
                new Check("groups-right", "Wrong number of groups", (state, result) -> judge(state, result, GROUPS)),
                new Check("action-right", "Wrong best action", (state, result) -> judge(state, result, ACTION)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want;
        String working;
        if (method.equals(LABEL)) {
            int[] size = state.call().args().get(0).intArray();
            int newSize = state.call().args().get(2).intValue();
            int near = closest(size, newSize);
            want = state.call().args().get(1).intArray()[near];
            working = "the closest example to " + newSize + " is size " + size[near] + ", and the answer is its label, not its size";
        } else if (method.equals(GROUPS)) {
            int maxJump = state.call().args().get(1).intValue();
            want = groupsOf(state.call().args().get(0).intArray(), maxJump);
            working = "the first value starts group 1, and each value more than " + maxJump + " above the one before starts a new group";
        } else {
            int[] action = state.call().args().get(0).intArray();
            int[] reward = state.call().args().get(1).intArray();
            int actions = state.call().args().get(2).intValue();
            want = bestOf(action, reward, actions);
            working = "the total rewards of the actions are " + Values.list(totals(action, reward, actions)) + ", and the answer is the action, not its total";
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
