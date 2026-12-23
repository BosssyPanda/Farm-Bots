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
 * classify-moisture (Home Farm, IB B2.3.2 selection with if, else if and else): the empty tiles (0, 0), (1, 0)
 * and (2, 0) each get exactly one crop by their own moisture: a carrot below 30, wheat from 30 to 69, corn at 70
 * or more. Cases 0 to 4 pin the readings at the band edges and mix them, so an off-by-one test or a crop chosen
 * by position fails one of them: 30, 29 and 70; 69, 99 and 0; 5, 12 and 28 (all dry); 85, 70 and 99 (all wet);
 * 30, 50 and 69 (all wheat). Every other case draws each reading from 0 to 99, and every tile off the three
 * gets a random moisture too. Field size does not change the task; case 0 is the smallest field (3 by 1) and
 * case 1 the largest (8 by 3). The checks read the crops the run left (engine state); watch() is never graded.
 */
public final class ClassifyMoistureChecks implements ObjectiveChecks {
    private static final int ROW = 0;
    private static final int TILES = 3;
    private static final int DRY_BELOW = 30;
    private static final int WET_FROM = 70;
    private static final int MOISTURE_BOUND = 100;
    private static final int MIN_WIDTH = 3;
    private static final int MAX_WIDTH = 8;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 3;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    /** The readings of (0, 0), (1, 0) and (2, 0) in cases 0 to 4. */
    private static final List<List<Integer>> PINNED = List.of(List.of(30, 29, 70), List.of(69, 99, 0), List.of(5, 12, 28), List.of(85, 70, 99),
            List.of(30, 50, 69));

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width = index == SMALLEST_CASE ? MIN_WIDTH : index == LARGEST_CASE ? MAX_WIDTH : rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = index == SMALLEST_CASE ? MIN_HEIGHT : index == LARGEST_CASE ? MAX_HEIGHT : rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        int[] readings = new int[TILES];
        for (int x = 0; x < TILES; x++) {
            readings[x] = index < PINNED.size() ? PINNED.get(index).get(x) : rng.nextInt(MOISTURE_BOUND);
        }
        Plot plot = Plot.of(width, height);
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                plot = plot.withMoisture(x, y, y == ROW && x < TILES ? readings[x] : rng.nextInt(MOISTURE_BOUND));
            }
        }
        String label = "the tiles with moisture " + readings[0] + ", " + readings[1] + " and " + readings[2];
        return new Case(label, plot, Call.run());
    }

    /**
     * The field the island replays: moistures 20, 50 and 80 on the three tiles, so a carrot, wheat and corn each have their turn.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        Plot plot = Plot.of(5, 2).withMoisture(0, ROW, 20).withMoisture(1, ROW, 50).withMoisture(2, ROW, 80);
        return new Case("the tiles with moisture 20, 50 and 80", plot, Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("planted-by-moisture", "Wrong crop", ClassifyMoistureChecks::plantedByMoisture),
                new Check("nothing-else-planted", "Extra planting", ClassifyMoistureChecks::nothingElsePlanted));
    }

    private static Crop cropFor(int moisture) {
        return moisture < DRY_BELOW ? Crop.CARROT : moisture < WET_FROM ? Crop.WHEAT : Crop.CORN;
    }

    private static String band(int moisture) {
        return moisture < DRY_BELOW ? "below " + DRY_BELOW : moisture < WET_FROM ? "from " + DRY_BELOW + " to " + (WET_FROM - 1) : WET_FROM + " or more";
    }

    /** "a carrot", "wheat", "corn": a wanted crop as the sentence "plant ... there" needs it. */
    private static String withArticle(Crop crop) {
        return crop == Crop.CARROT ? "a " + Values.crop(crop) : Values.crop(crop);
    }

    /** Each of the three tiles holds the one crop its moisture asks for. */
    private static void plantedByMoisture(CaseState state, CheckResult result) {
        for (int x = 0; x < TILES; x++) {
            int moisture = state.plot().moistureAt(x, ROW);
            Crop wanted = cropFor(moisture);
            Crop after = state.cropAt(x, ROW);
            if (after == Crop.NONE) {
                result.fail("your code left " + Values.tile(x, ROW) + " empty; its moisture is " + moisture + ", so plant " + withArticle(wanted) + " there");
                return;
            }
            if (after != wanted) {
                result.fail("your code planted " + Values.crop(after) + " on " + Values.tile(x, ROW) + ", where the moisture is " + moisture + "; plant "
                        + withArticle(wanted) + " where the moisture is " + band(moisture));
                return;
            }
        }
        result.pass();
    }

    /** Every tile but the three stays empty. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                boolean target = y == ROW && x < TILES;
                Crop crop = state.cropAt(x, y);
                if (!target && crop != Crop.NONE) {
                    result.fail("your code also planted " + Values.crop(crop) + " on " + Values.tile(x, y) + "; plant only on " + Values.tile(0, ROW) + ", "
                            + Values.tile(1, ROW) + " and " + Values.tile(2, ROW));
                    return;
                }
            }
        }
        result.pass();
    }

    /** On each of the 3 tiles of row 0 the crop its moisture asks for, every other tile empty. */
    @Override
    public Crop[] expectedField(Case kase) {
        Crop[] field = ObjectiveChecks.emptyField(kase);
        for (int x = 0; x < TILES; x++) {
            field[ROW * kase.plot().width() + x] = cropFor(kase.plot().moistureAt(x, ROW));
        }
        return field;
    }
}
