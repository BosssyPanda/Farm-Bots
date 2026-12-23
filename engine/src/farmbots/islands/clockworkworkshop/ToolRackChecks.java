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
 * tool-rack (Clockwork Workshop, IB B3.2.2 polymorphism: overriding and overloading): the player writes Hammer,
 * Saw and Drill, subclasses of the given Tool. The given driver Strategy builds tools from kind codes (0 a Tool,
 * 1 a Hammer, 2 a Saw, 3 a Drill) and the harness calls its three methods (wrapper none):
 * {@code int[] shift(int[] kinds, int minutes)} returns each tool's work(minutes), {@code int fastDrill(int
 * minutes, int speed)} calls the Drill overload work(minutes, speed), and {@code String labels(int[] kinds)} joins
 * the labels. Case i calls shift, fastDrill, labels for i % 3 = 0, 1, 2; 8 cases each. This class cannot see the
 * player's classes: it recomputes each answer from the call's arguments.
 *
 * <p>Rounds (case index / 3), the same on every seed. shift: round 0 is {0} with 1 to 60 minutes, round 1 is
 * {1, 2, 3} with 1 to 60 minutes, round 2 a mixed rack with 0 minutes, round 3 is {2} with minutes that 3 does
 * not divide; the other rounds are random. fastDrill: round 0 has 0 minutes, round 1 has speed 1; the others are
 * random. labels: round 0 is {0}, round 1 is {1, 2, 3}; the others are random. The starter's Hammer and Saw
 * override nothing, so it fails shift-right in round 1.
 */
