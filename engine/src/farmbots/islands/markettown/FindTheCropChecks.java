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
 * find-the-crop (Market Town, IB B2.4.2 linear search): the harness calls int foundIndex(String[] crops, String target)
 * with each case's stalls (the crop each one sells, from stall 0) and a target crop, and grades the index it returns:
 * the first stall that sells the target, or -1 when none does. The checks read only the call's own arguments and the
 * return value.
 *
 * <p>Case 0 is a single stall that sells the target; case 1 is 12 stalls with the target only on the last, so a loop
 * that stops one stall short fails; case 2 lacks the target; case 3 holds it on 2 or 3 stalls, so a search that keeps
 * the last match fails. The other cases have 2 to 12 stalls, with the target missing, on one stall or on several. The
 * target is a String object of its own, equal to a stall's name but never the same object, so comparing names with ==
 * instead of equals() finds nothing.
 */
public final class FindTheCropChecks implements ObjectiveChecks {
    private static final String METHOD = "foundIndex";
    private static final List<String> NAMES = List.of("wheat", "corn", "pumpkin", "carrot", "beet", "melon", "onion", "kale");
    private static final int MIN_STALLS = 2;
    private static final int MAX_STALLS = 12;
    private static final int MIN_REPEATS = 2;
    private static final int MAX_REPEATS = 3;
    private static final int ONE_STALL_CASE = 0;
    private static final int LARGEST_CASE = 1;
    private static final int MISSING_CASE = 2;
    private static final int REPEATED_CASE = 3;
    private static final int MISSING = 0;
    private static final int ONCE = 1;
    private static final int REPEATED = 2;
    private static final int KINDS = 3;
    private static final int CROPS_ARG = 0;
    private static final int TARGET_ARG = 1;
    private static final int NOT_FOUND = -1;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        int target = rng.nextInt(NAMES.size());
        int size = index == ONE_STALL_CASE ? 1 : index == LARGEST_CASE ? MAX_STALLS : rng.nextInt(MIN_STALLS, MAX_STALLS + 1);
        int kind = kind(index, rng);
        String[] stalls = new String[size];
        for (int i = 0; i < size; i++) {
            stalls[i] = NAMES.get(otherThan(target, rng));
        }
        if (kind == ONCE) {
            int at = index == ONE_STALL_CASE ? 0 : index == LARGEST_CASE ? size - 1 : rng.nextInt(size);
            stalls[at] = NAMES.get(target);
        } else if (kind == REPEATED) {
            int[] order = rng.shuffle(positions(size));
            int repeats = Math.min(size, rng.nextInt(MIN_REPEATS, MAX_REPEATS + 1));
            for (int k = 0; k < repeats; k++) {
                stalls[order[k]] = NAMES.get(target);
            }
        }
        // Equal to the stall names but never the same object: == finds no stall, equals() does.
        String asked = new String(NAMES.get(target));
        String label = "the stalls " + Values.strings(stalls) + " and target \"" + asked + "\"";
        return new Case(label, field(), Call.method(METHOD, Call.of(stalls), Call.of(asked)));
    }

    /** Whether case index lacks the target, holds it once or holds it on several stalls: pinned for cases 0 to 3. */
    private static int kind(int index, CaseRng rng) {
        if (index == ONE_STALL_CASE || index == LARGEST_CASE) {
            return ONCE;
        }
        if (index == MISSING_CASE) {
            return MISSING;
        }
        return index == REPEATED_CASE ? REPEATED : rng.nextInt(KINDS);
    }

    /** A random name's index, never target's. */
    private static int otherThan(int target, CaseRng rng) {
        int other = rng.nextInt(NAMES.size() - 1);
        return other >= target ? other + 1 : other;
    }

    /** 0, 1, ..., size - 1. */
    private static int[] positions(int size) {
        int[] positions = new int[size];
        for (int i = 0; i < size; i++) {
            positions[i] = i;
        }
        return positions;
    }

    /** The search reads only its arguments; the harness still runs it on a field, the smallest one, built per case. */
    private static Plot field() {
        return Plot.of(1, 1);
    }

    /** run.call.expected: the first stall that sells the target, or -1 when none does, as the two checks judge together. */
    @Override
    public Object expected(Case kase) {
        return firstStall(kase.call());
    }

    /** The shown stalls: corn is sold on stalls 1 and 2, so the first one, 1, is the answer. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        String[] stalls = {"beet", "corn", "corn"};
        // Equal to a stall's name but never the same object, as in makeCase.
        String asked = new String("corn");
        String label = "the stalls " + Values.strings(stalls) + " and target \"" + asked + "\"";
        return new Case(label, field(), Call.method(METHOD, Call.of(stalls), Call.of(asked)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("found-the-first-stall", "Wrong stall", FindTheCropChecks::foundTheFirstStall),
                new Check("minus-one-when-missing", "Missing crop", FindTheCropChecks::minusOneWhenMissing));
    }

    /** The first stall in the call's own arguments that sells the target, or NOT_FOUND. */
    private static int firstStall(CaseState state) {
        return firstStall(state.call());
    }

    private static int firstStall(Call call) {
        String[] stalls = call.args().get(CROPS_ARG).stringArray();
        String target = call.args().get(TARGET_ARG).stringValue();
        for (int i = 0; i < stalls.length; i++) {
            if (stalls[i].equals(target)) {
                return i;
            }
        }
        return NOT_FOUND;
    }

    /** When some stall sells the target, the method returned the first one. */
    private static void foundTheFirstStall(CaseState state, CheckResult result) {
        int first = firstStall(state);
        int answer = state.returnedInt();
        if (first == NOT_FOUND || answer == first) {
            result.pass();
            return;
        }
        result.fail("your method returned " + answer + ", but the first stall that sells it is " + first
                + "; check the stalls in turn from index 0, comparing names with equals()");
    }

    /** When no stall sells the target, the method returned -1. */
    private static void minusOneWhenMissing(CaseState state, CheckResult result) {
        int answer = state.returnedInt();
        if (firstStall(state) != NOT_FOUND || answer == NOT_FOUND) {
            result.pass();
            return;
        }
        String target = state.call().args().get(TARGET_ARG).stringValue();
        result.fail("your method returned " + answer + ", but no stall sells \"" + target + "\"; return -1 when the search ends without a match");
    }
}
