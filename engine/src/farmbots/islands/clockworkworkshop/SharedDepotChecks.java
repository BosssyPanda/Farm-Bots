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
 * shared-depot (Clockwork Workshop, IB B3.2.4 composition and aggregation): the player writes Loader, which keeps
 * the Depot it is handed (aggregation: both loaders share it) and builds a Meter of its own (composition). The
 * given driver Strategy builds one Depot with the given fuel, two Loaders on it, runs loader loaders[i] (0 the
 * first, anything else the second) for units[i] units in order, and returns {first.moved(), second.moved(),
 * depot.left()}. The harness calls {@code int[] workDay(int fuel, int[] loaders, int[] units)} (wrapper none), all 24
 * cases. This class recomputes the answer from the call's arguments: the depot gives each run the smaller of what
 * is wanted and what is left, and each loader's meter adds what its own runs got.
 *
 * <p>Rounds (case index), the same on every seed: round 0 has no runs ({0, 0, fuel}); round 1 has only the first
 * loader running twice with fuel 30 to 60, so the second must report 0; round 2 has four alternating runs of 8
 * to 12 units on 10 to 24 fuel, so the depot ends at 0 and the later runs get only what is left; round 3 has fuel
 * 0 with two runs; the other rounds are random (0 to 60 fuel, 0 to 10 runs of 1 to 12 units). The starter keeps
 * nothing, so it fails depot-right in round 1.
 */
public final class SharedDepotChecks implements ObjectiveChecks {
    private static final String RUN = "workDay";
    private static final int MOST_FUEL = 60;
    private static final int MOST_RUNS = 10;
    private static final int MOST_UNITS = 12;
    private static final int FIRST_LOADER = 0;
    private static final int SECOND_LOADER = 1;
    private static final int TWICE = 2;
    private static final int ROUND_ONE_LEAST_FUEL = 30;
    private static final int ROUND_TWO_LEAST_FUEL = 10;
    private static final int ROUND_TWO_MOST_FUEL = 24;
    private static final int ROUND_TWO_LEAST_UNITS = 8;
    private static final int ROUND_TWO_RUNS = 4;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int fuel;
        int[] loaders;
        int[] units;
        switch (index) {
            case 0:
                fuel = rng.nextInt(MOST_FUEL + 1);
                loaders = new int[0];
                units = new int[0];
                break;
            case 1:
                fuel = rng.nextInt(ROUND_ONE_LEAST_FUEL, MOST_FUEL + 1);
                loaders = new int[TWICE];
                units = randomUnits(rng, TWICE, 1);
                break;
            case 2:
                fuel = rng.nextInt(ROUND_TWO_LEAST_FUEL, ROUND_TWO_MOST_FUEL + 1);
                loaders = new int[] {FIRST_LOADER, SECOND_LOADER, FIRST_LOADER, SECOND_LOADER};
                units = randomUnits(rng, ROUND_TWO_RUNS, ROUND_TWO_LEAST_UNITS);
                break;
            case 3:
                fuel = 0;
                loaders = randomLoaders(rng, TWICE);
                units = randomUnits(rng, TWICE, 1);
                break;
            default: {
                fuel = rng.nextInt(MOST_FUEL + 1);
                int runs = rng.nextInt(MOST_RUNS + 1);
                loaders = randomLoaders(rng, runs);
                units = randomUnits(rng, runs, 1);
                break;
            }
        }
        return new Case(label(fuel, loaders, units), Plot.of(1, 1), Call.method(RUN, Call.of(fuel), Call.of(loaders), Call.of(units)));
    }

    /** One 0 or 1 for each of count runs. */
    private static int[] randomLoaders(CaseRng rng, int count) {
        int[] loaders = new int[count];
        for (int i = 0; i < count; i++) {
            loaders[i] = rng.nextInt(2);
        }
        return loaders;
    }

    /** count unit amounts, each from least to MOST_UNITS. */
    private static int[] randomUnits(CaseRng rng, int count, int least) {
        int[] units = new int[count];
        for (int i = 0; i < count; i++) {
            units[i] = rng.nextInt(least, MOST_UNITS + 1);
        }
        return units;
    }

    private static String label(int fuel, int[] loaders, int[] units) {
        if (loaders.length == 0) {
            return "a depot with " + fuel + " fuel and no runs";
        }
        StringBuilder runs = new StringBuilder();
        for (int i = 0; i < loaders.length; i++) {
            if (i > 0) {
                runs.append(", ");
            }
            runs.append(loaders[i] == FIRST_LOADER ? "first " : "second ").append(units[i]);
        }
        return "a depot with " + fuel + " fuel and " + Values.count(loaders.length, "run", "runs") + " (" + runs + ")";
    }

    /** The shown test: the starter's own example, 10 fuel and two loaders that each run once, so the second one gets only the 6 left. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int fuel = 10;
        int[] loaders = {FIRST_LOADER, SECOND_LOADER};
        int[] units = {4, 9};
        return new Case(label(fuel, loaders, units), Plot.of(1, 1), Call.method(RUN, Call.of(fuel), Call.of(loaders), Call.of(units)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("depot-right", "Wrong depot report", SharedDepotChecks::depotRight));
    }

    /** The report the driver should return: each loader's moved total, then what the depot has left. */
    private static int[] report(int fuel, int[] loaders, int[] units) {
        int left = fuel;
        int[] moved = new int[2];
        for (int i = 0; i < loaders.length; i++) {
            int got = Math.min(units[i], left);
            left = left - got;
            int who = loaders[i] == FIRST_LOADER ? 0 : 1;
            moved[who] = moved[who] + got;
        }
        return new int[] {moved[0], moved[1], left};
    }

    private static void depotRight(CaseState state, CheckResult result) {
        int fuel = state.call().args().get(0).intValue();
        int[] loaders = state.call().args().get(1).intArray();
        int[] units = state.call().args().get(2).intArray();
        int[] want = report(fuel, loaders, units);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your workDay method returned null; the right answer is " + Values.list(want) + ": return the first loader's moved, the second's moved and the depot's left");
            return;
        }
        if (got.length != want.length) {
            result.fail("your workDay method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                    + ": it must hold 3 numbers");
            return;
        }
        if (got[0] == want[0] && got[1] == want[1] && got[2] == want[2]) {
            result.pass();
            return;
        }
        result.fail("the first loader should have moved " + want[0] + " and yours reports " + got[0] + "; the second should have moved "
                + want[1] + " and yours reports " + got[1] + "; the depot should have " + want[2] + " left and shows " + got[2]
                + ": each loader adds only what it took to its own meter, and both take from the one depot they were given");
    }
}