public final class ToolRackChecks implements ObjectiveChecks {
    private static final String SHIFT = "shift";
    private static final String FAST_DRILL = "fastDrill";
    private static final String LABELS = "labels";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(SHIFT, FAST_DRILL, LABELS);
    private static final List<String> KIND_WORDS = List.of("tool", "hammer", "saw", "drill");
    private static final int MOST_TOOLS = 8;
    private static final int MOST_MINUTES = 60;
    private static final int MOST_SPEED = 9;
    private static final int KIND_COUNT = 4;
    private static final int PLAIN = 0;
    private static final int HAMMER = 1;
    private static final int SAW = 2;
    private static final int DRILL = 3;
    private static final int SAW_DIVISOR = 3;
    /** Minutes for a saw round: 3 * 0..19 plus 1 or 2, so 1 to 59 and never a multiple of 3. */
    private static final int MOST_PLANK_GROUPS = 20;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(SHIFT)) {
            return shiftCase(rng, round);
        }
        if (method.equals(FAST_DRILL)) {
            return fastDrillCase(rng, round);
        }
        return labelsCase(rng, round);
    }

    private static Case shiftCase(CaseRng rng, int round) {
        int[] kinds;
        int minutes = rng.nextInt(1, MOST_MINUTES + 1);
        switch (round) {
            case 0:
                kinds = new int[] {PLAIN};
                break;
            case 1:
                kinds = new int[] {HAMMER, SAW, DRILL};
                break;
            case 2:
                kinds = randomKinds(rng, 4, MOST_TOOLS + 1);
                minutes = 0;
                break;
            case 3:
                kinds = new int[] {SAW};
                minutes = SAW_DIVISOR * rng.nextInt(MOST_PLANK_GROUPS) + rng.nextInt(1, SAW_DIVISOR);
                break;
            default:
                kinds = randomKinds(rng, 1, MOST_TOOLS + 1);
                minutes = rng.nextInt(MOST_MINUTES + 1);
                break;
        }
        return new Case("the kinds " + Values.list(kinds) + " and " + Values.count(minutes, "minute", "minutes"), Plot.of(1, 1),
                Call.method(SHIFT, Call.of(kinds), Call.of(minutes)));
    }

    private static Case fastDrillCase(CaseRng rng, int round) {
        int minutes = rng.nextInt(MOST_MINUTES + 1);
        int speed = rng.nextInt(1, MOST_SPEED + 1);
        if (round == 0) {
            minutes = 0;
        } else if (round == 1) {
            minutes = rng.nextInt(1, MOST_MINUTES + 1);
            speed = 1;
        }
        return new Case(Values.count(minutes, "minute", "minutes") + " at speed " + speed, Plot.of(1, 1),
                Call.method(FAST_DRILL, Call.of(minutes), Call.of(speed)));
    }

    private static Case labelsCase(CaseRng rng, int round) {
        int[] kinds;
        switch (round) {
            case 0:
                kinds = new int[] {PLAIN};
                break;
            case 1:
                kinds = new int[] {HAMMER, SAW, DRILL};
                break;
            default:
                kinds = randomKinds(rng, 1, MOST_TOOLS + 1);
                break;
        }
        return new Case("the kinds " + Values.list(kinds), Plot.of(1, 1), Call.method(LABELS, Call.of(kinds)));
    }

    /** Between lo and hi - 1 kind codes, each 0 to 3. */
    private static int[] randomKinds(CaseRng rng, int lo, int hi) {
        int[] kinds = new int[rng.nextInt(lo, hi)];
        for (int i = 0; i < kinds.length; i++) {
            kinds[i] = rng.nextInt(KIND_COUNT);
        }
        return kinds;
    }

    /** What one tool of this kind does in the minutes. */
    private static int work(int kind, int minutes) {
        switch (kind) {
            case HAMMER:
                return minutes * 2;
            case SAW:
                return minutes / SAW_DIVISOR;
            case DRILL:
                return minutes * 4;
            default:
                return minutes;
        }
    }

    /** The rule behind work, written out with the numbers. */
    private static String rule(int kind, int minutes) {
        int done = work(kind, minutes);
        switch (kind) {
            case HAMMER:
                return minutes + " * 2 = " + done;
            case SAW:
                return minutes + " / " + SAW_DIVISOR + " = " + done + " (whole planks only)";
            case DRILL:
                return minutes + " * 4 = " + done;
            default:
                return minutes + " = " + done;
        }
    }

    /** The shown test: one Hammer, one Saw and one Drill working 6 minutes (12, 2, 24), so each class's own work method shows. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] kinds = {HAMMER, SAW, DRILL};
        int minutes = 6;
        return new Case("the kinds " + Values.list(kinds) + " and " + Values.count(minutes, "minute", "minutes"), Plot.of(1, 1),
                Call.method(SHIFT, Call.of(kinds), Call.of(minutes)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("shift-right", "Wrong work done", ToolRackChecks::shiftRight),
                new Check("drill-right", "Wrong drill work", ToolRackChecks::drillRight),
                new Check("labels-right", "Wrong labels", ToolRackChecks::labelsRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** shift returns each tool's work for the minutes; the first tool that is wrong is named. */
    private static void shiftRight(CaseState state, CheckResult result) {
        if (!judges(state, SHIFT, result)) {
            return;
        }
        int[] kinds = state.call().args().get(0).intArray();
        int minutes = state.call().args().get(1).intValue();
        int[] want = new int[kinds.length];
        for (int i = 0; i < kinds.length; i++) {
            want[i] = work(kinds[i], minutes);
        }
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your shift method returned null; the right answer is " + Values.list(want) + ": return one number for each tool");
            return;
        }
        if (got.length != want.length) {
            result.fail("your shift method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                    + ": return one number for each tool on the rack");
            return;
        }
        for (int i = 0; i < want.length; i++) {
            if (got[i] != want[i]) {
                result.fail("your shift method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                        + ": tool " + i + " is a " + KIND_WORDS.get(kinds[i]) + ", which does " + rule(kinds[i], minutes)
                        + ", so its own work method must run");
                return;
            }
        }
        result.pass();
    }

    /** fastDrill returns minutes * speed; a shift or labels case passes here. */
    private static void drillRight(CaseState state, CheckResult result) {
        if (!judges(state, FAST_DRILL, result)) {
            return;
        }
        int minutes = state.call().args().get(0).intValue();
        int speed = state.call().args().get(1).intValue();
        int want = minutes * speed;
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your fastDrill method returned " + got + "; the right answer is " + want + ": " + minutes + " * " + speed + " = " + want
                + ", from the Drill method work(minutes, speed)");
    }

    /** labels returns the tools' labels joined by single spaces; a shift or fastDrill case passes here. */
    private static void labelsRight(CaseState state, CheckResult result) {
        if (!judges(state, LABELS, result)) {
            return;
        }
        int[] kinds = state.call().args().get(0).intArray();
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < kinds.length; i++) {
            if (i > 0) {
                text.append(' ');
            }
            text.append(KIND_WORDS.get(kinds[i]));
        }
        String want = text.toString();
        String got = state.returnedString();
        if (got == null) {
            result.fail("your labels method returned null; the right answer is \"" + want + "\": return the labels joined by single spaces");
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your labels method returned \"" + got + "\"; the right answer is \"" + want
                + "\": each tool must override label() to give its own word");
    }
}
