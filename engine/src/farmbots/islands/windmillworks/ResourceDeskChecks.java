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
import java.util.Arrays;
import java.util.List;

/**
 * resource-desk (Windmill Works, IB A1.3.1 the role of an operating system): apps ask the system for units of a
 * shared resource and the system decides. The player writes three methods: {@code int[] grant(int[] wants, int free)}
 * (apps are served in order; an app gets all it asked for when that many units are still free, else 0, and the
 * next app is still tried), {@code int unused(int[] wants, int free)} (the units still free at the end) and
 * {@code int denied(int[] wants, int free)} (the apps that got 0). The harness calls each method itself (wrapper
 * none): case i calls METHODS.get(i % 3) and each check judges only its own method's cases. Every request is at
 * least 1, so an app with 0 units was always turned away.
 *
 * <p>Rounds (case index / 3), the same shape on every seed: round 0 has room for every app, round 1 has exactly
 * the units the first 2 apps ask (the second request fits to the last unit, so a strict test fails), round 2 has a
 * first app that asks for more than is free and small apps after it (a loop that stops at the first refusal
 * fails). The other rounds are random.
 */
public final class ResourceDeskChecks implements ObjectiveChecks {
    private static final String GRANT = "grant";
    private static final String UNUSED = "unused";
    private static final String DENIED = "denied";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(GRANT, UNUSED, DENIED);
    private static final int ROOM_ROUND = 0;
    private static final int EXACT_ROUND = 1;
    private static final int REFUSED_ROUND = 2;

    private static int[] requests(CaseRng rng, int count, int most) {
        int[] wants = new int[count];
        for (int i = 0; i < count; i++) {
            wants[i] = rng.nextInt(1, most + 1);
        }
        return wants;
    }

    private static int sum(int[] values) {
        int total = 0;
        for (int value : values) {
            total += value;
        }
        return total;
    }

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int[] wants;
        int free;
        if (round == ROOM_ROUND) {
            wants = requests(rng, rng.nextInt(3, 6), 5);
            free = sum(wants) + rng.nextInt(0, 4);
        } else if (round == EXACT_ROUND) {
            wants = requests(rng, rng.nextInt(3, 6), 5);
            free = wants[0] + wants[1];
        } else if (round == REFUSED_ROUND) {
            wants = requests(rng, rng.nextInt(3, 6), 3);
            free = rng.nextInt(3, 8);
            wants[0] = free + rng.nextInt(1, 4);
        } else {
            wants = requests(rng, rng.nextInt(3, 7), 6);
            free = rng.nextInt(4, 15);
        }
        String label = "the requests " + Values.list(wants) + " and " + Values.count(free, "free unit", "free units");
        return new Case(label, Plot.of(1, 1), Call.method(method, Call.of(wants), Call.of(free)));
    }

    private static int[] given(int[] wants, int free) {
        int[] given = new int[wants.length];
        int left = free;
        for (int i = 0; i < wants.length; i++) {
            if (wants[i] <= left) {
                given[i] = wants[i];
                left -= wants[i];
            }
        }
        return given;
    }

    private static int unusedOf(int[] wants, int free) {
        return free - sum(given(wants, free));
    }

    private static int deniedOf(int[] wants, int free) {
        int count = 0;
        for (int units : given(wants, free)) {
            if (units == 0) {
                count++;
            }
        }
        return count;
    }

    /** run.call.expected: the right array of units or the right count, as the checks compute it. */
    @Override
    public Object expected(Case kase) {
        String method = kase.call().name();
        int[] wants = kase.call().args().get(0).intArray();
        int free = kase.call().args().get(1).intValue();
        if (method.equals(GRANT)) {
            return given(wants, free);
        }
        if (method.equals(UNUSED)) {
            return unusedOf(wants, free);
        }
        if (method.equals(DENIED)) {
            return deniedOf(wants, free);
        }
        return null;
    }

    /** Shows the example of the task: requests {2, 3, 4} and 6 free units give {2, 3, 0}, the last app does not fit. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] wants = {2, 3, 4};
        int free = 6;
        String label = "the requests " + Values.list(wants) + " and " + Values.count(free, "free unit", "free units");
        return new Case(label, Plot.of(1, 1), Call.method(GRANT, Call.of(wants), Call.of(free)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("grant-right", "Wrong units given", ResourceDeskChecks::judgeGrant),
                new Check("unused-right", "Wrong units left", (state, result) -> judgeCount(state, result, UNUSED)),
                new Check("denied-right", "Wrong apps turned away", (state, result) -> judgeCount(state, result, DENIED)));
    }

    private static void judgeGrant(CaseState state, CheckResult result) {
        if (!state.call().name().equals(GRANT)) {
            result.pass();
            return;
        }
        int[] wants = state.call().args().get(0).intArray();
        int free = state.call().args().get(1).intValue();
        int[] want = given(wants, free);
        int[] got = state.returnedIntArray();
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        String detail = "your grant method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": the apps are served in order, and an app gets all it asked for only when that many units are still free";
        if (got.length != wants.length) {
            detail += "; the array needs 1 place for each app";
        }
        result.fail(detail);
    }

    private static void judgeCount(CaseState state, CheckResult result, String method) {
        if (!state.call().name().equals(method)) {
            result.pass();
            return;
        }
        int[] wants = state.call().args().get(0).intArray();
        int free = state.call().args().get(1).intValue();
        int want = method.equals(UNUSED) ? unusedOf(wants, free) : deniedOf(wants, free);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + got + "; the right answer is " + want + ": serving the apps in order gives them "
                + Values.list(given(wants, free)) + ", so " + (method.equals(UNUSED) ? "count the units nobody took" : "count the apps that got 0"));
    }
}
