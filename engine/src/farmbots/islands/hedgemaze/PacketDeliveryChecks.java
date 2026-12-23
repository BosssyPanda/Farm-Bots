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
 * packet-delivery (Hedge Maze, IB A2.1.4 transport and application protocols): lost[i] is 1 when packet i is lost on
 * its first send. The player writes {@code int udpArrived(int[] lost)} (UDP sends once: the packets that are not lost),
 * {@code int tcpSends(int[] lost)} (TCP sends every packet once and every lost packet once more),
 * {@code int webPort(boolean secure)} (80 for HTTP, 443 for HTTPS) and {@code int leaseAddress(int[] taken)} (DHCP: the
 * lowest address from 1 that is not taken). The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 4) and each check judges only its own method's cases. Rounds (case index / 4): lists of lost packets
 * start with none lost, then all lost; webPort gives each protocol once; the taken lists start with {1, 2, 3}, a
 * list with the gap at 1, a list with a gap in the middle and an unsorted list. Later rounds are random.
 */
public final class PacketDeliveryChecks implements ObjectiveChecks {
    private static final String UDP = "udpArrived";
    private static final String TCP = "tcpSends";
    private static final String PORT = "webPort";
    private static final String LEASE = "leaseAddress";
    private static final List<String> METHODS = List.of(UDP, TCP, PORT, LEASE);
    private static final List<List<Integer>> TAKEN = List.of(List.of(1, 2, 3), List.of(2, 3), List.of(4, 1, 5, 2), List.of(3, 1, 2));

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(PORT)) {
            boolean secure = round < 2 ? round == 1 : rng.nextBoolean();
            return new Case(secure ? "a secure request" : "a plain request", Plot.of(1, 1), Call.method(PORT, Call.of(secure)));
        }
        if (method.equals(LEASE)) {
            int[] taken;
            if (round < TAKEN.size()) {
                taken = TAKEN.get(round).stream().mapToInt(Integer::intValue).toArray();
            } else {
                int[] pool = rng.shuffle(new int[] {1, 2, 3, 4, 5, 6, 7, 8, 9});
                taken = new int[rng.nextInt(2, 8)];
                System.arraycopy(pool, 0, taken, 0, taken.length);
            }
            return new Case("the taken addresses " + Values.list(taken), Plot.of(1, 1), Call.method(LEASE, Call.of(taken)));
        }
        int[] lost = new int[rng.nextInt(5, 10)];
        for (int i = 0; i < lost.length; i++) {
            lost[i] = round == 0 ? 0 : round == 1 ? 1 : rng.nextInt(2);
        }
        return new Case("the packets " + Values.list(lost), Plot.of(1, 1), Call.method(method, Call.of(lost)));
    }

    private static int lostCount(int[] lost) {
        int total = 0;
        for (int value : lost) {
            total += value;
        }
        return total;
    }

    private static int lease(int[] taken) {
        int address = 1;
        boolean again = true;
        while (again) {
            again = false;
            for (int entry : taken) {
                if (entry == address) {
                    address++;
                    again = true;
                }
            }
        }
        return address;
    }

    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(PORT)) {
            return kase.call().args().get(0).booleanValue() ? 443 : 80;
        }
        int[] list = kase.call().args().get(0).intArray();
        if (method.equals(LEASE)) {
            return lease(list);
        }
        return method.equals(UDP) ? list.length - lostCount(list) : list.length + lostCount(list);
    }

    /** Shows the packets {0, 1, 0}, the example in the starter comment: 2 of 3 arrive by UDP. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] lost = {0, 1, 0};
        return new Case("the packets " + Values.list(lost), Plot.of(1, 1), Call.method("udpArrived", Call.of(lost)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("udp-right", "Wrong UDP count", (state, result) -> judge(state, result, UDP)),
                new Check("tcp-right", "Wrong TCP count", (state, result) -> judge(state, result, TCP)),
                new Check("port-right", "Wrong web port", (state, result) -> judge(state, result, PORT)),
                new Check("lease-right", "Wrong DHCP address", (state, result) -> judge(state, result, LEASE)));
    }

    private static void judge(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int want;
        String shown;
        String why;
        if (method.equals(PORT)) {
            boolean secure = state.call().args().get(0).booleanValue();
            want = secure ? 443 : 80;
            shown = "secure " + secure;
            why = "HTTP uses port 80 and HTTPS, which adds encryption, uses port 443";
        } else {
            int[] list = state.call().args().get(0).intArray();
            shown = Values.list(list);
            if (method.equals(UDP)) {
                want = list.length - lostCount(list);
                why = "UDP sends each packet once, so a lost packet never arrives; " + lostCount(list) + " of " + list.length + " were lost";
            } else if (method.equals(TCP)) {
                want = list.length + lostCount(list);
                why = "TCP sends each of the " + list.length + " packets once and each of the " + lostCount(list) + " lost ones again";
            } else {
                want = lease(list);
                why = "DHCP gives the lowest address from 1 that is not taken";
            }
        }
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + state.returnedInt() + "; the right answer is " + want + ": " + why);
    }
}
