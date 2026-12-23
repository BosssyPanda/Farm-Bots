package farmbots.islands.observatory;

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
 * clean-the-readings (Observatory, IB A4.2.1 data cleaning): the player writes three methods that take a list of
 * moisture readings as an int[]: {@code int[] clean(int[])} drops every -1 and every value above 100,
 * {@code int[] fillGaps(int[])} replaces each -1 with the whole-number mean of the good readings, and
 * {@code int[] rescale(int[])} maps the values onto 0 to 100 with (value - min) * 100 / (max - min), or 0 when
 * every value is the same. The harness calls each method itself (wrapper none): case i calls
 * METHODS.get(i % 3) in the order clean, fillGaps, rescale, and round = i / 3 (8 rounds each).
 *
 * <p>Pinned rounds, the same shape on every seed. clean: 0 all good, 1 all missing, 2 an outlier first and a gap
 * last, 3 the edge values 0, 100 and 101 in a random order. fillGaps: 0 no gaps, 1 one good reading among gaps,
 * 2 a mean that does not divide evenly. rescale: 0 all values equal, 1 the two values 0 and 100, 2 one value,
 * 3 a range of 3 whose steps drop a remainder. The other rounds are random. The starter returns an empty
 * array, so it fails clean-right on case 0 (all good readings, at least one).
 */
