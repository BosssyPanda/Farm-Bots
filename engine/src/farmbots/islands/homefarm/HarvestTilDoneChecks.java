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
 * harvest-til-done (Home Farm, IB B2.3.3 loops): from (0, 0), harvest the run of ripe crops going east and
 * stop at the first empty tile. The run's length changes from case to case (1 to width - 1, with case 0
 * the shortest and case 1 the longest), so only a loop that tests the tile each time passes. Past the gap
 * the next tile always holds a ripe crop, and later tiles hold ripe crops or nothing.
 *
 * <p>Graded on deltas in this case's own engine state (docs/bugs.md "harvest-til-done deltas"): each case
 * starts from its plot, and the checks compare the final crops, and the ticks they were planted, with the
 * plot's. The loop is proven by runtime evidence: at least half the harvests ran inside a loop (every
 * harvest is sampled, {@link #sampledApis()}), so a chain of ifs that never loops fails. A single harvest
 * proves nothing either way: keeping the starter's line and looping after it is right on a run of 1.
 */
public final class HarvestTilDoneChecks implements ObjectiveChecks {
    private static final int ROW = 0;
    private static final int MIN_WIDTH = 5;
    private static final int MAX_WIDTH = 10;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 3;
    private static final int SHORTEST_CASE = 0;
    private static final int LONGEST_CASE = 1;
    private static final String HARVEST = "Drone.harvest";

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width = rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        int run = index == SHORTEST_CASE ? 1 : index == LONGEST_CASE ? width - 1 : rng.nextInt(1, width);
        Plot plot = Plot.of(width, height);
        for (int x = 0; x < run; x++) {
            plot = ripe(plot, x, rng);
        }
        for (int x = run + 1; x < width; x++) {
            if (x == run + 1 || rng.nextBoolean()) {
                plot = ripe(plot, x, rng);
            }
        }
        String label = "the " + width + " by " + height + " field with " + Values.count(run, "ripe crop", "ripe crops") + " in a row";
        return new Case(label, plot, Call.run());
    }

    /** A ripe wheat, corn, pumpkin or carrot on (x, 0): planted its grow ticks before tick 0. */
    private static Plot ripe(Plot plot, int x, CaseRng rng) {
        Crop[] crops = {Crop.WHEAT, Crop.CORN, Crop.PUMPKIN, Crop.CARROT};
        Crop crop = crops[rng.nextInt(crops.length)];
        return plot.withCrop(x, ROW, crop, -crop.growTicks());
    }

    /**
     * The field the island replays: a run of 4 ripe crops east of (0, 0), a gap, then a ripe wheat, so the loop
     * has to harvest the run and stop at the gap.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        Crop[] run = {Crop.CORN, Crop.CARROT, Crop.WHEAT, Crop.PUMPKIN};
        Plot plot = Plot.of(6, 2);
        for (int x = 0; x < run.length; x++) {
            plot = plot.withCrop(x, ROW, run[x], -run[x].growTicks());
        }
        plot = plot.withCrop(5, ROW, Crop.WHEAT, -Crop.WHEAT.growTicks());
        String label = "the 6 by 2 field with " + Values.count(run.length, "ripe crop", "ripe crops") + " in a row";
        return new Case(label, plot, Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("harvested-the-run", "Missed a crop", HarvestTilDoneChecks::harvestedTheRun),
                new Check("stopped-at-the-gap", "Harvested too far", HarvestTilDoneChecks::stoppedAtTheGap),
                new Check("harvested-in-a-loop", "No loop", HarvestTilDoneChecks::harvestedInALoop));
    }

    /** harvested-in-a-loop counts the harvests, so every harvest is sampled. */
    @Override
    public Set<String> sampledApis() {
        return Set.of(HARVEST);
    }

    /** The first empty tile of the row on the starting plot. */
    private static int gap(CaseState state) {
        int x = 0;
        while (state.plot().cropAt(x, ROW) != Crop.NONE) {
            x++;
        }
        return x;
    }

    /** Every crop of the run, from (0, 0) to the tile before the gap, was harvested in this case. */
    private static void harvestedTheRun(CaseState state, CheckResult result) {
        int gap = gap(state);
        for (int x = 0; x < gap; x++) {
            Crop left = state.cropAt(x, ROW);
            if (left != Crop.NONE) {
                result.fail("your code left the " + Values.crop(left) + " on " + Values.tile(x, ROW) + "; harvest every ripe crop from (0, 0) east to the first empty tile, "
                        + Values.tile(gap, ROW));
                return;
            }
        }
        result.pass();
    }

    /**
     * Nothing outside the run changed: the crops past the gap, and every other tile, are as the case began. A
     * crop counts as harvested when it is gone or was planted again (fix round 1, finding 5): harvesting past the
     * gap and planting the same crop back leaves the crop types as they were, but not the tick it was planted.
     */
    private static void stoppedAtTheGap(CaseState state, CheckResult result) {
        int gap = gap(state);
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                if (y == ROW && x < gap) {
                    continue;
                }
                Crop before = state.plot().cropAt(x, y);
                Crop after = state.cropAt(x, y);
                if (before != Crop.NONE && (after == Crop.NONE || state.plantedAt(x, y) != state.plot().plantedAt(x, y))) {
                    result.fail("your code harvested the " + Values.crop(before) + " on " + Values.tile(x, y) + ", past the empty tile at "
                            + Values.tile(gap, ROW) + "; stop when the drone reaches the first empty tile");
                    return;
                }
                if (before != after) {
                    result.fail("your code planted " + Values.crop(after) + " on " + Values.tile(x, y) + "; this task only harvests");
                    return;
                }
            }
        }
        result.pass();
    }

    /** Runtime evidence: 2 harvests or more ran in a loop, at least as many inside one as outside. */
    private static void harvestedInALoop(CaseState state, CheckResult result) {
        int all = state.sampledCalls(HARVEST);
        int inLoops = state.sampledCallsInLoops(HARVEST, 1);
        if (all == 1 || (inLoops > 0 && inLoops >= all - inLoops)) {
            result.pass();
            return;
        }
        result.fail("your code harvested without repeating a loop; put the harvest and the move east inside a while loop that runs until the drone reaches the empty tile");
    }
}
