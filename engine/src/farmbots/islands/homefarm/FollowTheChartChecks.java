package farmbots.islands.homefarm;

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
 * follow-the-chart (Home Farm, IB B1.1.4 flowcharts): the player turns a sprinkler flowchart into
 * {@code int minutes(int moisture)}. The chart starts minutes at 0 and, while moisture is below 60, adds 12 to
 * moisture when it is below 30 and 7 otherwise, adding 1 to minutes each time; it outputs minutes. The harness
 * calls the one method itself (one HARNESS requiresMethod rule; wrapper none), so the case index is the round,
 * 24 cases, and one check judges all of them.
 *
 * <p>Rounds, the same on every seed: 0 is moisture 60 (the loop never runs, answer 0); 1 is 59 (answer 1, so the
 * starter's 0 fails); 2 is 0 (answer 7); 3 is 29 (answer 4: 12 is added once more, then 7 three times); 4 is 30
 * (answer 5: no 12 at all); 5 is 99 (answer 0). The other rounds are random from 0 to 99.
 */
public final class FollowTheChartChecks implements ObjectiveChecks {
    private static final String MINUTES = "minutes";
    private static final int TARGET = 60;
    private static final int LOW = 30;
    private static final int BIG_STEP = 12;
    private static final int SMALL_STEP = 7;
    private static final int MOST_MOISTURE = 99;
    private static final int AT_TARGET_ROUND = 0;
    private static final int JUST_BELOW_ROUND = 1;
    private static final int DRY_ROUND = 2;
    private static final int JUST_UNDER_LOW_ROUND = 3;
    private static final int AT_LOW_ROUND = 4;
    private static final int WETTEST_ROUND = 5;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int moisture = moisture(rng, index);
        return new Case("moisture " + moisture, Plot.of(1, 1), Call.method(MINUTES, Call.of(moisture)));
    }

    private static int moisture(CaseRng rng, int round) {
        switch (round) {
            case AT_TARGET_ROUND:
                return TARGET;
            case JUST_BELOW_ROUND:
                return TARGET - 1;
            case DRY_ROUND:
                return 0;
            case JUST_UNDER_LOW_ROUND:
                return LOW - 1;
            case AT_LOW_ROUND:
                return LOW;
            case WETTEST_ROUND:
                return MOST_MOISTURE;
            default:
                return rng.nextInt(MOST_MOISTURE + 1);
        }
    }

    /** What the flowchart outputs: the number of passes round steps 4 to 8. */
    private static int minutes(int start) {
        int moisture = start;
        int count = 0;
        while (moisture < TARGET) {
            if (moisture < LOW) {
                moisture = moisture + BIG_STEP;
            } else {
                moisture = moisture + SMALL_STEP;
            }
            count = count + 1;
        }
        return count;
    }

    /** The moisture values the chart takes, from the input to the first value of 60 or more. */
    private static String path(int start) {
        int moisture = start;
        StringBuilder out = new StringBuilder();
        out.append(moisture);
        while (moisture < TARGET) {
            if (moisture < LOW) {
                moisture = moisture + BIG_STEP;
            } else {
                moisture = moisture + SMALL_STEP;
            }
            out.append(", ").append(moisture);
        }
        return out.toString();
    }

    /** run.call.expected: what the flowchart outputs for the moisture, as minutesRight judges. */
    @Override
    public Object expected(Case kase) {
        return minutes(kase.call().args().get(0).intValue());
    }

    /**
     * The call the board shows: minutes(20), where the chart adds 12 once and 7 four times, so it outputs 5.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int moisture = 20;
        return new Case("moisture " + moisture, Plot.of(1, 1), Call.method(MINUTES, Call.of(moisture)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("minutes-right", "Wrong minutes", FollowTheChartChecks::minutesRight));
    }

    /** minutes returns what the flowchart outputs. */
    private static void minutesRight(CaseState state, CheckResult result) {
        int moisture = state.call().args().get(0).intValue();
        int want = minutes(moisture);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        String why;
        if (want == 0) {
            why = "moisture " + moisture + " is not below " + TARGET + ", so step 4 answers No at once and the chart outputs 0";
        } else {
            why = "moisture goes " + path(moisture) + ", and step 8 adds 1 to minutes for " + (want == 1 ? "the 1 change" : "each of the " + want + " changes")
                    + " (step 4 asks moisture < " + TARGET + " each time)";
        }
        result.fail("your minutes method returned " + got + "; the right answer is " + want + ": " + why);
    }
}
