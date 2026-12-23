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
 * server-desk (Hedge Maze, IB A2.2.2 what servers do): the harness calls three methods itself (wrapper none).
 * {@code int lookup(int[] names, int[] addresses, int name)} acts as a domain name server: the address that belongs
 * to the name, or -1 when it is not listed. {@code int leaseAddress(int[] taken)} acts as a DHCP server: the lowest
 * address whose entry is 0, or -1 when all are in use. {@code int serversNeeded(int requests, int capacity, int
 * spares)} is scalability and reliability: the servers the requests fill, rounded up, plus the spares. Case i calls
 * METHODS.get(i % 3) and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: round 0 asks for the first name, has the first address
 * free and gives an exact multiple of the capacity; round 1 asks for the last name, has only the last address free
 * and gives fewer requests than the capacity; round 2 asks for an unlisted name, has no free address and gives 1
 * request more than a multiple. The other rounds are random.
 */
public final class ServerDeskChecks implements ObjectiveChecks {
    private static final String LOOKUP = "lookup";
    private static final String LEASE = "leaseAddress";
    private static final String SERVERS = "serversNeeded";
    private static final List<String> METHODS = List.of(LOOKUP, LEASE, SERVERS);
    private static final int NOTHING = -1;
    private static final int FIRST_ROUND = 0;
    private static final int LAST_ROUND = 1;
    private static final int NONE_ROUND = 2;
    private static final int NAME_POOL = 20;
    private static final int ADDRESS_BASE = 40;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(LOOKUP)) {
            return lookupCase(rng, round);
        }
        if (method.equals(LEASE)) {
            return leaseCase(rng, round);
        }
        return serversCase(rng, round);
    }

    private static int[] pool(CaseRng rng, int base) {
        int[] values = new int[NAME_POOL];
        for (int i = 0; i < values.length; i++) {
            values[i] = base + i;
        }
        return rng.shuffle(values);
    }

    private static Case lookupCase(CaseRng rng, int round) {
        int size = rng.nextInt(3, 7);
        int[] names = new int[size];
        int[] addresses = new int[size];
        int[] namePool = pool(rng, 0);
        int[] addressPool = pool(rng, ADDRESS_BASE);
        for (int i = 0; i < size; i++) {
            names[i] = namePool[i];
            addresses[i] = addressPool[i];
        }
        int asked;
        if (round == FIRST_ROUND) {
            asked = names[0];
        } else if (round == LAST_ROUND) {
            asked = names[size - 1];
        } else if (round == NONE_ROUND) {
            asked = namePool[size];
        } else if (rng.nextInt(4) == 0) {
            asked = namePool[size + rng.nextInt(NAME_POOL - size)];
        } else {
            asked = names[rng.nextInt(size)];
        }
        String label = "the names " + Values.list(names) + " with addresses " + Values.list(addresses) + " and the asked name " + asked;
        return new Case(label, Plot.of(1, 1), Call.method(LOOKUP, Call.of(names), Call.of(addresses), Call.of(asked)));
    }

    private static Case leaseCase(CaseRng rng, int round) {
        int size = rng.nextInt(4, 9);
        int[] taken = new int[size];
        for (int a = 0; a < size; a++) {
            taken[a] = rng.nextInt(2);
        }
        if (round == FIRST_ROUND) {
            taken[0] = 0;
        } else if (round == LAST_ROUND) {
            java.util.Arrays.fill(taken, 1);
            taken[size - 1] = 0;
        } else if (round == NONE_ROUND) {
            java.util.Arrays.fill(taken, 1);
        }
        return new Case("the list taken " + Values.list(taken), Plot.of(1, 1), Call.method(LEASE, Call.of(taken)));
    }

    private static Case serversCase(CaseRng rng, int round) {
        int capacity = rng.nextInt(2, 9);
        int spares = rng.nextInt(0, 3);
        int requests;
        if (round == FIRST_ROUND) {
            requests = capacity * rng.nextInt(1, 6);
        } else if (round == LAST_ROUND) {
            requests = rng.nextInt(1, capacity);
        } else if (round == NONE_ROUND) {
            requests = capacity * rng.nextInt(1, 6) + 1;
        } else {
            requests = rng.nextInt(1, 60);
        }
        String label = requests + " requests, capacity " + capacity + " and " + Values.count(spares, "spare", "spares");
        return new Case(label, Plot.of(1, 1), Call.method(SERVERS, Call.of(requests), Call.of(capacity), Call.of(spares)));
    }

    private static int answer(String method, List<Call.Arg> args) {
        if (method.equals(LOOKUP)) {
            int[] names = args.get(0).intArray();
            int[] addresses = args.get(1).intArray();
            for (int i = 0; i < names.length; i++) {
                if (names[i] == args.get(2).intValue()) {
                    return addresses[i];
                }
            }
            return NOTHING;
        }
        if (method.equals(LEASE)) {
            int[] taken = args.get(0).intArray();
            for (int a = 0; a < taken.length; a++) {
                if (taken[a] == 0) {
                    return a;
                }
            }
            return NOTHING;
        }
        int requests = args.get(0).intValue();
        int capacity = args.get(1).intValue();
        int spares = args.get(2).intValue();
        return (requests + capacity - 1) / capacity + spares;
    }

    @Override
    public Object expected(Case kase) {
        return answer(kase.call().name(), kase.call().args());
    }

    /** Shows the name 3 in the names {7, 3, 9}, the example in the starter comment: its address is 41. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] names = {7, 3, 9};
        int[] addresses = {40, 41, 42};
        int asked = 3;
        String label = "the names " + Values.list(names) + " with addresses " + Values.list(addresses) + " and the asked name " + asked;
        return new Case(label, Plot.of(1, 1), Call.method("lookup", Call.of(names), Call.of(addresses), Call.of(asked)));
    }

    @Override
    public List<Check> checks() {
        return List.of(
                new Check("lookup-right", "Wrong address for the name", (state, result) -> judge(state, result, LOOKUP)),
                new Check("lease-right", "Wrong lease", (state, result) -> judge(state, result, LEASE)),
                new Check("servers-right", "Wrong number of servers", (state, result) -> judge(state, result, SERVERS)));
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
        String detail = "your " + method + " method returned " + got + "; the right answer is " + want + ": ";
        if (method.equals(LOOKUP)) {
            detail += want == NOTHING
                    ? "the name is not in the table, so the method returns -1 after it has checked every name"
                    : "the name sits at the same place i in both lists, so return addresses[i] for the name at names[i]";
        } else if (method.equals(LEASE)) {
            detail += want == NOTHING
                    ? "every address is in use, so no entry is 0 and the method returns -1"
                    : "address " + want + " is the first entry that is 0, so stop there";
        } else {
            detail += "take capacity away from the requests until none are left (a part load still needs a whole server), then add the spares";
        }
        result.fail(detail);
    }
}
