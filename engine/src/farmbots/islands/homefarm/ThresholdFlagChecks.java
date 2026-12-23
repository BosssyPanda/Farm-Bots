package farmbots.islands.homefarm;

import farmbots.api.Crop;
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
 * threshold-flag (Home Farm, IB B2.3.2 selection with ||, && and !): farm.moisture() holds the day's
 * readings, [0] the moisture and [1] the temperature. Three flags stand in the top row, raised by planting
 * wheat on their tile: the water flag on (0, 0) (moisture below 30 or temperature above 35), the range flag on
 * (1, 0) (moisture from 30 to 60) and the cool flag on (2, 0) (temperature not above 35).
 *
 * <p>Cases 0 to 6 pin the readings at the boundaries, so a wrong operator or an off-by-one comparison fails
 * one of them: 30 and 35 (both edges, only the range and cool flags up), 29 and 36 (both water tests true), 60
 * and 20 (the top of the range), 61 and 36, 10 and 20 (dry only), 80 and 40 (hot only) and 45 and 30 (the
 * middle). Every other case draws a moisture from 0 to 99 and a temperature from 10 to 45. Field size does not
 * change the task; case 0 is the smallest field (3 by 1) and case 1 the largest (8 by 3), which has tiles off
 * the flag row. The checks read the crops the run left (engine state); watch() is never graded.
 */
public final class ThresholdFlagChecks implements ObjectiveChecks {
    private static final int ROW = 0;
    private static final int WATER = 0;
    private static final int RANGE = 1;
    private static final int COOL = 2;
    private static final int DRY_BELOW = 30;
    private static final int RANGE_LOW = 30;
    private static final int RANGE_HIGH = 60;
    private static final int HOT_ABOVE = 35;
    private static final int MOISTURE_BOUND = 100;
    private static final int MIN_TEMPERATURE = 10;
    private static final int MAX_TEMPERATURE = 45;
    private static final int MIN_WIDTH = 3;
    private static final int MAX_WIDTH = 8;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 3;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    /** The readings of cases 0 to 6, each [moisture, temperature]. */
    private static final List<List<Integer>> PINNED = List.of(List.of(30, 35), List.of(29, 36), List.of(60, 20), List.of(61, 36), List.of(10, 20),
            List.of(80, 40), List.of(45, 30));
    private static final String WATER_RULE = "the moisture is below 30 or the temperature is above 35";
    private static final String RANGE_RULE = "the moisture is from 30 to 60";
    private static final String COOL_RULE = "the temperature is not above 35";

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width = index == SMALLEST_CASE ? MIN_WIDTH : index == LARGEST_CASE ? MAX_WIDTH : rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = index == SMALLEST_CASE ? MIN_HEIGHT : index == LARGEST_CASE ? MAX_HEIGHT : rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        int moisture = index < PINNED.size() ? PINNED.get(index).get(0) : rng.nextInt(MOISTURE_BOUND);
        int temperature = index < PINNED.size() ? PINNED.get(index).get(1) : rng.nextInt(MIN_TEMPERATURE, MAX_TEMPERATURE + 1);
        Plot plot = Plot.of(width, height).withMoistureReadings(moisture, temperature);
        return new Case("the day with moisture " + moisture + " and temperature " + temperature, plot, Call.run());
    }

    /**
     * The field the island replays: moisture 45 and temperature 40, so the water and range flags go up and the cool flag stays down.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        Plot plot = Plot.of(4, 2).withMoistureReadings(45, 40);
        return new Case("the day with moisture 45 and temperature 40", plot, Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("water-flag", "Wrong water flag", ThresholdFlagChecks::waterFlag),
                new Check("range-flag", "Wrong range flag", ThresholdFlagChecks::rangeFlag),
                new Check("cool-flag", "Wrong cool flag", ThresholdFlagChecks::coolFlag),
                new Check("nothing-else-planted", "Extra planting", ThresholdFlagChecks::nothingElsePlanted));
    }

    private static int moisture(CaseState state) {
        return state.plot().moistureReadings()[0];
    }

    private static int temperature(CaseState state) {
        return state.plot().moistureReadings()[1];
    }

    private static void waterFlag(CaseState state, CheckResult result) {
        boolean up = moisture(state) < DRY_BELOW || temperature(state) > HOT_ABOVE;
        judgeFlag(state, result, WATER, "water", up, WATER_RULE);
    }

    private static void rangeFlag(CaseState state, CheckResult result) {
        boolean up = moisture(state) >= RANGE_LOW && moisture(state) <= RANGE_HIGH;
        judgeFlag(state, result, RANGE, "range", up, RANGE_RULE);
    }

    private static void coolFlag(CaseState state, CheckResult result) {
        boolean up = !(temperature(state) > HOT_ABOVE);
        judgeFlag(state, result, COOL, "cool", up, COOL_RULE);
    }

    /** The flag on (x, 0) is up (wheat) exactly when its rule holds, and down (empty) otherwise. */
    private static void judgeFlag(CaseState state, CheckResult result, int x, String name, boolean up, String rule) {
        Crop crop = state.cropAt(x, ROW);
        if (crop != Crop.NONE && crop != Crop.WHEAT) {
            result.fail("your code planted " + Values.crop(crop) + " on " + Values.tile(x, ROW) + "; raise a flag by planting wheat on its tile");
            return;
        }
        String flag = "the " + name + " flag on " + Values.tile(x, ROW);
        boolean raised = crop == Crop.WHEAT;
        if (up && !raised) {
            result.fail("your code left " + flag + " down; raise it when " + rule);
            return;
        }
        if (!up && raised) {
            result.fail("your code raised " + flag + "; raise it only when " + rule);
            return;
        }
        result.pass();
    }

    /** Every tile but the three flag tiles stays empty. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                boolean flagTile = y == ROW && x <= COOL;
                Crop crop = state.cropAt(x, y);
                if (!flagTile && crop != Crop.NONE) {
                    result.fail("your code also planted " + Values.crop(crop) + " on " + Values.tile(x, y) + "; plant only on the flag tiles "
                            + Values.tile(WATER, ROW) + ", " + Values.tile(RANGE, ROW) + " and " + Values.tile(COOL, ROW));
                    return;
                }
            }
        }
        result.pass();
    }
}
