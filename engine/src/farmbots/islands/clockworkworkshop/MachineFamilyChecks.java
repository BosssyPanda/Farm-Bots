package farmbots.islands.clockworkworkshop;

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
 * machine-family (Clockwork Workshop, IB B3.2.1 inheritance and access modifiers): the player writes Press and
 * Mill, two subclasses of the given Machine. The given driver Strategy builds a line of machines from kind codes
 * (0 a Machine, 1 a Press, 2 a Mill with 2 sails, 3 a Mill with 3 sails) and the harness calls its two methods
 * (wrapper none): {@code int total(int[] kinds, int[] powers, int hours)} adds up output(hours) over the line, and
 * {@code String names(int[] kinds)} joins the machines' names (built with power 1) with single spaces. Case i
 * calls total when i is even and names when it is odd, 12 cases each. This class cannot see the player's classes:
 * it recomputes each answer from the call's arguments, mirroring the driver.
 *
 * <p>Rounds (case index / 2), the same on every seed. total: round 0 one plain machine, round 1 one press, round 2
 * one mill with 3 sails (each with 1 to 12 hours), round 3 a mixed line with 0 hours (the answer is 0); the other
 * rounds are random. names: round 0 {0}, round 1 {1}, round 2 {2, 3}; the other rounds are random. The starter
 * overrides nothing, so it fails total-right in round 1 (a press with at least 1 hour).
 */
