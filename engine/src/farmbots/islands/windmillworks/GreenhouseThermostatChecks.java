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
import java.util.List;

/**
 * greenhouse-thermostat (Windmill Works, IB A1.3.7 control systems): the player's Strategy declares
 * {@code int mode(int temperature, int lastMode)} (heater 1 below 18, vent 2 above 26, a dead band that keeps
 * a heater on below 22 and a vent open above 22, else 0) and {@code int[] simulate(int start, int[] weather)} (the
 * greenhouse hour by hour: new mode, heater +2 or vent -2, then the weather). The harness calls each method
 * itself (wrapper none): case i calls mode when i is even and simulate when it is odd, 12 cases each; each check
 * judges only its own method's cases.
 *
 * <p>Rounds (case index / 2), the same on every seed. mode: rounds 0 to 7 are the pairs (17, 0), (18, 0),
 * (27, 0), (26, 0), (20, 1), (22, 1), (24, 2), (22, 2); rounds 8 to 11 are random. simulate: round 0 starts at 12
 * and round 1 at 32 with eight hours of weather 0, round 2 starts at 22 with no weather change, round 3 starts
 * at 17 with weather -1 every hour; the other rounds are random.
 */
public final class GreenhouseThermostatChecks implements ObjectiveChecks {
    private static final String MODE = "mode";
    private static final String RUN = "simulate";
    /** Case i calls METHODS.get(i % 2). */
    private static final List<String> METHODS = List.of(MODE, RUN);
    private static final int HOLD = 0;
    private static final int HEATER = 1;
    private static final int VENT = 2;
    private static final int COLD = 18;
    private static final int HOT = 26;
    private static final int MIDDLE = 22;
    private static final int STEP = 2;
    private static final int LOWEST_TEMPERATURE = 10;
    private static final int HIGHEST_TEMPERATURE = 34;
    private static final int MOST_HOURS = 10;
    private static final int MOST_WEATHER = 3;
    private static final List<List<Integer>> PINNED_MODES = List.of(List.of(17, 0), List.of(18, 0), List.of(27, 0), List.of(26, 0), List.of(20, 1), List.of(22, 1), List.of(24, 2), List.of(22, 2));
    private static final int LONG_RUN = 8;
    private static final int SHORT_RUN = 6;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        if (method.equals(MODE)) {
            int temperature;
            int lastMode;
            if (round < PINNED_MODES.size()) {
                temperature = PINNED_MODES.get(round).get(0);
                lastMode = PINNED_MODES.get(round).get(1);
            } else {
                temperature = rng.nextInt(LOWEST_TEMPERATURE, HIGHEST_TEMPERATURE + 1);
                lastMode = rng.nextInt(VENT + 1);
            }
            return new Case("the temperature " + temperature + " and last mode " + lastMode, Plot.of(1, 1),
                    Call.method(MODE, Call.of(temperature), Call.of(lastMode)));
        }
        int start;
        int[] weather;
        switch (round) {
            case 0:
                start = 12;
                weather = new int[LONG_RUN];
                break;
            case 1:
                start = 32;
                weather = new int[LONG_RUN];
                break;
            case 2:
                start = MIDDLE;
                weather = new int[SHORT_RUN];
                break;
            case 3:
                start = 17;
                weather = new int[SHORT_RUN];
                for (int i = 0; i < weather.length; i++) {
                    weather[i] = -1;
                }
                break;
            default:
                start = rng.nextInt(LOWEST_TEMPERATURE, HIGHEST_TEMPERATURE + 1);
                weather = new int[rng.nextInt(1, MOST_HOURS + 1)];
                for (int i = 0; i < weather.length; i++) {
                    weather[i] = rng.nextInt(-MOST_WEATHER, MOST_WEATHER + 1);
                }
                break;
        }
        return new Case("the start " + start + " and the weather " + Values.list(weather), Plot.of(1, 1),
                Call.method(RUN, Call.of(start), Call.of(weather)));
    }

    /** The reference mode rule, in the brief's order. */
    private static int modeFor(int temperature, int lastMode) {
        if (temperature < COLD) {
            return HEATER;
        }
        if (temperature > HOT) {
            return VENT;
        }
        if (lastMode == HEATER && temperature < MIDDLE) {
            return HEATER;
        }
        if (lastMode == VENT && temperature > MIDDLE) {
            return VENT;
        }
        return HOLD;
    }

    /** Plain words for the rule that decides mode(temperature, lastMode). */
    private static String why(int temperature, int lastMode) {
        if (temperature < COLD) {
            return temperature + " is below " + COLD + ", so the heater comes on: " + HEATER;
        }
        if (temperature > HOT) {
            return temperature + " is above " + HOT + ", so the vent opens: " + VENT;
        }
        String inside = temperature + " is inside " + COLD + " to " + HOT + ", ";
        if (lastMode == HEATER && temperature < MIDDLE) {
            return inside + "the heater was on and " + temperature + " is below " + MIDDLE + ", so it stays on: " + HEATER;
        }
        if (lastMode == VENT && temperature > MIDDLE) {
            return inside + "the vent was open and " + temperature + " is above " + MIDDLE + ", so it stays open: " + VENT;
        }
        return inside + "and no keep-going rule applies, so everything is off: " + HOLD;
    }

    /** The mode chosen in each hour (row 0) and the temperature recorded at the end of it (row 1). */
    private static int[][] trace(int start, int[] weather) {
        int[][] rows = new int[2][weather.length];
        int temperature = start;
        int current = HOLD;
        for (int i = 0; i < weather.length; i++) {
            current = modeFor(temperature, current);
            if (current == HEATER) {
                temperature += STEP;
            } else if (current == VENT) {
                temperature -= STEP;
            }
            temperature += weather[i];
            rows[0][i] = current;
            rows[1][i] = temperature;
        }
        return rows;
    }

    /** Shows the example of the task: at 20 degrees with the heater on (last mode 1), the heater stays on: 1. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int temperature = 20;
        int lastMode = HEATER;
        return new Case("the temperature " + temperature + " and last mode " + lastMode, Plot.of(1, 1),
                Call.method(MODE, Call.of(temperature), Call.of(lastMode)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("mode-right", "Wrong mode", GreenhouseThermostatChecks::modeRight),
                new Check("simulate-right", "Wrong temperatures", GreenhouseThermostatChecks::runRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** mode returns the rule chain's answer. */
    private static void modeRight(CaseState state, CheckResult result) {
        if (!judges(state, MODE, result)) {
            return;
        }
        int temperature = state.call().args().get(0).intValue();
        int lastMode = state.call().args().get(1).intValue();
        int want = modeFor(temperature, lastMode);
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your mode method returned " + got + "; the right answer is " + want + ": " + why(temperature, lastMode));
    }

    /** simulate returns the temperature at the end of every hour. */
    private static void runRight(CaseState state, CheckResult result) {
        if (!judges(state, RUN, result)) {
            return;
        }
        int start = state.call().args().get(0).intValue();
        int[] weather = state.call().args().get(1).intArray();
        int[][] want = trace(start, weather);
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your simulate method returned null; return an array with one temperature for each of the "
                    + weather.length + " hours");
            return;
        }
        if (got.length != weather.length) {
            result.fail("your simulate method returned " + Values.count(got.length, "temperature", "temperatures") + "; the right answer has "
                    + weather.length + ", one for each hour");
            return;
        }
        for (int i = 0; i < weather.length; i++) {
            if (got[i] != want[1][i]) {
                int before = i == 0 ? start : want[1][i - 1];
                int last = i == 0 ? HOLD : want[0][i - 1];
                int chosen = want[0][i];
                String action = chosen == HEATER ? "the heater adds " + STEP : chosen == VENT ? "the vent takes " + STEP + " away" : "nothing is added";
                result.fail("in hour " + (i + 1) + " your simulate method recorded " + got[i] + "; the right temperature is " + want[1][i]
                        + ": the temperature was " + before + " and the last mode was " + last + ", so mode(" + before + ", " + last
                        + ") is " + chosen + " and " + action + "; then the weather adds " + weather[i]);
                return;
            }
        }
        result.pass();
    }
}
