package farmbots.islands.windmillworks;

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
 * port-guard (Windmill Works, IB A2.4.1 how well firewalls protect a network): a firewall checks the port of each
 * packet against a list. {@code int passBlacklist(int[] blocked, int[] ports)} counts the packets whose port is NOT
 * on the blocked list, {@code int passWhitelist(int[] allowed, int[] ports)} counts the packets whose port IS on the
 * allowed list and {@code int slipThrough(int[] blocked, int[] attacks)} counts the attack packets that a blacklist
 * does not stop (the limit of a blacklist). The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 3) and each check judges only its own method's cases. Ports are 0 to 9 and a list may be empty.
 *
 * <p>Rounds (case index / 3), the same shape on every seed. passBlacklist: an empty list (everything passes), every
 * packet on the list (nothing passes), then random. passWhitelist: an empty list (nothing passes), every packet on
 * the list (everything passes), then random. slipThrough: an empty list (every attack slips), every attack blocked
 * (none slips), a mix, then random.
 */
public final class PortGuardChecks implements ObjectiveChecks {
    private static final String BLACK = "passBlacklist";
    private static final String WHITE = "passWhitelist";
    private static final String SLIP = "slipThrough";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(BLACK, WHITE, SLIP);

    private static int[] randomPorts(CaseRng rng, int count) {
        int[] ports = new int[count];
        for (int i = 0; i < count; i++) {
            ports[i] = rng.nextInt(10);
        }
        return ports;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int[] list = randomPorts(rng, rng.nextInt(1, 5));
        int[] ports = randomPorts(rng, rng.nextInt(5, 11));
        if (round == 0) {
            list = new int[0];
        } else if (round == 1) {
            for (int i = 0; i < ports.length; i++) {
                ports[i] = list[rng.nextInt(list.length)];
            }
        } else if (round == 2 && method.equals(SLIP)) {
            for (int i = 0; i < ports.length; i += 2) {
                ports[i] = list[rng.nextInt(list.length)];
            }
        }
        String name = method.equals(WHITE) ? "allowed" : "blocked";
        String second = method.equals(SLIP) ? "the attacks" : "the ports";
        return new Case("the " + name + " list " + Values.list(list) + " and " + second + " " + Values.list(ports), Plot.of(1, 1), Call.method(method, Call.of(list), Call.of(ports)));
    }

    private static boolean listed(int[] list, int port) {
        for (int value : list) {
            if (value == port) {
                return true;
            }
        }
        return false;
    }

    private static int passOf(String method, int[] list, int[] ports) {
        int passed = 0;
        for (int port : ports) {
            boolean on = listed(list, port);
            if (method.equals(WHITE) ? on : !on) {
                passed++;
            }
        }
        return passed;
    }

    /** run.call.expected: the right count, as the checks compute it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        return passOf(method, kase.call().args().get(0).intArray(), kase.call().args().get(1).intArray());
    }

    /** Shows the example of the task: blocking ports 3 and 7 lets 2 of the 4 packets {5, 3, 8, 7} in. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] list = {3, 7};
        int[] ports = {5, 3, 8, 7};
        String label = "the blocked list " + Values.list(list) + " and the ports " + Values.list(ports);
        return new Case(label, Plot.of(1, 1), Call.method(BLACK, Call.of(list), Call.of(ports)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("black-right", "Wrong blacklist count", (state, result) -> judge(state, result, BLACK)),
                new Check("white-right", "Wrong whitelist count", (state, result) -> judge(state, result, WHITE)),
                new Check("slip-right", "Wrong number of attacks that slip through", (state, result) -> judge(state, result, SLIP)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int[] list = state.call().args().get(0).intArray();
        int[] ports = state.call().args().get(1).intArray();
        int want = passOf(method, list, ports);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String working = method.equals(WHITE)
                ? "a packet passes only when its port is on the list"
                : method.equals(BLACK) ? "a packet passes when its port is not on the list"
                : "an attack slips through when its port is not on the blocked list";
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