public final class MachineFamilyChecks implements ObjectiveChecks {
    private static final String TOTAL = "total";
    private static final String NAMES = "names";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(TOTAL, NAMES);
    private static final int MOST_MACHINES = 8;
    private static final int MOST_POWER = 20;
    private static final int MOST_HOURS = 12;
    private static final int KIND_COUNT = 4;
    private static final int PLAIN = 0;
    private static final int PRESS = 1;
    private static final int MILL_OF_TWO = 2;
    private static final int MILL_OF_THREE = 3;
    private static final int PRESS_EXTRA = 10;
    private static final int MOST_SHARES = 4;
    private static final List<String> KIND_NAMES = List.of("Machine", "Press", "Mill", "Mill");

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(TOTAL)) {
            return totalCase(rng, round);
        }
        return namesCase(rng, round);
    }

    private static Case totalCase(CaseRng rng, int round) {
        int[] kinds;
        int hours = rng.nextInt(1, MOST_HOURS + 1);
        switch (round) {
            case 0:
                kinds = new int[] {PLAIN};
                break;
            case 1:
                kinds = new int[] {PRESS};
                break;
            case 2:
                kinds = new int[] {MILL_OF_THREE};
                break;
            case 3:
                kinds = randomKinds(rng, 2, MOST_MACHINES + 1);
                hours = 0;
                break;
            default:
                kinds = randomKinds(rng, 1, MOST_MACHINES + 1);
                hours = rng.nextInt(MOST_HOURS + 1);
                break;
        }
        int[] powers = new int[kinds.length];
        for (int i = 0; i < powers.length; i++) {
            powers[i] = rng.nextInt(1, MOST_POWER + 1);
        }
        String label = "the kinds " + Values.list(kinds) + ", the powers " + Values.list(powers) + " and "
                + Values.count(hours, "hour", "hours");
        return new Case(label, Plot.of(1, 1), Call.method(TOTAL, Call.of(kinds), Call.of(powers), Call.of(hours)));
    }

    private static Case namesCase(CaseRng rng, int round) {
        int[] kinds;
        switch (round) {
            case 0:
                kinds = new int[] {PLAIN};
                break;
            case 1:
                kinds = new int[] {PRESS};
                break;
            case 2:
                kinds = new int[] {MILL_OF_TWO, MILL_OF_THREE};
                break;
            default:
                kinds = randomKinds(rng, 1, MOST_MACHINES + 1);
                break;
        }
        return new Case("the kinds " + Values.list(kinds), Plot.of(1, 1), Call.method(NAMES, Call.of(kinds)));
    }

    /** Between lo and hi - 1 kind codes, each 0 to 3. */
    private static int[] randomKinds(CaseRng rng, int lo, int hi) {
        int[] kinds = new int[rng.nextInt(lo, hi)];
        for (int i = 0; i < kinds.length; i++) {
            kinds[i] = rng.nextInt(KIND_COUNT);
        }
        return kinds;
    }

    /** The sails of a mill kind: 2 or 3. */
    private static int sails(int kind) {
        return kind == MILL_OF_TWO ? 2 : 3;
    }

    /** What one machine of this kind makes in the hours. */
    private static int output(int kind, int power, int hours) {
        if (kind == PLAIN) {
            return power * hours;
        }
        if (kind == PRESS) {
            return power * hours + PRESS_EXTRA * hours;
        }
        return power * hours * sails(kind);
    }

    /** One machine's share in words, with the sum written out. */
    private static String share(int kind, int power, int hours) {
        int made = output(kind, power, hours);
        if (kind == PLAIN) {
            return "Machine (power " + power + "): " + power + " * " + hours + " = " + made;
        }
        if (kind == PRESS) {
            return "Press (power " + power + "): " + power + " * " + hours + " + " + PRESS_EXTRA + " * " + hours + " = " + made;
        }
        return "Mill (power " + power + ", " + sails(kind) + " sails): " + power + " * " + hours + " * " + sails(kind) + " = " + made;
    }

    /** run.call.expected: total adds every machine's output; names joins the machines' names with single spaces, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[] kinds = kase.call().args().get(0).intArray();
        if (kase.call().name().equals(TOTAL)) {
            int[] powers = kase.call().args().get(1).intArray();
            int hours = kase.call().args().get(2).intValue();
            int total = 0;
            for (int i = 0; i < kinds.length; i++) {
                total = total + output(kinds[i], powers[i], hours);
            }
            return total;
        }
        if (kase.call().name().equals(NAMES)) {
            StringBuilder text = new StringBuilder();
            for (int i = 0; i < kinds.length; i++) {
                if (i > 0) {
                    text.append(' ');
                }
                text.append(KIND_NAMES.get(kinds[i]));
            }
            return text.toString();
        }
        return null;
    }

    /** The shown test: a plain machine, a press and a 2-sail mill, all power 4 for 3 hours, so each kind's own output rule shows (12, 42, 24). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] kinds = {PLAIN, PRESS, MILL_OF_TWO};
        int[] powers = {4, 4, 4};
        int hours = 3;
        String label = "the kinds " + Values.list(kinds) + ", the powers " + Values.list(powers) + " and "
                + Values.count(hours, "hour", "hours");
        return new Case(label, Plot.of(1, 1), Call.method(TOTAL, Call.of(kinds), Call.of(powers), Call.of(hours)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("total-right", "Wrong total output", MachineFamilyChecks::totalRight),
                new Check("names-right", "Wrong names", MachineFamilyChecks::namesRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** total returns the sum of every machine's output; a names case passes here. */
    private static void totalRight(CaseState state, CheckResult result) {
        if (!judges(state, TOTAL, result)) {
            return;
        }
        int[] kinds = state.call().args().get(0).intArray();
        int[] powers = state.call().args().get(1).intArray();
        int hours = state.call().args().get(2).intValue();
        int want = 0;
        StringBuilder shares = new StringBuilder();
        for (int i = 0; i < kinds.length; i++) {
            want = want + output(kinds[i], powers[i], hours);
            if (i < MOST_SHARES) {
                if (i > 0) {
                    shares.append("; ");
                }
                shares.append(share(kinds[i], powers[i], hours));
            }
        }
        if (kinds.length > MOST_SHARES) {
            shares.append("; and so on");
        }
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your total method returned " + got + "; the right answer is " + want + ": " + shares);
    }

    /** names returns the machines' names joined by single spaces; a total case passes here. */
    private static void namesRight(CaseState state, CheckResult result) {
        if (!judges(state, NAMES, result)) {
            return;
        }
        int[] kinds = state.call().args().get(0).intArray();
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < kinds.length; i++) {
            if (i > 0) {
                text.append(' ');
            }
            text.append(KIND_NAMES.get(kinds[i]));
        }
        String want = text.toString();
        String got = state.returnedString();
        if (got == null) {
            result.fail("your names method returned null; the right answer is \"" + want + "\": return the names joined by single spaces");
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your names method returned \"" + got + "\"; the right answer is \"" + want
                + "\": a Press must say Press and a Mill must say Mill, so override name() in each");
    }
}
