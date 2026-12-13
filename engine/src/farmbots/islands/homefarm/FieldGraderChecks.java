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
 * field-grader (Home Farm, IB B2.3.2 chained selection): farm.moisture()[0] holds the field's score, 0 to 100.
 * Grade it (90 or more an A, 80 or more a B, 70 or more a C, anything lower an F), then act on the grade: plant
 * on the empty (0, 0) a pumpkin for an A, corn for a B, wheat for a C and nothing for an F; for an A or a B only,
 * move east and harvest the ripe crop on (1, 0).
 *
 * <p>Cases 0 to 7 pin the scores at the grade edges: 100 and 0 (the extremes), then 90, 89, 80, 79, 70 and 69,
 * so a ladder tested in the wrong order or with > instead of >= fails one of them. Every other case draws a
 * score from 0 to 100. The crop on (1, 0) is ripe and random. Field size does not change the task; case 0 is the
 * smallest field (2 by 1) and case 1 the largest (8 by 3). The checks read the crops the run left (engine
 * state), comparing them, and the ticks they were planted, with the case's plot; watch() is never graded.
 */
public final class FieldGraderChecks implements ObjectiveChecks {
    private static final int ROW = 0;
    private static final int PLANT_X = 0;
    private static final int HARVEST_X = 1;
    private static final int A_FROM = 90;
    private static final int B_FROM = 80;
    private static final int C_FROM = 70;
    private static final int MAX_SCORE = 100;
    private static final int MIN_WIDTH = 2;
    private static final int MAX_WIDTH = 8;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 3;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final List<Integer> PINNED_SCORES = List.of(100, 0, 90, 89, 80, 79, 70, 69);
    private static final List<Crop> CROPS = List.of(Crop.WHEAT, Crop.CORN, Crop.PUMPKIN, Crop.CARROT);

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width = index == SMALLEST_CASE ? MIN_WIDTH : index == LARGEST_CASE ? MAX_WIDTH : rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = index == SMALLEST_CASE ? MIN_HEIGHT : index == LARGEST_CASE ? MAX_HEIGHT : rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        int score = index < PINNED_SCORES.size() ? PINNED_SCORES.get(index) : rng.nextInt(0, MAX_SCORE + 1);
        return kase(width, height, score, CROPS.get(rng.nextInt(CROPS.size())));
    }

    /**
     * The field the island replays: always a score of 80 or more (an A or a B), so a correct program plants on (0, 0),
     * moves east and harvests (1, 0), and the player watches Bossy act (founder ruling 2026-12-13). The hidden cases
     * keep the F scores, where a correct program does nothing.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int width = rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        int score = rng.nextInt(B_FROM, MAX_SCORE + 1);
        return kase(width, height, score, CROPS.get(rng.nextInt(CROPS.size())));
    }

    private static Case kase(int width, int height, int score, Crop ripe) {
        Plot plot = Plot.of(width, height).withMoistureReadings(score).withCrop(HARVEST_X, ROW, ripe, -ripe.growTicks());
        return new Case("the field with score " + score, plot, Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("planted-for-the-grade", "Wrong crop for the grade", FieldGraderChecks::plantedForTheGrade),
                new Check("harvested-for-a-or-b", "Wrong harvest", FieldGraderChecks::harvestedForAOrB),
                new Check("nothing-else-planted", "Extra planting", FieldGraderChecks::nothingElsePlanted));
    }

    private static int score(CaseState state) {
        return state.plot().moistureReadings()[0];
    }

    private static char grade(int score) {
        return score >= A_FROM ? 'A' : score >= B_FROM ? 'B' : score >= C_FROM ? 'C' : 'F';
    }

    /** "a score of 85 is a B": why the grade asks for what it asks. */
    private static String because(int score) {
        char grade = grade(score);
        return "a score of " + score + " is " + (grade == 'A' || grade == 'F' ? "an " : "a ") + grade;
    }

    /** The crop an A, B or C earns; Crop.NONE for an F. */
    private static Crop cropFor(char grade) {
        return grade == 'A' ? Crop.PUMPKIN : grade == 'B' ? Crop.CORN : grade == 'C' ? Crop.WHEAT : Crop.NONE;
    }

    /** "a pumpkin", "corn", "wheat": a crop as the sentence "plant ... there" needs it. */
    private static String withArticle(Crop crop) {
        return crop == Crop.PUMPKIN ? "a " + Values.crop(crop) : Values.crop(crop);
    }

    /** (0, 0) holds the grade's crop, or stays empty for an F. */
    private static void plantedForTheGrade(CaseState state, CheckResult result) {
        int score = score(state);
        Crop wanted = cropFor(grade(score));
        Crop after = state.cropAt(PLANT_X, ROW);
        String tile = Values.tile(PLANT_X, ROW);
        if (wanted == Crop.NONE && after != Crop.NONE) {
            result.fail("your code planted " + Values.crop(after) + " on " + tile + "; " + because(score) + ", so leave " + tile + " empty");
            return;
        }
        if (after == Crop.NONE && wanted != Crop.NONE) {
            result.fail("your code left " + tile + " empty; " + because(score) + ", so plant " + withArticle(wanted) + " there");
            return;
        }
        if (after != wanted) {
            result.fail("your code planted " + Values.crop(after) + " on " + tile + "; " + because(score) + ", so plant " + withArticle(wanted) + " there");
            return;
        }
        result.pass();
    }

    /** For an A or a B the crop on (1, 0) was harvested and nothing replaced it; for a C or an F it is as the case began. */
    private static void harvestedForAOrB(CaseState state, CheckResult result) {
        int score = score(state);
        char grade = grade(score);
        Crop before = state.plot().cropAt(HARVEST_X, ROW);
        Crop after = state.cropAt(HARVEST_X, ROW);
        boolean untouched = after == before && state.plantedAt(HARVEST_X, ROW) == state.plot().plantedAt(HARVEST_X, ROW);
        String tile = Values.tile(HARVEST_X, ROW);
        if (grade == 'A' || grade == 'B') {
            if (untouched) {
                result.fail("your code left the " + Values.crop(before) + " on " + tile + "; " + because(score) + ", so harvest it");
                return;
            }
            if (after != Crop.NONE) {
                result.fail("your code harvested the " + Values.crop(before) + " on " + tile + ", then planted " + Values.crop(after)
                        + " there; this task only harvests it");
                return;
            }
        } else if (!untouched) {
            result.fail("your code harvested the " + Values.crop(before) + " on " + tile + "; " + because(score) + ", so leave it");
            return;
        }
        result.pass();
    }

    /** Every tile but (0, 0) and (1, 0) stays empty. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                boolean taskTile = y == ROW && (x == PLANT_X || x == HARVEST_X);
                Crop crop = state.cropAt(x, y);
                if (!taskTile && crop != Crop.NONE) {
                    result.fail("your code also planted " + Values.crop(crop) + " on " + Values.tile(x, y) + "; plant only on " + Values.tile(PLANT_X, ROW));
                    return;
                }
            }
        }
        result.pass();
    }
}
