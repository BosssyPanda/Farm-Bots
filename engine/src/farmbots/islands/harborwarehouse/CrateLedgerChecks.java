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
 * crate-ledger (Harbor Warehouse, IB B4.1.4 binary search trees): the player writes the class CrateTree
 * (insert, contains, remove over a root TreeNode; TreeNode and the driver Strategy are given and read-only).
 * The harness calls the driver's two methods (two HARNESS requiresMethod rules; wrapper none): {@code int[]
 * shape(int[] inserts, int[] removes)} inserts every value, removes every value, and returns the tree in
 * pre-order; {@code int[] lookups(int[] inserts, int[] queries)} inserts every value and returns 1 or 0 for each
 * query. This class builds its own tree with the same rules (equal inserts change nothing; a node with two
 * children takes the smallest value of its right subtree, which is then removed from that subtree) and reads it
 * in pre-order. Case i calls shape when i is even and lookups when it is odd, 12 cases each; each check judges
 * only its own method's cases.
 *
 * <p>Rounds (case index / 2), the same on every seed, with m a random value from 40 to 60. shape: round 0
 * inserts m, m - 20, m + 20; round 1 inserts m twice; round 2 removes a leaf; round 3 removes a node with one
 * child; round 4 removes the root, which has two children; round 5 removes a value that is not there; round 6
 * removes the only node (an empty array); round 7 inserts 10, 20, 30, 40 (a tree that leans right). lookups:
 * round 0 asks an empty tree; round 1 asks only values that are in the tree; round 2 only values that are not.
 * The other rounds are random.
 */
public final class CrateLedgerChecks implements ObjectiveChecks {
    private static final String SHAPE = "shape";
    private static final String LOOKUPS = "lookups";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(SHAPE, LOOKUPS);
    private static final int MOST_VALUE = 99;
    private static final int MOST_QUERIES = 6;

    /** One node of this class's own reference tree. */
    private static final class RefNode {
        private int value;
        private RefNode left;
        private RefNode right;

        private RefNode(int value) {
            this.value = value;
        }
    }

