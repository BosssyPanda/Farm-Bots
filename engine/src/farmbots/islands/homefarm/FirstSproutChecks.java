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
 * first-sprout (Home Farm, IB B2.3.1 sequence): plant wheat on (1, 0), (2, 0) and (3, 0) with a fixed
 * sequence of moves and plants. Each case is an empty field from 5 by 1 to 9 by 4, so the targets are
 * always on the field and a fourth tile east of them exists. The checks read the crops the run left
 * (engine state); watch() is never graded.
 */
public final class FirstSproutChecks implements ObjectiveChecks {
    private static final int FIRST_TARGET = 1;
    private static final int LAST_TARGET = 3;
    private static final int TARGET_ROW = 0;
    private static final int MIN_WIDTH = 5;
    private static final int MAX_WIDTH = 9;
    private static final int MIN_HEIGHT = 1;
    private static final int MAX_HEIGHT = 4;
    private static final String TARGETS = "(1, 0), (2, 0) and (3, 0)";

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int width = rng.nextInt(MIN_WIDTH, MAX_WIDTH + 1);
        int height = rng.nextInt(MIN_HEIGHT, MAX_HEIGHT + 1);
        return new Case("the " + width + " by " + height + " field", Plot.of(width, height), Call.run());
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("targets-planted", "Missing wheat", FirstSproutChecks::targetsPlanted),
                new Check("nothing-else-planted", "Extra planting", FirstSproutChecks::nothingElsePlanted));
    }

    private static boolean isTarget(int x, int y) {
        return y == TARGET_ROW && x >= FIRST_TARGET && x <= LAST_TARGET;
    }

    /** Wheat grows on each target. */
    private static void targetsPlanted(CaseState state, CheckResult result) {
        for (int x = FIRST_TARGET; x <= LAST_TARGET; x++) {
            Crop crop = state.cropAt(x, TARGET_ROW);
            if (crop == Crop.NONE) {
                result.fail("your code left " + Values.tile(x, TARGET_ROW) + " without wheat; move east, then plant, once for each of " + TARGETS);
                return;
            }
            if (crop != Crop.WHEAT) {
                result.fail("your code planted " + Values.crop(crop) + " on " + Values.tile(x, TARGET_ROW) + "; plant Crop.WHEAT on " + TARGETS);
                return;
            }
        }
        result.pass();
    }

    /** Every tile but the targets stays empty. */
    private static void nothingElsePlanted(CaseState state, CheckResult result) {
        for (int y = 0; y < state.height(); y++) {
            for (int x = 0; x < state.width(); x++) {
                if (!isTarget(x, y) && state.cropAt(x, y) != Crop.NONE) {
                    result.fail("your code also planted " + Values.tile(x, y) + "; plant only " + TARGETS);
                    return;
                }
            }
        }
        result.pass();
    }

    /** Wheat on the targets, every other tile empty. */
    @Override
    public Crop[] expectedField(Case kase) {
        Crop[] field = ObjectiveChecks.emptyField(kase);
        for (int x = FIRST_TARGET; x <= LAST_TARGET; x++) {
            field[TARGET_ROW * kase.plot().width() + x] = Crop.WHEAT;
        }
        return field;
    }
}
