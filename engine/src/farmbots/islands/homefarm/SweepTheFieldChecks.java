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
import java.util.Arrays;
import java.util.List;
import java.util.Set;

/**
 * sweep-the-field (Home Farm, IB B2.3.3 nested loops): plant wheat on every tile of an empty field, row by
 * row, from 3 by 2 to 8 by 6. Case 0 is the smallest field and case 1 the largest, on every seed (fix round 1,
 * finding 11); the others are random. Tiles start empty, so planting as instructed works (docs/bugs.md
 * "nested-loop rules": v1's tiles started as ripe wheat and planting threw).
 *
 * <p>Nesting is proven twice: the Gate's requiresNestedLoop rule (a loop inside a loop in code that runs,
 * from the structure facts) and runtime evidence here: at least half the plants ran 2 loops deep, or, since the
 * player may plant row 0 before the outer loop, at least as many as there are tiles below row 0 and east of
 * column 0 (2 of the 6 on the 3 by 2 field). Every plant is sampled ({@link #sampledApis()}), so plants made
 * after a case's first engine calls count too. A nested loop that exists but does no work (an empty inner loop,
 * or one in a branch that never runs) while a flat loop plants fails the evidence check; so does planting the
 * first rows from nested loops and the rest of the 8 by 6 field from a flat one.
 */
public final class SweepTheFieldChecks implements ObjectiveChecks {
    private static final int MIN_WIDTH = 3;
    private static final int MAX_WIDTH = 8;
    private static final int MIN_HEIGHT = 2;
    private static final int MAX_HEIGHT = 6;
    private static final int SMALLEST_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final int NESTED = 2;
    private static final String PLANT = "Drone.plant";
    private static final String HOW = "; plant each row from an inner loop, inside an outer loop that goes through the rows";

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width = index == SMALLEST_CASE ? MIN_WIDTH : index == LARGEST_CASE ? MAX_WIDTH : rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = index == SMALLEST_CASE ? MIN_HEIGHT : index == LARGEST_CASE ? MAX_HEIGHT : rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        return new Case("the " + width + " by " + height + " field", Plot.of(width, height), Call.run());
    }

    /**
     * The field the island replays: an empty 5 by 3 field, 3 rows, so Bossy visibly sweeps row after row.
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        return new Case("the 5 by 3 field", Plot.of(5, 3), Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("every-tile-planted", "Missed a tile", SweepTheFieldChecks::everyTilePlanted),
                new Check("nested-loops-used", "Loops not nested", SweepTheFieldChecks::nestedLoopsUsed));
    }

    /** nested-loops-used counts the plants, so every plant is sampled. */
    @Override
    public Set<String> sampledApis() {
        return Set.of(PLANT);
    }

    /** Wheat grows on every tile, checked row by row from the top. */
    private static void everyTilePlanted(CaseState state, CheckResult result) {
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                Crop crop = state.cropAt(x, y);
                if (crop == Crop.NONE) {
                    result.fail("your code left " + Values.tile(x, y) + " empty; plant wheat on every tile, row by row");
                    return;
                }
                if (crop != Crop.WHEAT) {
                    result.fail("your code planted " + Values.crop(crop) + " on " + Values.tile(x, y) + "; plant Crop.WHEAT on every tile");
                    return;
                }
            }
        }
        result.pass();
    }

    /**
     * Runtime evidence: at least one plant ran 2 loops deep, and as many as ran shallower or as many as a program needs
     * that plants row 0 before the outer loop and each later row's first tile before the inner one.
     */
    private static void nestedLoopsUsed(CaseState state, CheckResult result) {
        int all = state.sampledCalls(PLANT);
        int nested = state.sampledCallsInLoops(PLANT, NESTED);
        int rowZeroApart = (state.width() - 1) * (state.height() - 1);
        if (nested > 0 && nested >= Math.min(all - nested, rowZeroApart)) {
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

    /** Wheat on every tile. */
    @Override
    public Crop[] expectedField(Case kase) {
        Crop[] field = ObjectiveChecks.emptyField(kase);
        Arrays.fill(field, Crop.WHEAT);
        return field;
    }
}
