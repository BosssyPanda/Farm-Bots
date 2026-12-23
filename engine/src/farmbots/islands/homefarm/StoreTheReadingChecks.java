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
 * store-the-reading (Home Farm, IB B2.1.1 variables and types): swap the ripe crops on (0, 0) and (1, 0).
 * drone.harvest() hands back the crop it picked and leaves its tile empty, so the realistic way through is to
 * keep each harvest in a Crop variable and plant it on the other tile. The pair changes from case to case:
 * case 0 is the smallest field (2 by 1, pumpkin and carrot), case 1 the largest (8 by 4, corn and wheat), case 2
 * grows the same crop on both tiles, and every other case picks each crop at random. A program that plants
 * crops by name swaps only the pair it names. The checks read the crops the run left (engine state); watch() is
 * never graded.
 */
public final class StoreTheReadingChecks implements ObjectiveChecks {
    private static final int ROW = 0;
    private static final int LEFT = 0;
    private static final int RIGHT = 1;
    private static final int MIN_WIDTH = 2;
    private static final int MAX_WIDTH = 8;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 4;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final int SAME_CROP_CASE = 2;
    private static final List<Crop> CROPS = List.of(Crop.WHEAT, Crop.CORN, Crop.PUMPKIN, Crop.CARROT);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width;
        int height;
        Crop left;
        Crop right;
        if (index == SMALLEST_CASE) {
            width = MIN_WIDTH;
            height = MIN_HEIGHT;
            left = Crop.PUMPKIN;
            right = Crop.CARROT;
        } else if (index == LARGEST_CASE) {
            width = MAX_WIDTH;
            height = MAX_HEIGHT;
            left = Crop.CORN;
            right = Crop.WHEAT;
        } else {
            width = rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
            height = rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
            left = CROPS.get(rng.nextInt(CROPS.size()));
            right = index == SAME_CROP_CASE ? left : CROPS.get(rng.nextInt(CROPS.size()));
        }
        Plot plot = Plot.of(width, height).withCrop(LEFT, ROW, left, -left.growTicks()).withCrop(RIGHT, ROW, right, -right.growTicks());
        String label = "the " + width + " by " + height + " field with " + Values.crop(left) + " on " + Values.tile(LEFT, ROW) + " and "
                + Values.crop(right) + " on " + Values.tile(RIGHT, ROW);
        return new Case(label, plot, Call.run());
    }

    /**
     * The field the island replays: corn on (0, 0) and pumpkin on (1, 0), two different crops, so the player sees them swap.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        Crop left = Crop.CORN;
        Crop right = Crop.PUMPKIN;
        Plot plot = Plot.of(5, 2).withCrop(LEFT, ROW, left, -left.growTicks()).withCrop(RIGHT, ROW, right, -right.growTicks());
        String label = "the 5 by 2 field with " + Values.crop(left) + " on " + Values.tile(LEFT, ROW) + " and " + Values.crop(right) + " on "
                + Values.tile(RIGHT, ROW);
        return new Case(label, plot, Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("crops-swapped", "Not swapped", StoreTheReadingChecks::cropsSwapped),
                new Check("nothing-else-planted", "Extra planting", StoreTheReadingChecks::nothingElsePlanted));
    }

    /** Each of the two tiles holds the crop that started on the other one. */
    private static void cropsSwapped(CaseState state, CheckResult result) {
        String problem = swappedOnto(state, LEFT, RIGHT);
        if (problem == null) {
            problem = swappedOnto(state, RIGHT, LEFT);
        }
        if (problem != null) {
            result.fail(problem);
            return;
        }
        result.pass();
    }

    /** null when tile x ends with the crop that started on tile from; else what went wrong there. */
    private static String swappedOnto(CaseState state, int x, int from) {
        Crop wanted = state.plot().cropAt(from, ROW);
        Crop after = state.cropAt(x, ROW);
        String fix = "plant the " + Values.crop(wanted) + " from " + Values.tile(from, ROW) + " there";
        if (after == Crop.NONE) {
            return "your code left " + Values.tile(x, ROW) + " empty; " + fix;
        }
        if (after != wanted) {
            return "your code ended with " + Values.crop(after) + " on " + Values.tile(x, ROW) + "; " + fix;
        }
        return null;
    }

    /** Every tile but (0, 0) and (1, 0) stays empty. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                boolean swapTile = y == ROW && (x == LEFT || x == RIGHT);
                Crop crop = state.cropAt(x, y);
                if (!swapTile && crop != Crop.NONE) {
                    result.fail("your code also planted " + Values.crop(crop) + " on " + Values.tile(x, y) + "; plant only on "
                            + Values.tile(LEFT, ROW) + " and " + Values.tile(RIGHT, ROW));
                    return;
                }
            }
        }
        result.pass();
    }

    /** The two tiles hold each other's starting crop, every other tile empty. */
    @Override
    public Crop[] expectedField(Case kase) {
        Crop[] field = ObjectiveChecks.emptyField(kase);
        int width = kase.plot().width();
        field[ROW * width + LEFT] = kase.plot().cropAt(RIGHT, ROW);
        field[ROW * width + RIGHT] = kase.plot().cropAt(LEFT, ROW);
        return field;
    }
}
