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
 * assembly-bench (Clockwork Workshop, IB B3.1.4 classes, objects, constructors): the player builds the class
 * Tractor in Tractor.java (two constructors, drive, fuel, tilesDriven, describe). The read-only driver
 * Strategy has two methods the harness calls itself (two HARNESS requiresMethod rules; wrapper none):
 * {@code int[] trips(int fuel, int[] trips)} builds {@code new Tractor("Bench", fuel)}, answers each drive and
 * then the fuel left and the tiles driven; {@code String label(String name, int fuel)} builds the tractor with
 * only a name when fuel is negative and with the name and the fuel otherwise, and returns describe(). Case i
 * calls trips when i is even and label when it is odd, 12 cases each; each check judges only its own method's
 * cases. This class cannot see Tractor: it computes the right answers from the arguments.
 *
 * <p>Rounds (case index / 2), the same on every seed. trips: round 0 has 5 to 30 fuel and no trips; round 1 has
 * 0 fuel and three trips (all drive 0); round 2 makes one trip that the fuel covers and then one longer than
 * the fuel left. label: round 0 has fuel -1 (the name only, so "(fuel 10)"); round 1 has fuel 0. The other
 * rounds are random: fuel 0 to 30, 0 to 6 trips of 1 to 12 tiles, and label fuel -1 about one time in three.
 */
public final class AssemblyBenchChecks implements ObjectiveChecks {
    private static final String TRIPS = "trips";
    private static final String LABEL = "label";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(TRIPS, LABEL);
    private static final List<String> NAMES = List.of("Red", "Blue", "Rusty", "Dot", "Max", "Bolt");
    private static final int MOST_FUEL = 30;
    private static final int MOST_TRIPS = 6;
    private static final int MOST_TILES = 12;
    private static final int STARTING_FUEL = 10;
    private static final int NO_FUEL_ARGUMENT = -1;
    private static final int NO_TRIPS_ROUND = 0;
    private static final int EMPTY_TANK_ROUND = 1;
    private static final int TOO_LONG_ROUND = 2;
    private static final int NAME_ONLY_ROUND = 0;
    private static final int ZERO_FUEL_ROUND = 1;
    private static final int NAME_ONLY_ONE_IN = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(TRIPS)) {
            int fuel = tripsFuel(rng, round);
            int[] trips = tripList(rng, round, fuel);
            return new Case("a tractor with " + fuel + " fuel and the trips " + Values.list(trips), Plot.of(1, 1),
                    Call.method(TRIPS, Call.of(fuel), Call.of(trips)));
        }
        String name = NAMES.get(rng.nextInt(NAMES.size()));
        int fuel = labelFuel(rng, round);
        return new Case("the name \"" + name + "\" and fuel " + fuel, Plot.of(1, 1), Call.method(LABEL, Call.of(name), Call.of(fuel)));
    }

    private static int tripsFuel(CaseRng rng, int round) {
        switch (round) {
            case NO_TRIPS_ROUND:
                return rng.nextInt(5, MOST_FUEL + 1);
            case EMPTY_TANK_ROUND:
                return 0;
            case TOO_LONG_ROUND:
                return rng.nextInt(3, 11);
            default:
                return rng.nextInt(MOST_FUEL + 1);
        }
    }

    private static int[] tripList(CaseRng rng, int round, int fuel) {
        switch (round) {
            case NO_TRIPS_ROUND:
                return new int[0];
            case EMPTY_TANK_ROUND:
                return randomTrips(rng, 3);
            case TOO_LONG_ROUND: {
                int first = rng.nextInt(1, fuel);
                int left = fuel - first;
                return new int[] {first, left + rng.nextInt(1, 4)};
            }
            default:
                return randomTrips(rng, rng.nextInt(MOST_TRIPS + 1));
        }
    }

    private static int[] randomTrips(CaseRng rng, int count) {
        int[] trips = new int[count];
        for (int i = 0; i < count; i++) {
            trips[i] = rng.nextInt(1, MOST_TILES + 1);
        }
        return trips;
    }

    private static int labelFuel(CaseRng rng, int round) {
        switch (round) {
            case NAME_ONLY_ROUND:
                return NO_FUEL_ARGUMENT;
            case ZERO_FUEL_ROUND:
                return 0;
            default:
                return rng.nextInt(NAME_ONLY_ONE_IN) == 0 ? NO_FUEL_ARGUMENT : rng.nextInt(MOST_FUEL + 1);
        }
    }

    /** The shown test: 9 fuel and three trips, the last one longer than the fuel left, so drive must stop at what the tank holds. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int fuel = 9;
        int[] trips = {4, 3, 5};
        return new Case("a tractor with " + fuel + " fuel and the trips " + Values.list(trips), Plot.of(1, 1),
                Call.method(TRIPS, Call.of(fuel), Call.of(trips)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("trips-right", "Wrong trips", AssemblyBenchChecks::tripsRight),
                new Check("label-right", "Wrong label", AssemblyBenchChecks::labelRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** trips answers each drive, then the fuel left and the tiles driven in all. */
    private static void tripsRight(CaseState state, CheckResult result) {
        if (!judges(state, TRIPS, result)) {
            return;
        }
        int fuel = state.call().args().get(0).intValue();
        int[] trips = state.call().args().get(1).intArray();
        int[] got = state.returnedIntArray();
        int n = trips.length;
        if (got == null) {
            result.fail("your trips method returned null; it should return one number per trip, then the fuel left and the tiles driven");
            return;
        }
        if (got.length != n + 2) {
            result.fail("your trips method returned " + Values.list(got) + ", a list of " + got.length + " numbers; the right answer has "
                    + (n + 2) + ": one per trip, then the fuel left and the tiles driven");
            return;
        }
        int left = fuel;
        int total = 0;
        for (int i = 0; i < n; i++) {
            int want = Math.min(trips[i], left);
            if (got[i] != want) {
                result.fail("your tractor drove " + got[i] + " tiles on trip " + (i + 1) + ", drive(" + trips[i] + "); the right answer is " + want + ": "
                        + (trips[i] > left ? "only " + left + " fuel was left, and each tile uses 1 fuel"
                        : "it had " + left + " fuel left, enough for all " + trips[i] + " tiles"));
                return;
            }
            left = left - want;
            total = total + want;
        }
        if (got[n] != left) {
            result.fail("your tractor reported " + got[n] + " fuel left; the right answer is " + left + ": each tile driven uses 1 fuel");
            return;
        }
        if (got[n + 1] != total) {
            result.fail("your tractor reported " + got[n + 1] + " tiles driven in all; the right answer is " + total
                    + ": add up the tiles each drive call really drove");
            return;
        }
        result.pass();
    }

    /** label returns the name, a space and (fuel N); a tractor built with only a name has 10 fuel. */
    private static void labelRight(CaseState state, CheckResult result) {
        if (!judges(state, LABEL, result)) {
            return;
        }
        String name = state.call().args().get(0).stringValue();
        int fuel = state.call().args().get(1).intValue();
        int shown = fuel < 0 ? STARTING_FUEL : fuel;
        String want = name + " (fuel " + shown + ")";
        String got = state.returnedString();
        if (got == null) {
            result.fail("your label method returned null; the right answer is \"" + want + "\"");
            return;
        }
        if (got.equals(want)) {
            result.pass();
            return;
        }
        result.fail("your label method returned \"" + got + "\"; the right answer is \"" + want + "\": describe() gives the name, a space, then (fuel N)"
                + (fuel < 0 ? "; a tractor built with only a name starts with 10 fuel" : ""));
    }
}
