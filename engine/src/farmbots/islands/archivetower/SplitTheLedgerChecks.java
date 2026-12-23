package farmbots.islands.archivetower;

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
 * split-the-ledger (Archive Tower, IB A3.4.4 distributed databases): a ledger spread over nodes. The player writes
 * {@code int nodeFor(int key, int nodes)} (key % nodes), {@code int copyNode(int key, int nodes)} (the next node, 0 after
 * the last), {@code boolean transfer(int[] balance, int from, int to, int amount)} (all or nothing: false and no change
 * when balance[from] holds less than amount) and {@code int globalTotal(int[][] node)} (the sum of every node's values).
 * The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 4) and each check judges only its
 * own method's cases. Transfer round 2 always asks for exactly what the account holds (the edge of the rule: it must go
 * through and leave 0), and from and to are 2 different accounts.
 *
 * <p>Rounds (case index / 4), the same shape on every seed: copyNode round 0 asks for the key that lives on the last node
 * (the copy wraps to 0); transfer round 0 has enough money, round 1 too little and round 2 exactly the balance; globalTotal round 0 has an empty node.
 * The other rounds are random.
 */
public final class SplitTheLedgerChecks implements ObjectiveChecks {
    private static final String NODE_FOR = "nodeFor";
    private static final String COPY_NODE = "copyNode";
    private static final String TRANSFER = "transfer";
    private static final String TOTAL = "globalTotal";
    /** Case i calls METHODS.get(i % 4). */
    private static final List<String> METHODS = List.of(NODE_FOR, COPY_NODE, TRANSFER, TOTAL);
    private static final int ENOUGH_ROUND = 0;
    private static final int TOO_LITTLE_ROUND = 1;
    private static final int EDGE_ROUND = 2;

    private static int nodeOf(int key, int nodes) {
        return key % nodes;
    }

    private static int copyOf(int key, int nodes) {
        return (nodeOf(key, nodes) + 1) % nodes;
    }

    private static int totalOf(int[][] node) {
        int total = 0;
        for (int[] part : node) {
            for (int value : part) {
                total += value;
            }
        }
        return total;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(NODE_FOR)) {
            int nodes = rng.nextInt(2, 7);
            int key = round == 0 ? rng.nextInt(0, nodes) : rng.nextInt(0, 60);
            return new Case("the key " + key + " and " + nodes + " nodes", Plot.of(1, 1), Call.method(NODE_FOR, Call.of(key), Call.of(nodes)));
        }
        if (method.equals(COPY_NODE)) {
            int nodes = rng.nextInt(2, 7);
            int key = round == 0 ? nodes * rng.nextInt(1, 6) - 1 : rng.nextInt(0, 60);
            return new Case("the key " + key + " and " + nodes + " nodes", Plot.of(1, 1), Call.method(COPY_NODE, Call.of(key), Call.of(nodes)));
        }
        if (method.equals(TRANSFER)) {
            int size = rng.nextInt(3, 6);
            int[] balance = new int[size];
            for (int i = 0; i < size; i++) {
                balance[i] = rng.nextInt(5, 40);
            }
            int from = rng.nextInt(size);
            int to = (from + rng.nextInt(1, size)) % size;
            boolean enough = round == ENOUGH_ROUND || round == EDGE_ROUND || (round != TOO_LITTLE_ROUND && rng.nextBoolean());
            int amount = round == EDGE_ROUND ? balance[from] : enough ? rng.nextInt(1, balance[from]) : balance[from] + rng.nextInt(1, 15);
            return new Case("the balances " + Values.list(balance) + ", from " + from + ", to " + to + " and the amount " + amount, Plot.of(1, 1),
                    Call.method(TRANSFER, Call.of(balance), Call.of(from), Call.of(to), Call.of(amount)));
        }
        int nodes = rng.nextInt(2, 5);
        int[][] node = new int[nodes][];
        for (int n = 0; n < nodes; n++) {
            int length = round == 0 && n == 0 ? 0 : rng.nextInt(0, 5);
            node[n] = new int[length];
            for (int i = 0; i < length; i++) {
                node[n][i] = rng.nextInt(1, 30);
            }
        }
        if (totalOf(node) == 0) {
            node[nodes - 1] = new int[] {rng.nextInt(1, 30)};
        }
        return new Case("the nodes " + Values.grid(node), Plot.of(1, 1), Call.method(TOTAL, Call.of(node)));
    }

    /** run.call.expected: the right node, boolean or total; null for transfer's balances (the board shows the answer only). */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(NODE_FOR)) {
            return nodeOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue());
        }
        if (method.equals(COPY_NODE)) {
            return copyOf(kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue());
        }
        if (method.equals(TRANSFER)) {
            return kase.call().args().get(0).intArray()[kase.call().args().get(1).intValue()] >= kase.call().args().get(3).intValue();
        }
        if (method.equals(TOTAL)) {
            return totalOf(kase.call().args().get(0).intGrid());
        }
        return null;
    }

    /** The shown test: the starter's own example, key 7 on 3 nodes lives on node 1 (7 % 3). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int key = 7;
        int nodes = 3;
        return new Case("the key " + key + " and " + nodes + " nodes", Plot.of(1, 1), Call.method(NODE_FOR, Call.of(key), Call.of(nodes)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("node-right", "Wrong node", (state, result) -> judgeNumber(state, result, NODE_FOR)),
                new Check("copy-right", "Wrong copy node", (state, result) -> judgeNumber(state, result, COPY_NODE)),
                new Check("transfer-right", "Wrong transfer", SplitTheLedgerChecks::judgeTransfer),
                new Check("total-right", "Wrong global total", (state, result) -> judgeNumber(state, result, TOTAL)));
    }

    private static void judgeNumber(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want;
        String working;
        if (method.equals(TOTAL)) {
            int[][] node = state.call().args().get(0).intGrid();
            want = totalOf(node);
            working = "add the values of all " + node.length + " nodes, even a node with no values";
        } else {
            int key = state.call().args().get(0).intValue();
            int nodes = state.call().args().get(1).intValue();
            want = method.equals(NODE_FOR) ? nodeOf(key, nodes) : copyOf(key, nodes);
            working = method.equals(NODE_FOR) ? "the remainder of " + key + " divided by " + nodes
                    : "the copy is on the node after node " + nodeOf(key, nodes) + ", and after the last node it is node 0";
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }

    private static void judgeTransfer(CaseState state, CheckResult result) {
        if (!state.call().name().equals(TRANSFER)) {
            result.pass();
            return;
        }
        int[] before = state.call().args().get(0).intArray();
        int from = state.call().args().get(1).intValue();
        int to = state.call().args().get(2).intValue();
        int amount = state.call().args().get(3).intValue();
        boolean enough = before[from] >= amount;
        int[] want = before.clone();
        if (enough) {
            want[from] -= amount;
            want[to] += amount;
        }
        boolean got = state.returnedBoolean();
        int[] after = state.argumentIntArray(0);
        if (got != enough) {
            result.fail("your transfer method returned " + got + "; account " + from + " holds " + before[from] + " and the amount is " + amount
                    + ", so the right answer is " + enough + (enough ? "" : ": it must refuse"));
            return;
        }
        if (!Arrays.equals(after, want)) {
            result.fail("your transfer method left the balances " + Values.list(after) + "; the right answer is " + Values.list(want)
                    + (enough ? ": take the amount from account " + from + " and add it to account " + to : ": a refused transfer changes nothing"));
            return;
        }
        result.pass();
    }
}
