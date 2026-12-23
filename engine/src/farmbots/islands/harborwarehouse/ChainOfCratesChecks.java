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
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

/**
 * chain-of-crates (Harbor Warehouse, IB B4.1.2 linked lists): the player writes the class Chain (addFirst,
 * addLast, remove, indexOf over a head Node; Node and the driver Strategy are given and read-only). The harness
 * calls the driver's two methods (two HARNESS requiresMethod rules; wrapper none): {@code int[] build(int[] ops,
 * int[] values)} runs op 1 addFirst, op 2 addLast, op 3 remove (each with values[i]) on an empty chain and copies
 * the chain into an array, and {@code int find(int[] values, int target)} builds a chain with addLast and returns
 * indexOf. This class re-computes both answers with an ArrayList, step by step. Case i calls build when i is even
 * and find when it is odd, 12 cases each; each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 2), the same on every seed. build: round 0 addFirst three different values; round 1
 * addLast three; round 2 addLast three then remove the first; round 3 remove the last; round 4 remove a value
 * that is not there; round 5 add one then remove it (empty chain); round 6 remove on an empty chain, then
 * addFirst; round 7 addLast a, b, a then remove a (only the first a goes); round 8 addLast a, b, b, b then remove b (a b that is not at the front goes alone,
 * and the chain keeps its other b nodes). find: round 0 the target is the first
 * value; round 1 the last (all values different); round 2 not in the list; round 3 an empty list; round 4 the
 * target appears twice (the first position counts). The other rounds are random.
 */
public final class ChainOfCratesChecks implements ObjectiveChecks {
    private static final String BUILD = "build";
    private static final String FIND = "find";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(BUILD, FIND);
    private static final int ADD_FIRST = 1;
    private static final int ADD_LAST = 2;
    private static final int REMOVE = 3;
    private static final int MOST_OPS = 12;
    private static final int MOST_LIST = 10;

