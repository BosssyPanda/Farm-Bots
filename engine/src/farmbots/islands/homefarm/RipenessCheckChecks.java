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
 * ripeness-check (Home Farm, IB B2.3.2 selection): one crop grows on Bossy's tile, (0, 0). Harvest it only
 * when both hold: it is ripe, and the tile's moisture is below 50. Cases 0 to 5 pin the edges: ripe at
 * moisture 49 (ready), ripe at 50 (the boundary: not ready), unripe at 10 (dry but not ripe), unripe at 50
 * (neither), ripe at 0 (ready) and ripe at 99 (wet). Every other case picks ripeness and a moisture from 0 to
 * 99 at random. A crop is ready or not as the case starts, at tick 0.
 *
 * <p>An unripe crop was planted at tick 0, so one harvest (2 ticks) cannot ripen it, and the engine's
 * harvest of an unripe crop picks nothing. So left-when-not-ready also counts the harvests (every harvest is
 * sampled, {@link #sampledApis()}): a program that harvests without deciding fails it even where the crop
 * survives.
 */
public final class RipenessCheckChecks implements ObjectiveChecks {
    private static final int X = 0;
    private static final int Y = 0;
    private static final int DRY_BELOW = 50;
    private static final int MOISTURE_BOUND = 100;
    private static final int MIN_WIDTH = 2;
    private static final int MAX_WIDTH = 6;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 3;
    private static final List<Boolean> PINNED_RIPE = List.of(true, true, false, false, true, true);
    private static final List<Integer> PINNED_MOISTURE = List.of(49, 50, 10, 50, 0, 99);
    private static final List<Crop> CROPS = List.of(Crop.WHEAT, Crop.CORN, Crop.PUMPKIN, Crop.CARROT);
    private static final String HARVEST = "Drone.harvest";
    private static final String RULE = "the crop is ripe and the moisture is below " + DRY_BELOW;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width = rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        Crop crop = CROPS.get(rng.nextInt(CROPS.size()));
        boolean ripe = index < PINNED_RIPE.size() ? PINNED_RIPE.get(index) : rng.nextBoolean();
        int moisture = index < PINNED_MOISTURE.size() ? PINNED_MOISTURE.get(index) : rng.nextInt(MOISTURE_BOUND);
        return kase(width, height, crop, ripe, moisture);
    }

    /**
     * The field the island replays: always a ripe crop on a dry tile (moisture 0 to 49), so a correct program harvests
     * it and the player watches Bossy act (founder ruling 2026-12-13). The hidden cases keep the do-nothing ones.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int width = rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        Crop crop = CROPS.get(rng.nextInt(CROPS.size()));
        return kase(width, height, crop, true, rng.nextInt(DRY_BELOW));
    }

    private static Case kase(int width, int height, Crop crop, boolean ripe, int moisture) {
        Plot plot = Plot.of(width, height).withCrop(X, Y, crop, ripe ? -crop.growTicks() : 0).withMoisture(X, Y, moisture);
        String label = "the " + (ripe ? "ripe " : "unripe ") + Values.crop(crop) + " with moisture " + moisture;
        return new Case(label, plot, Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("harvested-when-ready", "Missed a ready crop", RipenessCheckChecks::harvestedWhenReady),
                new Check("left-when-not-ready", "Not ready", RipenessCheckChecks::leftWhenNotReady));
    }

    /** left-when-not-ready counts the harvests, so every harvest is sampled. */
    @Override
    public Set<String> sampledApis() {
        return Set.of(HARVEST);
    }

    /** The crop on (0, 0) was ripe at tick 0: planted its grow ticks or more before it. */
    private static boolean ripeAtStart(CaseState state) {
        return state.plot().plantedAt(X, Y) + state.plot().cropAt(X, Y).growTicks() <= 0;
    }

    private static boolean wet(CaseState state) {
        return state.plot().moistureAt(X, Y) >= DRY_BELOW;
    }

    /** The crop and the tick it was planted are as the case began. */
    private static boolean untouched(CaseState state) {
        return state.cropAt(X, Y) == state.plot().cropAt(X, Y) && state.plantedAt(X, Y) == state.plot().plantedAt(X, Y);
    }

    /** A ready crop was harvested, and nothing was planted in its place. */
    private static void harvestedWhenReady(CaseState state, CheckResult result) {
        if (!ripeAtStart(state) || wet(state)) {
            result.pass();
            return;
        }
        if (untouched(state)) {
            result.fail("your code left it on " + Values.tile(X, Y) + "; it is ripe and the moisture is below " + DRY_BELOW + ", so harvest it");
            return;
        }
        Crop after = state.cropAt(X, Y);
        if (after != Crop.NONE) {
            result.fail("your code harvested it, then planted " + Values.crop(after) + " on " + Values.tile(X, Y) + "; this task only harvests");
            return;
        }
        result.pass();
    }

    /** A crop that is not ready stays as it was, and the program never called drone.harvest(). */
    private static void leftWhenNotReady(CaseState state, CheckResult result) {
        boolean ripe = ripeAtStart(state);
        boolean wet = wet(state);
        if (ripe && !wet) {
            result.pass();
            return;
        }
        String moisture = "the moisture is " + state.plot().moistureAt(X, Y) + ", not below " + DRY_BELOW;
        String why = !ripe && wet ? "it is not ripe and " + moisture : !ripe ? "it is not ripe" : moisture;
        if (!untouched(state)) {
            result.fail("your code harvested it, but " + why + "; harvest only when " + RULE);
            return;
        }
        if (state.sampledCalls(HARVEST) > 0) {
            result.fail("your code called drone.harvest(), but " + why + "; call it only when " + RULE);
            return;
        }
        result.pass();
    }
}