    private static int[] range(int first, int last) {
        int[] values = new int[last - first + 1];
        for (int i = 0; i < values.length; i++) {
            values[i] = first + i;
        }
        return values;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SHAPE)) {
            int[][] data = shapeData(rng, round);
            return new Case("the inserts " + Values.list(data[0]) + " and the removes " + Values.list(data[1]), Plot.of(1, 1),
                    Call.method(SHAPE, Call.of(data[0]), Call.of(data[1])));
        }
        int[][] data = lookupData(rng, round);
        return new Case("the inserts " + Values.list(data[0]) + " and the queries " + Values.list(data[1]), Plot.of(1, 1),
                Call.method(LOOKUPS, Call.of(data[0]), Call.of(data[1])));
    }

    /** The inserts and the removes of a shape case. */
    private static int[][] shapeData(CaseRng rng, int round) {
        int m = rng.nextInt(40, 61);
        switch (round) {
            case 0:
                return new int[][] {{m, m - 20, m + 20}, {}};
            case 1:
                return new int[][] {{m, m - 20, m}, {}};
            case 2:
                return new int[][] {{m, m - 20, m + 20, m - 30}, {m - 30}};
            case 3:
                return new int[][] {{m, m - 20, m + 20, m - 30}, {m - 20}};
            case 4:
                return new int[][] {{m, m - 20, m + 20, m + 10, m + 30}, {m}};
            case 5:
                return new int[][] {{m, m - 20, m + 20}, {m + 5}};
            case 6:
                return new int[][] {{m}, {m}};
            case 7:
                return new int[][] {{10, 20, 30, 40}, {}};
            default: {
                int[] pick = rng.shuffle(range(1, MOST_VALUE));
                int count = rng.nextInt(4, 11);
                int[] inserts = Arrays.copyOf(pick, count);
                int[] removes = new int[rng.nextInt(5)];
                for (int j = 0; j < removes.length; j++) {
                    removes[j] = rng.nextBoolean() ? inserts[rng.nextInt(count)] : pick[count + j];
                }
                return new int[][] {inserts, removes};
            }
        }
    }

    /** The inserts and the queries of a lookups case. */
    private static int[][] lookupData(CaseRng rng, int round) {
        int[] pick = rng.shuffle(range(1, MOST_VALUE));
        switch (round) {
            case 0:
                return new int[][] {{}, {rng.nextInt(1, MOST_VALUE + 1)}};
            case 1: {
                int count = rng.nextInt(3, 9);
                int[] inserts = Arrays.copyOf(pick, count);
                int[] queries = new int[rng.nextInt(1, MOST_QUERIES + 1)];
                for (int j = 0; j < queries.length; j++) {
                    queries[j] = inserts[rng.nextInt(count)];
                }
                return new int[][] {inserts, queries};
            }
            case 2: {
                int count = rng.nextInt(0, 9);
                int[] queries = new int[rng.nextInt(1, MOST_QUERIES + 1)];
                for (int j = 0; j < queries.length; j++) {
                    queries[j] = pick[count + j];
                }
                return new int[][] {Arrays.copyOf(pick, count), queries};
            }
            default: {
                int[] inserts = new int[rng.nextInt(11)];
                for (int j = 0; j < inserts.length; j++) {
                    inserts[j] = rng.nextInt(1, MOST_VALUE + 1);
                }
                int[] queries = new int[rng.nextInt(1, MOST_QUERIES + 1)];
                for (int j = 0; j < queries.length; j++) {
                    if (inserts.length > 0 && rng.nextBoolean()) {
                        queries[j] = inserts[rng.nextInt(inserts.length)];
                    } else {
                        queries[j] = rng.nextInt(1, MOST_VALUE + 1);
                    }
                }
                return new int[][] {inserts, queries};
            }
        }
    }

    private static RefNode insert(RefNode root, int value) {
        if (root == null) {
            return new RefNode(value);
        }
        if (value < root.value) {
            root.left = insert(root.left, value);
        } else if (value > root.value) {
            root.right = insert(root.right, value);
        }
        return root;
    }

    private static boolean contains(RefNode root, int value) {
        if (root == null) {
            return false;
        }
        if (value == root.value) {
            return true;
        }
        return value < root.value ? contains(root.left, value) : contains(root.right, value);
    }

    private static RefNode remove(RefNode root, int value) {
        if (root == null) {
            return null;
        }
        if (value < root.value) {
            root.left = remove(root.left, value);
            return root;
        }
        if (value > root.value) {
            root.right = remove(root.right, value);
            return root;
        }
        if (root.left == null) {
            return root.right;
        }
        if (root.right == null) {
            return root.left;
        }
        RefNode smallest = root.right;
        while (smallest.left != null) {
            smallest = smallest.left;
        }
        root.value = smallest.value;
        root.right = remove(root.right, smallest.value);
        return root;
    }

    private static void preOrder(RefNode node, List<Integer> out) {
        if (node == null) {
            return;
        }
        out.add(node.value);
        preOrder(node.left, out);
        preOrder(node.right, out);
    }

    /** The tree after the inserts and the removes, in pre-order. */
    private static int[] expectedShape(int[] inserts, int[] removes) {
        RefNode root = null;
        for (int value : inserts) {
            root = insert(root, value);
        }
        for (int value : removes) {
            root = remove(root, value);
        }
        List<Integer> order = new ArrayList<>();
        preOrder(root, order);
        int[] out = new int[order.size()];
        for (int i = 0; i < out.length; i++) {
            out[i] = order.get(i);
        }
        return out;
    }

    /** 1 for each query the tree of the inserts contains, else 0. */
    private static int[] expectedLookups(int[] inserts, int[] queries) {
        RefNode root = null;
        for (int value : inserts) {
            root = insert(root, value);
        }
        int[] out = new int[queries.length];
        for (int i = 0; i < queries.length; i++) {
            out[i] = contains(root, queries[i]) ? 1 : 0;
        }
        return out;
    }

    /** The shown test is the example of the task text: a small tree and 2 queries, one present and one absent, so contains is seen at work. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] inserts = {5, 2, 8};
        int[] queries = {2, 7};
        return new Case("the inserts " + Values.list(inserts) + " and the queries " + Values.list(queries), Plot.of(1, 1),
                Call.method(LOOKUPS, Call.of(inserts), Call.of(queries)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("shape-right", "Wrong tree", CrateLedgerChecks::shapeRight),
                new Check("lookups-right", "Wrong lookup", CrateLedgerChecks::lookupsRight));
    }

    /** shape returns the tree in pre-order after the inserts and the removes; a lookups case passes here. */
    private static void shapeRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(SHAPE)) {
            result.pass();
            return;
        }
        if (!state.returned()) {
            result.fail("your CrateTree code stopped with an error before the tree could be read");
            return;
        }
        int[] want = expectedShape(state.call().args().get(0).intArray(), state.call().args().get(1).intArray());
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your shape method returned null; it should return the tree's values in pre-order");
            return;
        }
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your shape method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": read the tree in pre-order, which is a node, then its left subtree, then its right subtree");
    }

    /** lookups returns 1 for each query the tree contains and 0 for the rest; a shape case passes here. */
    private static void lookupsRight(CaseState state, CheckResult result) {
        if (!state.call().name().equals(LOOKUPS)) {
            result.pass();
            return;
        }
        if (!state.returned()) {
            result.fail("your CrateTree code stopped with an error before the lookups could be read");
            return;
        }
        int[] queries = state.call().args().get(1).intArray();
        int[] want = expectedLookups(state.call().args().get(0).intArray(), queries);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your lookups method returned null; it should return one answer for each query");
            return;
        }
        if (got.length != want.length) {
            result.fail("your lookups method returned " + Values.count(got.length, "answer", "answers") + "; the right number is "
                    + want.length + ", one for each query");
            return;
        }
        for (int i = 0; i < want.length; i++) {
            if (got[i] != want[i]) {
                result.fail("your lookups method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                        + ": the value " + queries[i] + " is " + (want[i] == 1 ? "in the tree, so its answer is 1"
                                : "not in the tree, so its answer is 0"));
                return;
            }
        }
        result.pass();
    }
}
