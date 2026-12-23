package farmbots.islands.markettown;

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
 * threshold-count (Market Town, IB B2.2.2 arrays): the player's Strategy declares needCharge, chargedTotal and
 * allCharged, each taking the drones' battery levels (0 to 100) as an int[], and the harness calls them itself
 * (wrapper none). A level below 50 needs charging; 50 itself is charged. Case i calls the methods in turn, so
 * each gets 8 of the 24 cases; each check judges only its method's cases and grades the returned value.
 *
 * <p>Rounds (case index / 3), the same on every seed: round 0 is one level and round 1 twelve (the extremes);
 * round 2 holds a level of exactly 50 (with a 49 beside it for the counts, and every level charged for
 * allCharged), so a test of <= 50 fails; round 3 has every level charged and round 4 none; rounds 5 and 6 pin
 * the level the method must notice at the last index and at index 0, so a loop that skips either fails;
 * round 7 is random. allCharged is true in rounds 0, 2 and 3 and false in the others.
 */
public final class ThresholdCountChecks implements ObjectiveChecks {
    private static final String NEED_CHARGE = "needCharge";
    private static final String CHARGED_TOTAL = "chargedTotal";
    private static final String ALL_CHARGED = "allCharged";
    /** Case i calls METHODS.get(i % 3). */
    private static final List<String> METHODS = List.of(NEED_CHARGE, CHARGED_TOTAL, ALL_CHARGED);
    private static final int CHARGED = 50;
    private static final int EMPTY = 0;
    private static final int FULL = 100;
    private static final int MOST_LEVELS = 12;
    private static final int ONE_LEVEL_ROUND = 0;
    private static final int MOST_LEVELS_ROUND = 1;
    private static final int FIFTY_ROUND = 2;
    private static final int ALL_CHARGED_ROUND = 3;
    private static final int NONE_CHARGED_ROUND = 4;
    private static final int LAST_PINNED_ROUND = 5;
    private static final int FIRST_PINNED_ROUND = 6;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int round = index / METHODS.size();
        int[] levels = levels(rng, method, round);
        return new Case("the battery levels " + Values.list(levels), Plot.of(levels.length, 1), Call.method(method, Call.of(levels)));
    }

    private static int low(CaseRng rng) {
        return rng.nextInt(EMPTY, CHARGED);
    }

    private static int charged(CaseRng rng) {
        return rng.nextInt(CHARGED, FULL + 1);
    }

    private static int[] mixed(CaseRng rng, int length) {
        int[] levels = new int[length];
        for (int i = 0; i < length; i++) {
            levels[i] = rng.nextBoolean() ? low(rng) : charged(rng);
        }
        return levels;
    }

    private static int[] allCharged(CaseRng rng, int length) {
        int[] levels = new int[length];
        for (int i = 0; i < length; i++) {
            levels[i] = charged(rng);
        }
        return levels;
    }

    private static int[] levels(CaseRng rng, String method, int round) {
        boolean all = method.equals(ALL_CHARGED);
        switch (round) {
            case ONE_LEVEL_ROUND:
                return new int[] {method.equals(NEED_CHARGE) ? low(rng) : charged(rng)};
            case MOST_LEVELS_ROUND:
                return mixed(rng, MOST_LEVELS);
            case FIFTY_ROUND:
                return fifty(rng, all);
            case ALL_CHARGED_ROUND:
                return allCharged(rng, rng.nextInt(2, MOST_LEVELS + 1));
            case NONE_CHARGED_ROUND: {
                int[] levels = new int[rng.nextInt(2, MOST_LEVELS + 1)];
                for (int i = 0; i < levels.length; i++) {
                    levels[i] = low(rng);
                }
                return levels;
            }
            case LAST_PINNED_ROUND:
            case FIRST_PINNED_ROUND: {
                int[] levels = all ? allCharged(rng, rng.nextInt(2, MOST_LEVELS + 1)) : mixed(rng, rng.nextInt(2, MOST_LEVELS + 1));
                int at = round == LAST_PINNED_ROUND ? levels.length - 1 : 0;
                levels[at] = method.equals(CHARGED_TOTAL) ? charged(rng) : low(rng);
                return levels;
            }
            default:
                return mixed(rng, rng.nextInt(2, MOST_LEVELS + 1));
        }
    }

    /** A 50 on the line: for allCharged every other level is charged too (the answer is true); otherwise a 49 sits elsewhere. */
    private static int[] fifty(CaseRng rng, boolean all) {
        int length = rng.nextInt(3, MOST_LEVELS + 1);
        int[] levels = all ? allCharged(rng, length) : mixed(rng, length);
        int at = rng.nextInt(length);
        levels[at] = CHARGED;
        if (!all) {
            levels[(at + 1 + rng.nextInt(length - 1)) % length] = CHARGED - 1;
        }
        return levels;
    }

    /** run.call.expected: the count below 50, the total of 50 or more, or whether none is below 50, by method, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[] levels = kase.call().args().get(0).intArray();
        int low = 0;
        int total = 0;
        for (int level : levels) {
            if (level < CHARGED) {
                low++;
            } else {
                total += level;
            }
        }
        String method = kase.call().name();
        if (method.equals(NEED_CHARGE)) {
            return low;
        }
        if (method.equals(CHARGED_TOTAL)) {
            return total;
        }
        if (method.equals(ALL_CHARGED)) {
            return low == 0;
        }
        return null;
    }

    /** The shown battery row: five levels, two of them below 50, so needCharge is 2. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] levels = {80, 30, 65, 40, 90};
        return new Case("the levels " + Values.list(levels), Plot.of(levels.length, 1), Call.method(NEED_CHARGE, Call.of(levels)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("low-levels-counted", "Wrong count", ThresholdCountChecks::lowLevelsCounted),
                new Check("charged-levels-added", "Wrong total", ThresholdCountChecks::chargedLevelsAdded),
                new Check("all-charged-answered", "Wrong answer", ThresholdCountChecks::allChargedAnswered));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    /** The levels as the harness passed them (the method may have changed its own copy). */
    private static int[] levels(CaseState state) {
        return state.call().args().get(0).intArray();
    }

    /** needCharge returns how many levels are below 50. */
    private static void lowLevelsCounted(CaseState state, CheckResult result) {
        if (!judges(state, NEED_CHARGE, result)) {
            return;
        }
        int low = 0;
        for (int level : levels(state)) {
            if (level < CHARGED) {
                low++;
            }
        }
        int got = state.returnedInt();
        if (got == low) {
            result.pass();
            return;
        }
        result.fail("your needCharge method returned " + got + ", but " + Values.count(low, "level is", "levels are")
                + " below 50; count each level under 50, and leave out 50 itself");
    }

    /** chargedTotal returns the levels of 50 or more, added together. */
    private static void chargedLevelsAdded(CaseState state, CheckResult result) {
        if (!judges(state, CHARGED_TOTAL, result)) {
            return;
        }
        int total = 0;
        for (int level : levels(state)) {
            if (level >= CHARGED) {
                total += level;
            }
        }
        int got = state.returnedInt();
        if (got == total) {
            result.pass();
            return;
        }
        result.fail("your chargedTotal method returned " + got + ", but the levels of 50 or more add up to " + total
                + "; add only the levels that are 50 or more, 50 itself included");
    }

    /** allCharged returns true exactly when no level is below 50. */
    private static void allChargedAnswered(CaseState state, CheckResult result) {
        if (!judges(state, ALL_CHARGED, result)) {
            return;
        }
        int[] levels = levels(state);
        int lowAt = -1;
        for (int i = levels.length - 1; i >= 0; i--) {
            if (levels[i] < CHARGED) {
                lowAt = i;
            }
        }
        boolean answer = lowAt < 0;
        boolean got = state.returnedBoolean();
        if (got == answer) {
            result.pass();
            return;
        }
        result.fail("your allCharged method returned " + got + ", but " + (answer ? "no level is below 50"
                : "the level " + levels[lowAt] + " at index " + lowAt + " is below 50") + "; return true only when every level is 50 or more");
    }
}