    /** The digits 1 to 9, a fresh array each time (a checks class keeps no array in a static field). */
    private static int[] digits() {
        return new int[] {1, 2, 3, 4, 5, 6, 7, 8, 9};
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(BUILD)) {
            int[][] data = buildData(rng, round);
            return new Case("the operations " + Values.list(data[0]) + " (1 addFirst, 2 addLast, 3 remove) with the values "
                    + Values.list(data[1]), Plot.of(1, 1), Call.method(BUILD, Call.of(data[0]), Call.of(data[1])));
        }
        int[][] data = findData(rng, round);
        int target = data[1][0];
        return new Case("the values " + Values.list(data[0]) + " and target " + target, Plot.of(1, 1),
                Call.method(FIND, Call.of(data[0]), Call.of(target)));
    }

    /** The operations and the values of a build case. */
    private static int[][] buildData(CaseRng rng, int round) {
        int[] pick = rng.shuffle(digits());
        int a = pick[0];
        int b = pick[1];
        int c = pick[2];
        switch (round) {
            case 0:
                return new int[][] {{ADD_FIRST, ADD_FIRST, ADD_FIRST}, {a, b, c}};
            case 1:
                return new int[][] {{ADD_LAST, ADD_LAST, ADD_LAST}, {a, b, c}};
            case 2:
                return new int[][] {{ADD_LAST, ADD_LAST, ADD_LAST, REMOVE}, {a, b, c, a}};
            case 3:
                return new int[][] {{ADD_LAST, ADD_LAST, ADD_LAST, REMOVE}, {a, b, c, c}};
            case 4:
                return new int[][] {{ADD_LAST, ADD_LAST, REMOVE}, {a, b, c}};
            case 5:
                return new int[][] {{ADD_LAST, REMOVE}, {a, a}};
            case 6:
                return new int[][] {{REMOVE, ADD_FIRST}, {b, a}};
            case 7:
                return new int[][] {{ADD_LAST, ADD_LAST, ADD_LAST, REMOVE}, {a, b, a, a}};
            case 8:
                return new int[][] {{ADD_LAST, ADD_LAST, ADD_LAST, ADD_LAST, REMOVE}, {a, b, b, b, b}};
            default: {
                int[] ops = new int[MOST_OPS];
                int[] values = new int[MOST_OPS];
                for (int i = 0; i < MOST_OPS; i++) {
                    ops[i] = rng.nextInt(ADD_FIRST, REMOVE + 1);
                    values[i] = rng.nextInt(1, 10);
                }
                return new int[][] {ops, values};
            }
        }
    }

    /** The values and, in a one-element array, the target of a find case. */
    private static int[][] findData(CaseRng rng, int round) {
        int[] pick = rng.shuffle(digits());
        switch (round) {
            case 0: {
                int[] values = Arrays.copyOf(pick, rng.nextInt(2, 7));
                return new int[][] {values, {values[0]}};
            }
            case 1: {
                int[] values = Arrays.copyOf(pick, rng.nextInt(2, 7));
                return new int[][] {values, {values[values.length - 1]}};
            }
            case 2: {
                int length = rng.nextInt(1, 7);
                return new int[][] {Arrays.copyOf(pick, length), {pick[length]}};
            }
            case 3:
                return new int[][] {new int[0], {pick[0]}};
            case 4: {
                int length = rng.nextInt(3, 8);
                int[] values = Arrays.copyOf(pick, length);
                int first = rng.nextInt(length - 1);
                values[length - 1] = values[first];
                return new int[][] {values, {values[first]}};
            }
            default: {
                int[] values = new int[rng.nextInt(MOST_LIST + 1)];
                for (int i = 0; i < values.length; i++) {
                    values[i] = rng.nextInt(1, 10);
                }
                return new int[][] {values, {rng.nextInt(1, 10)}};
            }
        }
    }

    /** The chain after every operation, from its first node to its last. */
    private static int[] expectedChain(int[] ops, int[] values) {
        List<Integer> chain = new ArrayList<>();
        for (int i = 0; i < ops.length; i++) {
            switch (ops[i]) {
                case ADD_FIRST:
                    chain.add(0, values[i]);
                    break;
                case ADD_LAST:
                    chain.add(values[i]);
                    break;
                default: {
                    int at = chain.indexOf(values[i]);
                    if (at >= 0) {
                        chain.remove(at);
                    }
                    break;
                }
            }
        }
        int[] out = new int[chain.size()];
        for (int i = 0; i < out.length; i++) {
            out[i] = chain.get(i);
        }
        return out;
    }

    /** The position of the first node holding target, or -1. */
    private static int expectedIndex(int[] values, int target) {
        for (int i = 0; i < values.length; i++) {
            if (values[i] == target) {
                return i;
            }
        }
        return -1;
    }

    /** The shown test is the remove example of the task text: the chain 3, 5, 3 loses only its first 3. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] ops = {ADD_LAST, ADD_LAST, ADD_LAST, REMOVE};
        int[] values = {3, 5, 3, 3};
        return new Case("the operations " + Values.list(ops) + " (1 addFirst, 2 addLast, 3 remove) with the values "
                + Values.list(values), Plot.of(1, 1), Call.method(BUILD, Call.of(ops), Call.of(values)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("chain-right", "Wrong chain", ChainOfCratesChecks::chainRight),
                new Check("index-right", "Wrong position", ChainOfCratesChecks::indexRight));
    }

    /** build returns the chain's values from first node to last; a find case passes here. */
    private static void chainRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(BUILD)) {
            result.pass();
            return;
        }
        if (!state.returned()) {
            result.fail("your Chain code stopped with an error before the chain could be read");
            return;
        }
        int[] want = expectedChain(state.call().args().get(0).intArray(), state.call().args().get(1).intArray());
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your build method returned null; it should return the chain's values as an array");
            return;
        }
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your build method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": the chain should read like this from its first node to its last");
    }

    /** find returns the position of the first node holding the target, or -1; a build case passes here. */
    private static void indexRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(FIND)) {
            result.pass();
            return;
        }
        if (!state.returned()) {
            result.fail("your Chain code stopped with an error before the position could be read");
            return;
        }
        int target = state.call().args().get(1).intValue();
        int want = expectedIndex(state.call().args().get(0).intArray(), target);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your find method returned " + got + "; the right answer is " + want + ": "
                + (want < 0 ? "no node holds " + target + ", so indexOf returns -1"
                        : "the first node holding " + target + " is at position " + want + ", counting from 0"));
    }
}
