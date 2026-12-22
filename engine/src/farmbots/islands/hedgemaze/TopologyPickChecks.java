package farmbots.islands.hedgemaze;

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
 * topology-pick (Hedge Maze, IB A2.2.1 network topologies): topology 1 is a star, 2 a mesh and 3 a hybrid of 2 stars
 * whose centres are linked; nodes is even, from 4 to 12. The player writes {@code int links(int topology, int nodes)},
 * {@code int nodesLeft(int topology, int nodes)} (the nodes that can still talk after the busiest device fails) and
 * {@code int bestFor(int nodes, int budget)} (the most reliable topology that needs at most budget links, mesh above
 * hybrid above star, or 0). The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 3) and
 * each check judges only its own method's cases. Rounds (case index / 3): links and nodesLeft give every topology
 * once; bestFor starts with a budget below the star's links, then a budget equal to the star's, the hybrid's and the
 * mesh's links. Later rounds are random.
 */
public final class TopologyPickChecks implements ObjectiveChecks {
    private static final String LINKS = "links";
    private static final String LEFT = "nodesLeft";
    private static final String BEST = "bestFor";
    private static final List<String> METHODS = List.of(LINKS, LEFT, BEST);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int nodes = 2 * rng.nextInt(2, 7);
        if (method.equals(BEST)) {
            int budget = round == 0 ? rng.nextInt(0, nodes) : round == 1 ? nodes : round == 2 ? nodes + 1 : round == 3 ? linksOf(2, nodes) : rng.nextInt(0, 81);
            return new Case(nodes + " nodes and the budget " + budget, Plot.of(1, 1), Call.method(BEST, Call.of(nodes), Call.of(budget)));
        }
        int topology = round < 3 ? 1 + round : rng.nextInt(1, 4);
        return new Case(nodes + " nodes in topology " + topology, Plot.of(1, 1), Call.method(method, Call.of(topology), Call.of(nodes)));
    }

    private static int linksOf(int topology, int nodes) {
        return topology == 1 ? nodes : topology == 2 ? nodes * (nodes - 1) / 2 : nodes + 1;
    }

    private static int leftOf(int topology, int nodes) {
        return topology == 1 ? 0 : topology == 2 ? nodes - 1 : nodes / 2;
    }

    private static int bestOf(int nodes, int budget) {
        int pick = 0;
        if (linksOf(1, nodes) <= budget) {
            pick = 1;
        }
        if (linksOf(3, nodes) <= budget) {
            pick = 3;
        }
        if (linksOf(2, nodes) <= budget) {
            pick = 2;
        }
        return pick;
    }

    private static int want(String method, int first, int second) {
        if (method.equals(LINKS)) {
            return linksOf(first, second);
        }
        return method.equals(LEFT) ? leftOf(first, second) : bestOf(first, second);
    }

    @Override
    public Object expected(Case kase) {
        return want(kase.call().name(), kase.call().args().get(0).intValue(), kase.call().args().get(1).intValue());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("links-right", "Wrong link count", (state, result) -> judge(state, result, LINKS)),
                new Check("left-right", "Wrong nodes left", (state, result) -> judge(state, result, LEFT)),
                new Check("best-right", "Wrong topology pick", (state, result) -> judge(state, result, BEST)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int first = state.call().args().get(0).intValue();
        int second = state.call().args().get(1).intValue();
        int want = want(method, first, second);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        String why;
        String shown;
        if (method.equals(LINKS)) {
            shown = "topology " + first + " and " + second + " nodes";
            why = "a star needs 1 link for each node, a mesh 1 link for each pair of nodes and a hybrid of 2 stars 1 link more than a star";
        } else if (method.equals(LEFT)) {
            shown = "topology " + first + " and " + second + " nodes";
            why = "the busiest device fails: the centre of a star leaves 0 nodes, a mesh loses 1 node, and a hybrid keeps the half behind the other centre";
        } else {
            shown = first + " nodes and the budget " + second;
            why = "a star needs " + linksOf(1, first) + " links, a hybrid " + linksOf(3, first) + " and a mesh " + linksOf(2, first)
                    + "; take the most reliable one that fits, mesh above hybrid above star, or 0";
        }
        result.fail("your " + method + " method returned " + state.returnedInt() + " for " + shown + "; the right answer is " + want + ": " + why);
    }
}
