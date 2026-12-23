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
import java.util.Arrays;
import java.util.List;

/**
 * route-planner (Hedge Maze, IB A2.3.4 static and dynamic routing): the harness calls four methods itself (wrapper
 * none). {@code int staticCost(int[] costs, int fixed, int[] up)}: the cost of the fixed route, or -1 when it is down.
 * {@code int dynamicCost(int[] costs, int[] up)}: the lowest cost among the routes that work, or -1. {@code int
 * routersInformed(int[] hops, int rounds)}: convergence, the routers whose distance is at most the rounds. {@code int
 * entriesToSet(int routers)}: routers * (routers - 1). Case i calls METHODS.get(i % 4) and each check judges only its
 * own method's cases.
 *
 * <p>Rounds (case index / 4), the same shape on every seed: round 0 gives a fixed route that works and a network where
 * every route works; round 1 gives a fixed route that is down and a network where the cheapest route is down (a
 * different route must win); round 2 gives a fixed route that works but is not the cheapest and a network where no
 * route works. For routersInformed round 0 gives 0 rounds, round 1 enough rounds for everybody and round 2 a number
 * in between. For entriesToSet the rounds give 2, 12 and 5 routers. The other rounds are random.
 */
public final class RoutePlannerChecks implements ObjectiveChecks {
    private static final String STATIC = "staticCost";
    private static final String DYNAMIC = "dynamicCost";
    private static final String INFORMED = "routersInformed";
    private static final String ENTRIES = "entriesToSet";
    private static final List<String> METHODS = List.of(STATIC, DYNAMIC, INFORMED, ENTRIES);
    private static final int WORKS_ROUND = 0;
    private static final int DOWN_ROUND = 1;
    private static final int LATE_ROUND = 2;
    private static final int MAX_HOPS = 6;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(ENTRIES)) {
            int routers;
            if (round == WORKS_ROUND) {
                routers = 2;
            } else if (round == DOWN_ROUND) {
                routers = 12;
            } else if (round == LATE_ROUND) {
                routers = 5;
            } else {
                routers = rng.nextInt(2, 13);
            }
            return new Case(routers + " routers", Plot.of(1, 1), Call.method(ENTRIES, Call.of(routers)));
        }
        if (method.equals(INFORMED)) {
            int size = rng.nextInt(4, 9);
            int[] hops = new int[size];
            for (int r = 0; r < size; r++) {
                hops[r] = rng.nextInt(0, MAX_HOPS + 1);
            }
            hops[0] = 0;
            int rounds;
            if (round == WORKS_ROUND) {
                rounds = 0;
            } else if (round == DOWN_ROUND) {
                rounds = MAX_HOPS;
            } else if (round == LATE_ROUND) {
                rounds = 3;
                hops[size - 1] = 3;
            } else {
                rounds = rng.nextInt(0, MAX_HOPS + 1);
            }
            return new Case("the hops " + Values.list(hops) + " after " + rounds + " rounds", Plot.of(1, 1), Call.method(INFORMED, Call.of(hops), Call.of(rounds)));
        }
        return routeCase(rng, method, round);
    }

    private static Case routeCase(CaseRng rng, String method, int round) {
        int size = rng.nextInt(2, 7);
        int[] costs = new int[size];
        int[] up = new int[size];
        for (int r = 0; r < size; r++) {
            costs[r] = rng.nextInt(1, 21);
            up[r] = rng.nextInt(2);
        }
        int cheapest = cheapestOf(costs);
        int fixed = rng.nextInt(size);
        boolean isStatic = method.equals(STATIC);
        if (round == WORKS_ROUND) {
            Arrays.fill(up, 1);
        } else if (round == DOWN_ROUND) {
            if (isStatic) {
                up[fixed] = 0;
            } else {
                Arrays.fill(up, 1);
                up[cheapest] = 0;
            }
        } else if (round == LATE_ROUND) {
            if (isStatic) {
                fixed = (cheapest + 1) % size;
                up[fixed] = 1;
            } else {
                Arrays.fill(up, 0);
            }
        }
        if (isStatic) {
            return new Case("the costs " + Values.list(costs) + ", up " + Values.list(up) + " and fixed route " + fixed, Plot.of(1, 1), Call.method(STATIC, Call.of(costs), Call.of(fixed), Call.of(up)));
        }
        return new Case("the costs " + Values.list(costs) + " and up " + Values.list(up), Plot.of(1, 1), Call.method(DYNAMIC, Call.of(costs), Call.of(up)));
    }

    private static int cheapestOf(int[] costs) {
        int best = 0;
        for (int r = 1; r < costs.length; r++) {
            if (costs[r] < costs[best]) {
                best = r;
            }
        }
        return best;
    }

    private static int staticCost(int[] costs, int fixed, int[] up) {
        return up[fixed] == 1 ? costs[fixed] : -1;
    }

    private static int dynamicCost(int[] costs, int[] up) {
        int best = -1;
        for (int r = 0; r < costs.length; r++) {
            if (up[r] == 1 && (best == -1 || costs[r] < best)) {
                best = costs[r];
            }
        }
        return best;
    }

    private static int informed(int[] hops, int rounds) {
        int total = 0;
        for (int value : hops) {
            if (value <= rounds) {
                total++;
            }
        }
        return total;
    }

    private static int answer(String method, List<Call.Arg> args) {
        if (method.equals(STATIC)) {
            return staticCost(args.get(0).intArray(), args.get(1).intValue(), args.get(2).intArray());
        }
        if (method.equals(DYNAMIC)) {
            return dynamicCost(args.get(0).intArray(), args.get(1).intArray());
        }
        if (method.equals(INFORMED)) {
            return informed(args.get(0).intArray(), args.get(1).intValue());
        }
        int routers = args.get(0).intValue();
        return routers * (routers - 1);
    }

    @Override
    public Object expected(Case kase) {
        return answer(kase.call().name(), kase.call().args());
    }

    /** Shows route 2 of the costs {7, 4, 9, 6} with route 1 down: the static router uses a working route and pays 9. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] costs = {7, 4, 9, 6};
        int[] up = {1, 0, 1, 1};
        int fixed = 2;
        return new Case("the costs " + Values.list(costs) + ", up " + Values.list(up) + " and fixed route " + fixed, Plot.of(1, 1), Call.method("staticCost", Call.of(costs), Call.of(fixed), Call.of(up)));
    }

    @Override
    public List<Check> checks() {
        return List.of(
                new Check("static-right", "Wrong cost for static routing", (state, result) -> judge(state, result, STATIC)),
                new Check("dynamic-right", "Wrong cost for dynamic routing", (state, result) -> judge(state, result, DYNAMIC)),
                new Check("informed-right", "Wrong number of informed routers", (state, result) -> judge(state, result, INFORMED)),
                new Check("entries-right", "Wrong number of entries", (state, result) -> judge(state, result, ENTRIES)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want = answer(method, state.call().args());
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String working;
        if (method.equals(STATIC)) {
            working = "a static router uses only the fixed route: its cost when it works, -1 when it is down, and never another route";
        } else if (method.equals(DYNAMIC)) {
            working = "a dynamic router skips the routes that are down and takes the lowest cost of the rest, or -1 when none works";
        } else if (method.equals(INFORMED)) {
            working = "a router knows after as many rounds as it has hops, so count the routers whose hops are at most the rounds";
        } else {
            working = "each of the " + state.call().args().get(0).intValue() + " routers needs an entry for each other router, so multiply by 1 less than the number of routers";
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
