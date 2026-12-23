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
 * share-the-load (Hedge Maze, IB A2.2.3 networking models compared): the harness calls three methods itself (wrapper
 * none). {@code int busiestLoad(int requests, int machines, boolean peerToPeer)}: machine 0 is the server, so the
 * client-server model gives it every request and the peer-to-peer model shares them, the busiest peer answering the
 * rounded-up share. {@code boolean stillWorks(int[] up, boolean peerToPeer)}: client-server works while machine 0 is
 * up, peer-to-peer while any machine is. {@code int loadGap(int requests, int machines)}: the server's load minus the
 * busiest peer's. Case i calls METHODS.get(i % 3) and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: round 0 is the client-server model (an exact share for
 * the load and gap, machine 0 down with another machine up for stillWorks); round 1 is the peer-to-peer model with
 * an exact share (machine 0 down with another machine up); round 2 is peer-to-peer with leftover requests (every
 * machine down). The other rounds are random.
 */
public final class ShareTheLoadChecks implements ObjectiveChecks {
    private static final String LOAD = "busiestLoad";
    private static final String WORKS = "stillWorks";
    private static final String GAP = "loadGap";
    private static final List<String> METHODS = List.of(LOAD, WORKS, GAP);
    private static final int CLIENT_SERVER_ROUND = 0;
    private static final int EXACT_ROUND = 1;
    private static final int LEFTOVER_ROUND = 2;

    private static int requestsFor(CaseRng rng, int round, int machines) {
        if (round == CLIENT_SERVER_ROUND || round == EXACT_ROUND) {
            return machines * rng.nextInt(3, 8);
        }
        if (round == LEFTOVER_ROUND) {
            return machines * rng.nextInt(3, 8) + rng.nextInt(1, machines);
        }
        return rng.nextInt(6, 41);
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int machines = rng.nextInt(2, 7);
        if (method.equals(WORKS)) {
            int size = rng.nextInt(3, 8);
            int[] up = new int[size];
            for (int m = 0; m < size; m++) {
                up[m] = rng.nextInt(2);
            }
            if (round == CLIENT_SERVER_ROUND || round == EXACT_ROUND) {
                up[0] = 0;
                up[1 + rng.nextInt(size - 1)] = 1;
            } else if (round == LEFTOVER_ROUND) {
                java.util.Arrays.fill(up, 0);
            }
            boolean peers = round == CLIENT_SERVER_ROUND ? false : round == EXACT_ROUND || round == LEFTOVER_ROUND ? true : rng.nextBoolean();
            String label = "the list up " + Values.list(up) + (peers ? " with peer-to-peer" : " with client-server");
            return new Case(label, Plot.of(1, 1), Call.method(WORKS, Call.of(up), Call.of(peers)));
        }
        int requests = requestsFor(rng, round, machines);
        if (method.equals(GAP)) {
            return new Case(requests + " requests and " + machines + " machines", Plot.of(1, 1), Call.method(GAP, Call.of(requests), Call.of(machines)));
        }
        boolean peers = round == CLIENT_SERVER_ROUND ? false : round == EXACT_ROUND || round == LEFTOVER_ROUND ? true : rng.nextBoolean();
        String label = requests + " requests and " + machines + " machines, " + (peers ? "peer-to-peer" : "client-server");
        return new Case(label, Plot.of(1, 1), Call.method(LOAD, Call.of(requests), Call.of(machines), Call.of(peers)));
    }

    private static int busiest(int requests, int machines, boolean peers) {
        if (!peers) {
            return requests;
        }
        return (requests + machines - 1) / machines;
    }

    private static boolean works(int[] up, boolean peers) {
        if (!peers) {
            return up[0] == 1;
        }
        for (int value : up) {
            if (value == 1) {
                return true;
            }
        }
        return false;
    }

    @Override
    public Object expected(Case kase) {
        List<Call.Arg> args = kase.call().args();
        String method = kase.call().name();
        if (method.equals(LOAD)) {
            return busiest(args.get(0).intValue(), args.get(1).intValue(), args.get(2).booleanValue());
        }
        if (method.equals(WORKS)) {
            return works(args.get(0).intArray(), args.get(1).booleanValue());
        }
        return busiest(args.get(0).intValue(), args.get(1).intValue(), false) - busiest(args.get(0).intValue(), args.get(1).intValue(), true);
    }

    /** Shows 10 requests on 4 peer-to-peer machines, the example in the starter comment: the busiest one answers 3. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int requests = 10;
        int machines = 4;
        return new Case(requests + " requests and " + machines + " machines, peer-to-peer", Plot.of(1, 1), Call.method("busiestLoad", Call.of(requests), Call.of(machines), Call.of(true)));
    }

    @Override
    public List<Check> checks() {
        return List.of(
                new Check("load-right", "Wrong busiest load", (state, result) -> judgeNumber(state, result, LOAD)),
                new Check("works-right", "Wrong answer about the failure", ShareTheLoadChecks::judgeWorks),
                new Check("gap-right", "Wrong load gap", (state, result) -> judgeNumber(state, result, GAP)));
    }

    private static void judgeNumber(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        List<Call.Arg> args = state.call().args();
        int want;
        String working;
        if (method.equals(LOAD)) {
            want = busiest(args.get(0).intValue(), args.get(1).intValue(), args.get(2).booleanValue());
            working = args.get(2).booleanValue()
                    ? "the peers share the requests, and when some are left over, the busiest peer answers 1 more than requests / machines"
                    : "in a client-server model machine 0, the server, answers every request";
        } else {
            want = busiest(args.get(0).intValue(), args.get(1).intValue(), false) - busiest(args.get(0).intValue(), args.get(1).intValue(), true);
            working = "the server's load is " + busiest(args.get(0).intValue(), args.get(1).intValue(), false) + " and the busiest peer's is "
                    + busiest(args.get(0).intValue(), args.get(1).intValue(), true) + ", so subtract the peer load from the server load";
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }

    private static void judgeWorks(CaseState state, CheckResult result) {
        if (!state.call().name().equals(WORKS)) {
            result.pass();
            return;
        }
        int[] up = state.call().args().get(0).intArray();
        boolean peers = state.call().args().get(1).booleanValue();
        boolean want = works(up, peers);
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        result.fail("your stillWorks method returned " + !want + "; the right answer is " + want + ": "
                + (peers ? "a peer-to-peer service works while at least 1 machine is up" : "a client-server service works only while machine 0, the server, is up"));
    }
}
