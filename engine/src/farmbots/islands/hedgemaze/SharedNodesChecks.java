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
 * shared-nodes (Hedge Maze, IB A2.1.2 modern digital infrastructures): up[i] is 1 when node i works and 0 when it
 * is down. The player writes {@code boolean centralWorks(int[] up)} (a central system needs node 0),
 * {@code boolean distributedWorks(int[] up)} (a distributed system needs any node) and
 * {@code int requestsHandled(int[] up, int perNode)} (each working node takes perNode requests). The harness
 * calls each method itself (wrapper none): case i calls METHODS.get(i % 3) and each check judges only its own
 * method's cases. Rounds (case index / 3): 0 loses node 0 only, 1 loses every node, 2 keeps node 0 alone, 3 keeps
 * every node; later rounds are random.
 */
public final class SharedNodesChecks implements ObjectiveChecks {
    private static final String CENTRAL = "centralWorks";
    private static final String DISTRIBUTED = "distributedWorks";
    private static final String HANDLED = "requestsHandled";
    private static final List<String> METHODS = List.of(CENTRAL, DISTRIBUTED, HANDLED);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int[] up = new int[rng.nextInt(4, 9)];
        for (int i = 0; i < up.length; i++) {
            up[i] = round == 0 ? (i == 0 ? 0 : 1) : round == 1 ? 0 : round == 2 ? (i == 0 ? 1 : 0) : round == 3 ? 1 : rng.nextInt(2);
        }
        String label = "the nodes " + Values.list(up);
        if (method.equals(HANDLED)) {
            int perNode = 5 * rng.nextInt(2, 11);
            return new Case(label + " and " + perNode + " requests for each node", Plot.of(1, 1), Call.method(HANDLED, Call.of(up), Call.of(perNode)));
        }
        return new Case(label, Plot.of(1, 1), Call.method(method, Call.of(up)));
    }

    private static int working(int[] up) {
        int total = 0;
        for (int node : up) {
            total += node;
        }
        return total;
    }

    @Override
    public Object expected(Case kase) {
        int[] up = kase.call().args().get(0).intArray();
        String method = kase.call().name();
        if (method.equals(CENTRAL)) {
            return up[0] == 1;
        }
        if (method.equals(DISTRIBUTED)) {
            return working(up) > 0;
        }
        return working(up) * kase.call().args().get(1).intValue();
    }

    /** Shows the nodes {1, 0, 1}, the example in the starter comment: node 0 works, so the central system works. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] up = {1, 0, 1};
        return new Case("the nodes " + Values.list(up), Plot.of(1, 1), Call.method("centralWorks", Call.of(up)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("central-right", "Wrong central answer", (state, result) -> judgeFlag(state, result, CENTRAL)),
                new Check("distributed-right", "Wrong distributed answer", (state, result) -> judgeFlag(state, result, DISTRIBUTED)),
                new Check("handled-right", "Wrong request count", (state, result) -> judgeHandled(state, result)));
    }

    private static void judgeFlag(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int[] up = state.call().args().get(0).intArray();
        boolean want = method.equals(CENTRAL) ? up[0] == 1 : working(up) > 0;
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        String why = method.equals(CENTRAL) ? "a central system needs node 0, and node 0 is " + (up[0] == 1 ? "up" : "down")
                : "a distributed system works while at least 1 node is up, and " + working(up) + " are up";
        result.fail("your " + method + " method returned " + !want + "; the right answer is " + want + ": " + why);
    }

    private static void judgeHandled(CaseState state, CheckResult result) {
        if (!state.call().name().equals(HANDLED)) {
            result.pass();
            return;
        }
        int[] up = state.call().args().get(0).intArray();
        int perNode = state.call().args().get(1).intValue();
        int want = working(up) * perNode;
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your requestsHandled method returned " + state.returnedInt()
                + "; the right answer is " + want + ": " + working(up) + " nodes are up, and only a working node handles requests");
    }
}
