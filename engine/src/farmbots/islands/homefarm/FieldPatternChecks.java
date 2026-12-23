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
 * field-pattern, "Triangular Nursery" (Home Farm, IB B2.3.3 nested loops whose inner limit depends on the outer
 * counter): on an empty field, plant a left-aligned triangle of wheat, row y holding y + 1 seedlings on (0, y)
 * to (y, y), and nothing else. v1 only counted the seedlings with watch(); here they are planted and graded as
 * engine state.
 *
 * <p>Fields have 3 to 8 rows and are at least as wide as tall, up to 12. Case 0 is the 3 by 3 field (the last
 * row fills it, so a move east after the row's last seedling leaves the field) and case 1 the 12 by 8, on every
 * seed; the others are random. Runtime evidence, as in sweep-the-field: at least half the plants ran 2 loops
 * deep (every plant is sampled). With 3 rows or more, a program that plants each row's first seedling before
 * its inner loop still passes: 3 of its 6 plants are nested.
 */
public final class FieldPatternChecks implements ObjectiveChecks {
    private static final int MIN_HEIGHT = 3;
    private static final int MAX_HEIGHT = 8;
    private static final int MAX_WIDTH = 12;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final int NESTED = 2;
    private static final String PLANT = "Drone.plant";
    private static final String HOW = "; plant each row from an inner loop, inside an outer loop that goes through the rows";

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int height;
        int width;
        if (index == SMALLEST_CASE) {
            height = MIN_HEIGHT;
            width = MIN_HEIGHT;
        } else if (index == LARGEST_CASE) {
            height = MAX_HEIGHT;
            width = MAX_WIDTH;
        } else {
            height = rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
            width = rng.nextInt(height, MAX_WIDTH + 1);
        }
        return new Case("the " + width + " by " + height + " field", Plot.of(width, height), Call.run());
    }

    /**
     * The field the island replays: an empty 5 by 4 field, so the triangle has rows of 1, 2, 3 and 4 seedlings.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case("the 5 by 4 field", Plot.of(5, 4), Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("triangle-planted", "Missed a seedling", FieldPatternChecks::trianglePlanted),
                new Check("nothing-else-planted", "Extra planting", FieldPatternChecks::nothingElsePlanted),
                new Check("nested-loops-used", "Loops not nested", FieldPatternChecks::nestedLoopsUsed));
    }

    /** nested-loops-used counts the plants, so every plant is sampled. */
    @Override
    public Set<String> sampledApis() {
        return Set.of(PLANT);
    }

    /** What row y holds: "1 seedling, on (0, 0)", "2 seedlings, on (0, 1) and (1, 1)", "4 seedlings, from (0, 3) to (3, 3)". */
    private static String row(int y) {
        if (y == 0) {
            return "1 seedling, on " + Values.tile(0, 0);
        }
        String count = Values.count(y + 1, "seedling", "seedlings");
        if (y == 1) {
            return count + ", on " + Values.tile(0, 1) + " and " + Values.tile(1, 1);
        }
        return count + ", from " + Values.tile(0, y) + " to " + Values.tile(y, y);
    }

    /** Wheat grows on every tile of the triangle, checked row by row from the top. */
    private static void trianglePlanted(CaseState state, CheckResult result) {
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x <= y; x++) {
                Crop crop = state.cropAt(x, y);
                if (crop == Crop.NONE) {
                    result.fail("your code left " + Values.tile(x, y) + " empty; row " + y + " needs " + row(y));
                    return;
                }
                if (crop != Crop.WHEAT) {
                    result.fail("your code planted " + Values.crop(crop) + " on " + Values.tile(x, y) + "; plant Crop.WHEAT seedlings");
                    return;
                }
            }
        }
        result.pass();
    }

    /** Every tile east of the triangle stays empty, checked row by row from the top. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        for (int y = 0; y < state.height(); y++) {
            for (int x = y + 1; x < state.width(); x++) {
                if (state.cropAt(x, y) != Crop.NONE) {
                    result.fail("your code also planted " + Values.tile(x, y) + "; row " + y + " gets only " + row(y));
                    return;
                }
            }
        }
        result.pass();
    }

    /** Runtime evidence: at least as many plants ran 2 loops deep as ran shallower, and at least one did. */
    private static void nestedLoopsUsed(CaseState state, CheckResult result) {
        int all = state.sampledCalls(PLANT);
        int nested = state.sampledCallsInLoops(PLANT, NESTED);
        if (nested > 0 && nested >= all - nested) {
            result.pass();
            return;
        }
        if (all == 0) {
            result.fail("your code never called drone.plant" + HOW);
            return;
        }
        result.fail("your code called drone.plant " + Values.count(all, "time", "times") + ", but " + (nested == 0 ? "none" : "only " + nested)
                + " of those calls ran inside a loop that sits inside another loop" + HOW);
    }

    /** Wheat on every tile of the triangle (x up to y on row y), every other tile empty. */
    @Override
    public Crop[] expectedField(Case kase) {
        Crop[] field = ObjectiveChecks.emptyField(kase);
        int width = kase.plot().width();
        for (int y = 0; y < kase.plot().height(); y++) {
            for (int x = 0; x <= y && x < width; x++) {
                field[y * width + x] = Crop.WHEAT;
            }
        }
        return field;
    }
}
