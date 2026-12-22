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
import java.util.Set;

/**
 * the-long-rows (Home Farm, IB B2.3.3 for loops): plant wheat on every tile of row 0 of an empty field, and
 * nowhere else. Fields run from 3 to 12 tiles wide and 1 to 4 rows tall; case 0 is the smallest field, 3 by 1,
 * and case 1 the largest, 12 by 4, on every seed, so a program that plants a fixed number of tiles fails on each
 * seed: it leaves the 12-tile row unfinished, or it moves off the 3-tile row.
 *
 * <p>Graded on the crops the run left (engine state). The loop is shown by runtime evidence, as in
 * harvest-til-done: at least half the plants ran inside a loop (every plant is sampled, {@link #sampledApis()}).
 */
public final class TheLongRowsChecks implements ObjectiveChecks {
    private static final int ROW = 0;
    private static final int MIN_WIDTH = 3;
    private static final int MAX_WIDTH = 12;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 4;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final String PLANT = "Drone.plant";
    private static final String HOW = "; plant each tile inside a for loop that runs once for every tile of the row";

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width = index == SMALLEST_CASE ? MIN_WIDTH : index == LARGEST_CASE ? MAX_WIDTH : rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = index == SMALLEST_CASE ? MIN_HEIGHT : index == LARGEST_CASE ? MAX_HEIGHT : rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        return new Case("the " + width + " by " + height + " field", Plot.of(width, height), Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("row-planted", "Missed a tile", TheLongRowsChecks::rowPlanted),
                new Check("nothing-else-planted", "Extra planting", TheLongRowsChecks::nothingElsePlanted),
                new Check("planted-in-a-loop", "No loop", TheLongRowsChecks::plantedInALoop));
    }

    /** planted-in-a-loop counts the plants, so every plant is sampled. */
    @Override
    public Set<String> sampledApis() {
        return Set.of(PLANT);
    }

    /** Wheat grows on every tile of row 0, checked from the west end. */
    private static void rowPlanted(CaseState state, CheckResult result) {
        int last = state.width() - 1;
        for (int x = 0; x <= last; x++) {
            Crop crop = state.cropAt(x, ROW);
            if (crop == Crop.NONE) {
                result.fail("your code left " + Values.tile(x, ROW) + " empty; plant wheat on every tile of row 0, from (0, 0) to " + Values.tile(last, ROW));
                return;
            }
            if (crop != Crop.WHEAT) {
                result.fail("your code planted " + Values.crop(crop) + " on " + Values.tile(x, ROW) + "; plant Crop.WHEAT on every tile of row 0");
                return;
            }
        }
        result.pass();
    }

    /** Every row below row 0 stays empty. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        for (int y = ROW + 1; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                if (state.cropAt(x, y) != Crop.NONE) {
                    result.fail("your code also planted " + Values.tile(x, y) + "; plant only the tiles of row 0");
                    return;
                }
            }
        }
        result.pass();
    }

    /** Runtime evidence: the plants ran in a loop, at least as many inside one as outside, and at least one did. */
    private static void plantedInALoop(CaseState state, CheckResult result) {
        int all = state.sampledCalls(PLANT);
        int inLoops = state.sampledCallsInLoops(PLANT, 1);
        if (inLoops > 0 && inLoops >= all - inLoops) {
            result.pass();
            return;
        }
        if (all == 0) {
            result.fail("your code never called drone.plant" + HOW);
            return;
        }
        result.fail("your code called drone.plant " + Values.count(all, "time", "times") + ", but " + (inLoops == 0 ? "none" : "only " + inLoops)
                + " of those calls ran inside a loop" + HOW);
    }

    /** Wheat on every tile of row 0, every other row empty. */
    @Override
    public Crop[] expectedField(Case kase) {
        Crop[] field = ObjectiveChecks.emptyField(kase);
        for (int x = 0; x < kase.plot().width(); x++) {
            field[ROW * kase.plot().width() + x] = Crop.WHEAT;
        }
        return field;
    }
}