public final class CleanTheReadingsChecks implements ObjectiveChecks {
    private static final String CLEAN = "clean";
    private static final String FILL_GAPS = "fillGaps";
    private static final String RESCALE = "rescale";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(CLEAN, FILL_GAPS, RESCALE);
    private static final int MISSING = -1;
    private static final int HIGHEST_GOOD = 100;
    private static final int MOST_READINGS = 10;
    private static final int OUTLIER_LOW = 101;
    private static final int OUTLIER_HIGH = 1000;
    private static final int ROUND_ONE = 1;
    private static final int ROUND_TWO = 2;
    private static final int ROUND_THREE = 3;
    private static final int GAP_CHANCE = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int[] readings;
        if (method.equals(CLEAN)) {
            readings = cleanInput(rng, round);
        } else if (method.equals(FILL_GAPS)) {
            readings = fillInput(rng, round);
        } else {
            readings = rescaleInput(rng, round);
        }
        return new Case("the readings " + Values.list(readings), Plot.of(1, 1), Call.method(method, Call.of(readings)));
    }

    /** length readings, each a good value from 0 to 100. */
    private static int[] goodReadings(CaseRng rng, int length) {
        int[] readings = new int[length];
        for (int i = 0; i < length; i++) {
            readings[i] = rng.nextInt(HIGHEST_GOOD + 1);
        }
        return readings;
    }

    private static int[] cleanInput(CaseRng rng, int round) {
        switch (round) {
            case 0:
                return goodReadings(rng, rng.nextInt(1, MOST_READINGS + 1));
            case ROUND_ONE: {
                int[] readings = new int[rng.nextInt(1, MOST_READINGS + 1)];
                Arrays.fill(readings, MISSING);
                return readings;
            }
            case ROUND_TWO: {
                int length = rng.nextInt(2, MOST_READINGS + 1);
                int[] readings = goodReadings(rng, length);
                readings[0] = rng.nextInt(OUTLIER_LOW, OUTLIER_HIGH);
                readings[length - 1] = MISSING;
                return readings;
            }
            case ROUND_THREE:
                return rng.shuffle(new int[] {0, HIGHEST_GOOD, HIGHEST_GOOD + 1});
            default: {
                int[] readings = new int[rng.nextInt(1, MOST_READINGS + 1)];
                for (int i = 0; i < readings.length; i++) {
                    int kind = rng.nextInt(3);
                    if (kind == 0) {
                        readings[i] = MISSING;
                    } else if (kind == 1) {
                        readings[i] = rng.nextInt(HIGHEST_GOOD + 1);
                    } else {
                        readings[i] = rng.nextInt(OUTLIER_LOW, OUTLIER_HIGH);
                    }
                }
                return readings;
            }
        }
    }

    private static int[] fillInput(CaseRng rng, int round) {
        switch (round) {
            case 0:
                return goodReadings(rng, rng.nextInt(1, MOST_READINGS + 1));
            case ROUND_ONE: {
                int[] readings = new int[rng.nextInt(2, MOST_READINGS + 1)];
                Arrays.fill(readings, MISSING);
                readings[rng.nextInt(readings.length)] = rng.nextInt(HIGHEST_GOOD + 1);
                return readings;
            }
            case ROUND_TWO: {
                int a = rng.nextInt(HIGHEST_GOOD + 1);
                int b = rng.nextInt(HIGHEST_GOOD + 1);
                int c = rng.nextInt(HIGHEST_GOOD + 1);
                if ((a + b + c) % 3 == 0) {
                    c = c < HIGHEST_GOOD ? c + 1 : c - 1;
                }
                return new int[] {a, MISSING, b, c};
            }
            default: {
                int[] readings = goodReadings(rng, rng.nextInt(1, MOST_READINGS + 1));
                boolean anyGood = false;
                for (int i = 0; i < readings.length; i++) {
                    if (rng.nextInt(GAP_CHANCE) == 0) {
                        readings[i] = MISSING;
                    } else {
                        anyGood = true;
                    }
                }
                if (!anyGood) {
                    readings[rng.nextInt(readings.length)] = rng.nextInt(HIGHEST_GOOD + 1);
                }
                return readings;
            }
        }
    }

    private static int[] rescaleInput(CaseRng rng, int round) {
        switch (round) {
            case 0: {
                int[] readings = new int[rng.nextInt(2, MOST_READINGS + 1)];
                Arrays.fill(readings, rng.nextInt(HIGHEST_GOOD + 1));
                return readings;
            }
            case ROUND_ONE:
                return rng.nextBoolean() ? new int[] {0, HIGHEST_GOOD} : new int[] {HIGHEST_GOOD, 0};
            case ROUND_TWO:
                return new int[] {rng.nextInt(HIGHEST_GOOD + 1)};
            case ROUND_THREE: {
                int low = rng.nextInt(20);
                return new int[] {low, low + 1, low + 3};
            }
            default:
                return goodReadings(rng, rng.nextInt(1, MOST_READINGS + 1));
        }
    }

    /** clean: every reading from 0 to 100, in order. */
    private static int[] cleaned(int[] readings) {
        int count = 0;
        for (int value : readings) {
            if (value >= 0 && value <= HIGHEST_GOOD) {
                count++;
            }
        }
        int[] kept = new int[count];
        int next = 0;
        for (int value : readings) {
            if (value >= 0 && value <= HIGHEST_GOOD) {
                kept[next] = value;
                next++;
            }
        }
        return kept;
    }

    /** The whole-number mean of the readings that are not MISSING. */
    private static int goodMean(int[] readings) {
        int sum = 0;
        int count = 0;
        for (int value : readings) {
            if (value != MISSING) {
                sum += value;
                count++;
            }
        }
        return sum / count;
    }

    private static int[] filled(int[] readings) {
        int mean = goodMean(readings);
        int[] out = new int[readings.length];
        for (int i = 0; i < readings.length; i++) {
            out[i] = readings[i] == MISSING ? mean : readings[i];
        }
        return out;
    }

    private static int smallest(int[] values) {
        int min = values[0];
        for (int value : values) {
            min = Math.min(min, value);
        }
        return min;
    }

    private static int largest(int[] values) {
        int max = values[0];
        for (int value : values) {
            max = Math.max(max, value);
        }
        return max;
    }

    private static int[] rescaled(int[] readings) {
        int min = smallest(readings);
        int range = largest(readings) - min;
        int[] out = new int[readings.length];
        if (range == 0) {
            return out;
        }
        for (int i = 0; i < readings.length; i++) {
            out[i] = (readings[i] - min) * 100 / range;
        }
        return out;
    }

    /** The briefing's example: a gap (-1) and an outlier (250) among two good readings. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] readings = {40, -1, 250, 55};
        return new Case("the readings " + Values.list(readings), Plot.of(1, 1), Call.method(CLEAN, Call.of(readings)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("clean-right", "Wrong cleaned list", CleanTheReadingsChecks::cleanRight),
                new Check("fill-right", "Wrong filled list", CleanTheReadingsChecks::fillRight),
                new Check("rescale-right", "Wrong rescaled list", CleanTheReadingsChecks::rescaleRight));
    }

    /** Whether the case called method; another method's case passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    private static void compare(CaseState state, CheckResult result, String method, int[] want, String why) {
        int[] got = state.returnedIntArray();
        if (got == null) {
            result.fail("your " + method + " method returned null; the right answer is " + Values.list(want) + ": " + why);
            return;
        }
        if (Arrays.equals(got, want)) {
            result.pass();
            return;
        }
        result.fail("your " + method + " method returned " + Values.list(got) + "; the right answer is " + Values.list(want)
                + ": " + why);
    }

    private static void cleanRight(CaseState state, CheckResult result) {
        if (!judges(state, CLEAN, result)) {
            return;
        }
        int[] readings = state.call().args().get(0).intArray();
        compare(state, result, CLEAN, cleaned(readings),
                "keep only readings from 0 to 100, in order; drop every -1 and every value above 100");
    }

    private static void fillRight(CaseState state, CheckResult result) {
        if (!judges(state, FILL_GAPS, result)) {
            return;
        }
        int[] readings = state.call().args().get(0).intArray();
        int sum = 0;
        int count = 0;
        for (int value : readings) {
            if (value != MISSING) {
                sum += value;
                count++;
            }
        }
        compare(state, result, FILL_GAPS, filled(readings), "replace each -1 with the mean of the good readings, " + sum
                + " / " + count + " = " + (sum / count) + " (whole-number division), and keep the other readings");
    }

    private static void rescaleRight(CaseState state, CheckResult result) {
        if (!judges(state, RESCALE, result)) {
            return;
        }
        int[] readings = state.call().args().get(0).intArray();
        int min = smallest(readings);
        int max = largest(readings);
        String why = max == min ? "every value is the same, so each becomes 0"
                : "each value becomes (value - min) * 100 / (max - min), with min " + min + " and max " + max;
        compare(state, result, RESCALE, rescaled(readings), why);
    }
}
