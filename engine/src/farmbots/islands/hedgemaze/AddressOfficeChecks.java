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
 * address-office (Hedge Maze, IB A2.3.1 kinds of IP addressing): the harness calls three methods itself (wrapper
 * none). {@code boolean isPrivate(int first, int second)}: the first 2 numbers of an IPv4 address are private when
 * first is 10, or 172 with second from 16 to 31, or 192 with second 168. {@code int addressCount(int bits)}: 2 to the
 * power bits. {@code int natPort(int[] hosts, int host)}: network address translation, 5000 plus the place of the
 * host in the list, or -1. Case i calls METHODS.get(i % 3) and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: round 0 gives a 10 address, 1 bit and the first host;
 * round 1 gives the edges of the 172 range (second 16 or 31, which are private), 20 bits and the last host; round 2
 * gives the cells just outside the ranges (second 15 or 32, or 192 with another second), 8 bits and an unlisted
 * host. For isPrivate, rounds 3 to 5 give 8.20, 11.168 and 100.10 (public, with a second number that is private elsewhere). The other rounds are random.
 */
public final class AddressOfficeChecks implements ObjectiveChecks {
    private static final String PRIVATE = "isPrivate";
    private static final String COUNT = "addressCount";
    private static final String PORT = "natPort";
    private static final List<String> METHODS = List.of(PRIVATE, COUNT, PORT);
    private static final int TEN_ROUND = 0;
    private static final int EDGE_ROUND = 1;
    private static final int OUTSIDE_ROUND = 2;
    /** isPrivate rounds with a public first number and a second number that is private for another first number. */
    private static final int PUBLIC_TWENTY_ROUND = 3;
    private static final int PUBLIC_168_ROUND = 4;
    private static final int PUBLIC_TEN_ROUND = 5;
    private static final int FIRST_PORT = 5000;
    private static final int HOST_POOL = 40;
    private static final List<Integer> PUBLIC_FIRSTS = List.of(1, 8, 11, 100, 150, 200, 223);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(PRIVATE)) {
            return privateCase(rng, round);
        }
        if (method.equals(COUNT)) {
            int bits;
            if (round == TEN_ROUND) {
                bits = 1;
            } else if (round == EDGE_ROUND) {
                bits = 20;
            } else if (round == OUTSIDE_ROUND) {
                bits = 8;
            } else {
                bits = rng.nextInt(2, 20);
            }
            return new Case(Values.count(bits, "bit", "bits"), Plot.of(1, 1), Call.method(COUNT, Call.of(bits)));
        }
        return portCase(rng, round);
    }

    private static Case privateCase(CaseRng rng, int round) {
        int first;
        int second = rng.nextInt(0, 256);
        if (round == TEN_ROUND) {
            first = 10;
        } else if (round == EDGE_ROUND) {
            first = 172;
            second = rng.nextBoolean() ? 16 : 31;
        } else if (round == OUTSIDE_ROUND) {
            if (rng.nextBoolean()) {
                first = 172;
                second = rng.nextBoolean() ? 15 : 32;
            } else {
                first = 192;
                second = rng.nextBoolean() ? 167 : 169;
            }
        } else if (round == PUBLIC_TWENTY_ROUND) {
            first = 8;
            second = 20;
        } else if (round == PUBLIC_168_ROUND) {
            first = 11;
            second = 168;
        } else if (round == PUBLIC_TEN_ROUND) {
            first = 100;
            second = 10;
        } else {
            int kind = rng.nextInt(6);
            if (kind == 0) {
                first = 10;
            } else if (kind == 1) {
                first = 172;
                second = rng.nextInt(16, 32);
            } else if (kind == 2) {
                first = 192;
                second = 168;
            } else if (kind == 3) {
                first = 172;
                second = rng.nextBoolean() ? rng.nextInt(0, 16) : rng.nextInt(32, 256);
            } else if (kind == 4) {
                first = 192;
                second = rng.nextInt(0, 168);
            } else {
                first = PUBLIC_FIRSTS.get(rng.nextInt(PUBLIC_FIRSTS.size()));
            }
        }
        return new Case("the address " + first + "." + second, Plot.of(1, 1), Call.method(PRIVATE, Call.of(first), Call.of(second)));
    }

    private static Case portCase(CaseRng rng, int round) {
        int size = rng.nextInt(3, 8);
        int[] values = new int[HOST_POOL];
        for (int i = 0; i < values.length; i++) {
            values[i] = i + 1;
        }
        int[] pool = rng.shuffle(values);
        int[] hosts = new int[size];
        for (int i = 0; i < size; i++) {
            hosts[i] = pool[i];
        }
        int host;
        if (round == TEN_ROUND) {
            host = hosts[0];
        } else if (round == EDGE_ROUND) {
            host = hosts[size - 1];
        } else if (round == OUTSIDE_ROUND) {
            host = pool[size];
        } else if (rng.nextInt(4) == 0) {
            host = pool[size + rng.nextInt(HOST_POOL - size)];
        } else {
            host = hosts[rng.nextInt(size)];
        }
        return new Case("the hosts " + Values.list(hosts) + " and host " + host, Plot.of(1, 1), Call.method(PORT, Call.of(hosts), Call.of(host)));
    }

    private static boolean isPrivate(int first, int second) {
        return first == 10 || (first == 172 && second >= 16 && second <= 31) || (first == 192 && second == 168);
    }

    private static int count(int bits) {
        int total = 1;
        for (int b = 0; b < bits; b++) {
            total *= 2;
        }
        return total;
    }

    private static int port(int[] hosts, int host) {
        for (int i = 0; i < hosts.length; i++) {
            if (hosts[i] == host) {
                return FIRST_PORT + i;
            }
        }
        return -1;
    }

    @Override
    public Object expected(Case kase) {
        List<Call.Arg> args = kase.call().args();
        String method = kase.call().name();
        if (method.equals(PRIVATE)) {
            return isPrivate(args.get(0).intValue(), args.get(1).intValue());
        }
        if (method.equals(COUNT)) {
            return count(args.get(0).intValue());
        }
        return port(args.get(0).intArray(), args.get(1).intValue());
    }

    /** Shows the address 172.20, the example in the starter comment: a private one. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int first = 172;
        int second = 20;
        return new Case("the address " + first + "." + second, Plot.of(1, 1), Call.method("isPrivate", Call.of(first), Call.of(second)));
    }

    @Override
    public List<Check> checks() {
        return List.of(
                new Check("private-right", "Wrong private or public answer", AddressOfficeChecks::judgePrivate),
                new Check("count-right", "Wrong address count", (state, result) -> judgeNumber(state, result, COUNT)),
                new Check("port-right", "Wrong public port", (state, result) -> judgeNumber(state, result, PORT)));
    }

    private static void judgePrivate(CaseState state, CheckResult result) {
        if (!state.call().name().equals(PRIVATE)) {
            result.pass();
            return;
        }
        int first = state.call().args().get(0).intValue();
        int second = state.call().args().get(1).intValue();
        boolean want = isPrivate(first, second);
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        result.fail("your isPrivate method returned " + !want + "; the right answer is " + want
                + ": private means first is 10, or first is 172 with second from 16 to 31, or first is 192 with second 168");
    }

    private static void judgeNumber(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        List<Call.Arg> args = state.call().args();
        int want = method.equals(COUNT) ? count(args.get(0).intValue()) : port(args.get(0).intArray(), args.get(1).intValue());
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String working = method.equals(COUNT)
                ? "each bit doubles the count, so start from 1 and double it once for " + (args.get(0).intValue() == 1 ? "the 1 bit" : "each of the " + args.get(0).intValue() + " bits")
                : want == -1 ? "the host is not in the list, so the answer is -1" : "the host is at place " + (want - FIRST_PORT) + " of the list, so its port is " + FIRST_PORT + " plus that place";
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": " + working);
    }
}
