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
 * packet-path (Hedge Maze, IB A2.1.3 network devices): the player writes {@code int layerOf(int device)} (devices 1 to
 * 7: modem, card, switch, access point, router, hardware firewall, gateway; layers 1 network interface, 2 internet,
 * 3 transport, 4 application), {@code int switchPort(int[] table, int address)} (the port whose entry is the address,
 * else -1) and {@code boolean firewallAllows(int[] blocked, int port)} (false when the port is on the blocked list).
 * The harness calls each method itself (wrapper none): case i calls METHODS.get(i % 3) and each check judges only its
 * own method's cases. Tables and blocked lists hold distinct values. Rounds (case index / 3): 0 finds the first entry,
 * 1 the last, 2 misses; later rounds are random.
 */
public final class PacketPathChecks implements ObjectiveChecks {
    private static final String LAYER = "layerOf";
    private static final String SWITCH = "switchPort";
    private static final String FIREWALL = "firewallAllows";
    private static final List<String> METHODS = List.of(LAYER, SWITCH, FIREWALL);
    private static final List<Integer> LAYERS = List.of(1, 1, 1, 1, 2, 3, 4);
    private static final List<Integer> PORTS = List.of(21, 22, 25, 53, 80, 110, 143, 443, 993, 3389);

    private static int[] distinct(CaseRng rng, int[] pool, int count) {
        int[] shuffled = rng.shuffle(pool.clone());
        int[] out = new int[count];
        System.arraycopy(shuffled, 0, out, 0, count);
        return out;
    }

    /** 1..30 as a pool of addresses. */
    private static int[] addresses() {
        int[] pool = new int[30];
        for (int i = 0; i < pool.length; i++) {
            pool[i] = i + 1;
        }
        return pool;
    }

    /** The list and the value to look for: round 0 the first entry, 1 the last, 2 a missing value, then a coin. */
    private static int pick(CaseRng rng, int round, int[] list, int[] pool) {
        boolean hit = round < 2 || (round > 2 && rng.nextBoolean());
        if (hit) {
            return round == 0 ? list[0] : round == 1 ? list[list.length - 1] : list[rng.nextInt(list.length)];
        }
        for (int value : pool) {
            boolean taken = false;
            for (int entry : list) {
                taken = taken || entry == value;
            }
            if (!taken) {
                return value;
            }
        }
        throw new IllegalStateException("no value left to miss");
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(LAYER)) {
            int device = round < LAYERS.size() ? 1 + (round * 3) % LAYERS.size() : rng.nextInt(1, LAYERS.size() + 1);
            return new Case("device " + device, Plot.of(1, 1), Call.method(LAYER, Call.of(device)));
        }
        if (method.equals(SWITCH)) {
            int[] pool = addresses();
            int[] table = distinct(rng, pool, rng.nextInt(3, 7));
            int address = pick(rng, round, table, rng.shuffle(pool.clone()));
            return new Case("the table " + Values.list(table) + " and the address " + address, Plot.of(1, 1),
                    Call.method(SWITCH, Call.of(table), Call.of(address)));
        }
        int[] ports = PORTS.stream().mapToInt(Integer::intValue).toArray();
        int[] blocked = distinct(rng, ports, rng.nextInt(2, 6));
        int port = pick(rng, round, blocked, rng.shuffle(ports.clone()));
        return new Case("the blocked ports " + Values.list(blocked) + " and the port " + port, Plot.of(1, 1),
                Call.method(FIREWALL, Call.of(blocked), Call.of(port)));
    }

    private static int portOf(int[] table, int address) {
        for (int i = 0; i < table.length; i++) {
            if (table[i] == address) {
                return i;
            }
        }
        return -1;
    }

    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(LAYER)) {
            return LAYERS.get(kase.call().args().get(0).intValue() - 1);
        }
        int[] list = kase.call().args().get(0).intArray();
        int value = kase.call().args().get(1).intValue();
        return method.equals(SWITCH) ? (Object) portOf(list, value) : (Object) (portOf(list, value) < 0);
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("layer-right", "Wrong layer", (state, result) -> judgeLayer(state, result)),
                new Check("port-right", "Wrong port", (state, result) -> judgePort(state, result)),
                new Check("firewall-right", "Wrong firewall answer", (state, result) -> judgeFirewall(state, result)));
    }

    private static void judgeLayer(CaseState state, CheckResult result) {
        if (!state.call().name().equals(LAYER)) {
            result.pass();
            return;
        }
        int device = state.call().args().get(0).intValue();
        int want = LAYERS.get(device - 1);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your layerOf method returned " + state.returnedInt() + " for device " + device + "; the right answer is " + want
                + ": devices 1 to 4 work on layer 1, the router (5) on layer 2, the hardware firewall (6) on layer 3 and the gateway (7) on layer 4");
    }

    private static void judgePort(CaseState state, CheckResult result) {
        if (!state.call().name().equals(SWITCH)) {
            result.pass();
            return;
        }
        int[] table = state.call().args().get(0).intArray();
        int address = state.call().args().get(1).intValue();
        int want = portOf(table, address);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your switchPort method returned " + state.returnedInt() + " for the table " + Values.list(table) + " and the address " + address
                + "; the right answer is " + want + (want < 0 ? ": the address is not in the table, so the answer is -1" : ": the address is on port " + want + ", and ports count from 0"));
    }

    private static void judgeFirewall(CaseState state, CheckResult result) {
        if (!state.call().name().equals(FIREWALL)) {
            result.pass();
            return;
        }
        int[] blocked = state.call().args().get(0).intArray();
        int port = state.call().args().get(1).intValue();
        boolean want = portOf(blocked, port) < 0;
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        result.fail("your firewallAllows method returned " + !want + " for the blocked ports " + Values.list(blocked) + " and the port " + port
                + "; the right answer is " + want + ": a port on the blocked list is not allowed, and every other port is");
    }
}
