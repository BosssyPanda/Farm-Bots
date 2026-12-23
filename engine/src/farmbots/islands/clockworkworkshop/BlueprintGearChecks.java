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
import java.util.Arrays;
import java.util.List;

/**
 * blueprint-gear (Clockwork Workshop, IB B3.1.2 class diagrams): the player builds the class Gear in Gear.java
 * from a UML class box (private teeth and turns; a constructor, turn, getTeeth, getTurns, teethPassed). The
 * read-only driver Strategy.spin(int teeth, int[] turns) builds {@code new Gear(teeth)}, calls turn for each
 * entry of turns and returns {gear.getTeeth(), gear.getTurns(), gear.teethPassed()}. The harness calls spin
 * itself (one HARNESS requiresMethod rule; wrapper none), so every case calls spin. This class cannot see
 * Gear: it computes the right report from the arguments and judges the returned list.
 *
 * <p>Teeth are 6 to 60 and every turn is 1 to 9. Rounds (case index), the same on every seed: round 0 makes
 * no turns (the report is {teeth, 0, 0}), round 1 one turn, round 2 eight turns; the other rounds make 0 to 8
 * turns at random.
 */
public final class BlueprintGearChecks implements ObjectiveChecks {
    private static final String RUN = "spin";
    private static final int FEWEST_TEETH = 6;
    private static final int MOST_TEETH = 60;
    private static final int MOST_TURN = 9;
    private static final int MOST_TURNS = 8;
    private static final int NO_TURNS_ROUND = 0;
    private static final int ONE_TURN_ROUND = 1;
    private static final int MOST_TURNS_ROUND = 2;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int teeth = rng.nextInt(FEWEST_TEETH, MOST_TEETH + 1);
        int[] turns = turns(rng, index);
        return new Case("a gear with " + teeth + " teeth and the turns " + Values.list(turns), Plot.of(1, 1),
                Call.method(RUN, Call.of(teeth), Call.of(turns)));
    }

    private static int[] turns(CaseRng rng, int round) {
        int count;
        switch (round) {
            case NO_TURNS_ROUND:
                count = 0;
                break;
            case ONE_TURN_ROUND:
                count = 1;
                break;
            case MOST_TURNS_ROUND:
                count = MOST_TURNS;
                break;
            default:
                count = rng.nextInt(MOST_TURNS + 1);
                break;
        }
        int[] turns = new int[count];
        for (int i = 0; i < count; i++) {
            turns[i] = rng.nextInt(1, MOST_TURN + 1);
        }
        return turns;
    }

    /** The right report: {teeth, turns made, teeth passed}. */
    private static int[] expected(int teeth, int[] turns) {
        int made = 0;
        for (int i = 0; i < turns.length; i++) {
            made = made + turns[i];
        }
        return new int[] {teeth, made, teeth * made};
    }

    /** The shown test: a gear with 12 teeth turned 1 and 2 times, so 3 turns made and 36 teeth passed (the starter's own example). */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int teeth = 12;
        int[] turns = {1, 2};
        return new Case("a gear with " + teeth + " teeth and the turns " + Values.list(turns), Plot.of(1, 1),
                Call.method(RUN, Call.of(teeth), Call.of(turns)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("gear-right", "Wrong gear", BlueprintGearChecks::gearRight));
    }

    /** spin returns the gear's teeth, the turns it made and the teeth it passed. */
    private static void gearRight(CaseState state, CheckResult result) {
        int teeth = state.call().args().get(0).intValue();
        int[] turns = state.call().args().get(1).intArray();
        int[] want = expected(teeth, turns);
        int[] got = state.returnedIntArray();
        String order = "the list is teeth, turns made, teeth passed";
        if (got == null) {
            result.fail("your spin method returned null; the right answer is " + Values.list(want) + ": " + order);
            return;
        }
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your spin method returned " + Values.list(got) + "; the right answer is " + Values.list(want) + ": " + order
                + ", and teeth passed is teeth times turns made");
    }
}
