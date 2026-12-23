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
 * network-reach (Hedge Maze, IB A2.1.1 purpose and characteristics of networks): the player writes
 * {@code int networkKind(int metres)} (1 PAN up to 10 metres, 2 LAN up to 1000, 3 WAN beyond),
 * {@code boolean isVpn(boolean encrypted, boolean overPublic)} (both must hold) and
 * {@code int farthestKind(int[] links)} (the kind of the longest link). The harness calls each method itself
 * (wrapper none): case i calls METHODS.get(i % 3) and each check judges only its own method's cases. Rounds
 * (case index / 3): networkKind starts on the edges 10, 11, 1000 and 1001; isVpn gives every pair of flags once;
 * farthestKind starts with a PAN list, a LAN list, a WAN list whose longest link is not last and a list whose
 * links add up to a WAN but whose longest is a LAN, then {4, 600, 2000} (the longest link is last and alone in
 * its kind) and {4, 600, 700} (the example of the task). The last 2 rounds are random.
 */
public final class NetworkReachChecks implements ObjectiveChecks {
    private static final String KIND = "networkKind";
    private static final String VPN = "isVpn";
    private static final String FAR = "farthestKind";
    private static final List<String> METHODS = List.of(KIND, VPN, FAR);
    private static final List<Integer> EDGES = List.of(10, 11, 1000, 1001);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(KIND)) {
            int metres = round < EDGES.size() ? EDGES.get(round) : rng.nextInt(1, 5001);
            return new Case(metres + " metres", Plot.of(1, 1), Call.method(KIND, Call.of(metres)));
        }
        if (method.equals(VPN)) {
            boolean encrypted = round < 4 ? round % 2 == 1 : rng.nextBoolean();
            boolean overPublic = round < 4 ? round / 2 == 1 : rng.nextBoolean();
            return new Case("encrypted " + encrypted + " and over a public network " + overPublic, Plot.of(1, 1),
                    Call.method(VPN, Call.of(encrypted), Call.of(overPublic)));
        }
        if (round == 4) {
            int[] last = {4, 600, 2000};
            return new Case("the links " + Values.list(last), Plot.of(1, 1), Call.method(FAR, Call.of(last)));
        }
        if (round == 5) {
            int[] example = {4, 600, 700};
            return new Case("the links " + Values.list(example), Plot.of(1, 1), Call.method(FAR, Call.of(example)));
        }
        int[] links = new int[rng.nextInt(3, 7)];
        for (int i = 0; i < links.length; i++) {
            links[i] = round == 0 ? rng.nextInt(1, 11) : round == 3 ? rng.nextInt(400, 901) : rng.nextInt(1, 3001);
        }
        if (round == 1) {
            for (int i = 0; i < links.length; i++) {
                links[i] = rng.nextInt(11, 1001);
            }
        }
        if (round == 2) {
            links[0] = rng.nextInt(1001, 3001);
        }
        return new Case("the links " + Values.list(links), Plot.of(1, 1), Call.method(FAR, Call.of(links)));
    }

    private static int kindOf(int metres) {
        return metres <= 10 ? 1 : metres <= 1000 ? 2 : 3;
    }

    private static int farthest(int[] links) {
        int longest = 0;
        for (int link : links) {
            longest = Math.max(longest, link);
        }
        return kindOf(longest);
    }

    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        if (method.equals(KIND)) {
            return kindOf(kase.call().args().get(0).intValue());
        }
        if (method.equals(VPN)) {
            return kase.call().args().get(0).booleanValue() && kase.call().args().get(1).booleanValue();
        }
        return farthest(kase.call().args().get(0).intArray());
    }

    /** Shows a link of 300 metres: longer than a PAN, within a LAN. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int metres = 300;
        return new Case(metres + " metres", Plot.of(1, 1), Call.method("networkKind", Call.of(metres)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("kind-right", "Wrong network kind", (state, result) -> judgeKind(state, result)),
                new Check("vpn-right", "Wrong VPN answer", (state, result) -> judgeVpn(state, result)),
                new Check("farthest-right", "Wrong farthest kind", (state, result) -> judgeFarthest(state, result)));
    }

    private static void judgeKind(CaseState state, CheckResult result) {
        if (!state.call().name().equals(KIND)) {
            result.pass();
            return;
        }
        int metres = state.call().args().get(0).intValue();
        int want = kindOf(metres);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your networkKind method returned " + state.returnedInt() + "; the right answer is " + want
                + ": 1 is a PAN (up to 10 metres), 2 is a LAN (up to 1000 metres) and 3 is a WAN");
    }

    private static void judgeVpn(CaseState state, CheckResult result) {
        if (!state.call().name().equals(VPN)) {
            result.pass();
            return;
        }
        boolean encrypted = state.call().args().get(0).booleanValue();
        boolean overPublic = state.call().args().get(1).booleanValue();
        boolean want = encrypted && overPublic;
        if (state.returnedBoolean() == want) {
            result.pass();
            return;
        }
        result.fail("your isVpn method returned " + !want
                + "; the right answer is " + want + ": a VPN needs both");
    }

    private static void judgeFarthest(CaseState state, CheckResult result) {
        if (!state.call().name().equals(FAR)) {
            result.pass();
            return;
        }
        int[] links = state.call().args().get(0).intArray();
        int want = farthest(links);
        if (state.returnedInt() == want) {
            result.pass();
            return;
        }
        result.fail("your farthestKind method returned " + state.returnedInt() + "; the right answer is " + want
                + ": a network is as wide as its longest link, so find the longest link and give its kind");
    }
}
