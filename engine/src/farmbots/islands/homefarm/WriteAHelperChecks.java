package farmbots.islands.homefarm;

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
 * write-a-helper (Home Farm, IB B2.3.4 methods): the player writes {@code int packs(int crops)}, how many full
 * packs of 6 the crops fill. The harness calls it with each case's crops (a HARNESS requiresMethod rule; wrapper
 * none) and grades what it returns; v1 graded the watched results of packs(20) and packs(45).
 *
 * <p>Crops run from 0 to 999. On every seed: case 0 is 0 crops and case 1 the most, 999; case 2 is an exact
 * number of packs and case 3 one crop short of one (rounding up or to the nearest pack miscounts it); case 4 is
 * 1 to 5 crops, too few for a pack. The rest are random.
 */
public final class WriteAHelperChecks implements ObjectiveChecks {
    private static final String METHOD = "packs";
    private static final int PACK = 6;
    private static final int MAX_CROPS = 999;
    private static final int NO_CROPS_CASE = 0;
    private static final int MOST_CROPS_CASE = 1;
    private static final int EXACT_PACKS_CASE = 2;
    private static final int ONE_SHORT_CASE = 3;
    private static final int UNDER_A_PACK_CASE = 4;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int crops;
        if (index == NO_CROPS_CASE) {
            crops = 0;
        } else if (index == MOST_CROPS_CASE) {
            crops = MAX_CROPS;
        } else if (index == EXACT_PACKS_CASE) {
            crops = PACK * rng.nextInt(1, MAX_CROPS / PACK + 1);
        } else if (index == ONE_SHORT_CASE) {
            crops = PACK * rng.nextInt(1, MAX_CROPS / PACK + 1) - 1;
        } else if (index == UNDER_A_PACK_CASE) {
            crops = rng.nextInt(1, PACK);
        } else {
            crops = rng.nextInt(MAX_CROPS + 1);
        }
        return new Case(METHOD + "(" + crops + ")", Plot.of(1, 1), Call.method(METHOD, Call.of(crops)));
    }

    /** run.call.expected: crops / 6, the value packsRight judges with. */
    @Override
    public Object expected(Case kase) {
        return kase.call().args().get(0).intValue() / PACK;
    }

    /**
     * The call the board shows: packs(20), the task's own example (3 full packs, 2 crops left over).
     */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int crops = 20;
        return new Case(METHOD + "(" + crops + ")", Plot.of(1, 1), Call.method(METHOD, Call.of(crops)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("packs-right", "Wrong result", WriteAHelperChecks::packsRight));
    }

    /** "27 crops fill 4 full packs of 6, with 3 left over", and the like for no pack and exact packs. */
    private static String explain(int crops) {
        int packs = crops / PACK;
        int left = crops % PACK;
        if (crops == 0) {
            return "0 crops fill no pack";
        }
        if (packs == 0) {
            return Values.count(crops, "crop", "crops") + " can't fill a pack of " + PACK;
        }
        if (left == 0) {
            return crops + " crops fill exactly " + Values.count(packs, "pack", "packs") + " of " + PACK;
        }
        return crops + " crops fill " + Values.count(packs, "full pack", "full packs") + " of " + PACK + ", with " + left + " left over";
    }

    /** packs returns crops / 6. */
    private static void packsRight(CaseState state, CheckResult result) {
        int crops = state.call().args().get(0).intValue();
        int expected = crops / PACK;
        int answer = state.returnedInt();
        if (answer != expected) {
            result.fail("your method returned " + answer + "; the right answer is " + expected + ": " + explain(crops));
            return;
        }
        result.pass();
    }
}
