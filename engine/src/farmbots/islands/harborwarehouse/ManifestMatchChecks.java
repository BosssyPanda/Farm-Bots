package farmbots.islands.harborwarehouse;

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

/**
 * manifest-match (Harbor Warehouse, IB B4.1.5 sets): two docks each list crate labels (1 to 12, a label may be
 * listed more than once, 0 to 10 labels per list). The player's Strategy declares four methods, each taking
 * {@code (int[] first, int[] second)}: {@code int shared} (different labels in both lists: intersection),
 * {@code int either} (different labels in at least one: union), {@code int onlyFirst} (different labels in first
 * and not in second: difference) and {@code boolean covers} (every label of second is in first: subset; an empty
 * second list is covered). The harness calls them itself (wrapper none): case i calls METHODS.get(i % 4) in the
 * order shared, either, onlyFirst, covers, six cases each, and each check judges only its own method's cases.
 *
 * <p>Rounds (case index / 4), the same two lists for all four methods' shape on every seed: round 0 both lists
 * empty; round 1 the same 3 to 5 different labels in both lists, each list shuffled and with one or two labels
 * repeated; round 2 nothing in common (first from 1 to 6 with its first label listed twice, so counting a label once is tested, second from 7 to 12, both not empty); round 3 second is
 * a smaller part of first with one label repeated, and first has a label second lacks; rounds 4 and 5 are
 * random. The reference counts with boolean arrays indexed by label, so no set order is ever used.
 */
public final class ManifestMatchChecks implements ObjectiveChecks {
    private static final String SHARED = "shared";
    private static final String EITHER = "either";
    private static final String ONLY_FIRST = "onlyFirst";
    private static final String COVERS = "covers";
    /** Case i calls METHODS.get(i % 4). */
    private static final List<String> METHODS = List.of(SHARED, EITHER, ONLY_FIRST, COVERS);
    private static final int MOST_LABEL = 12;
    private static final int MOST_LENGTH = 10;
    private static final int HALF_LABEL = 6;
    private static final int EMPTY_ROUND = 0;
    private static final int SAME_LABELS_ROUND = 1;
    private static final int NOTHING_SHARED_ROUND = 2;
    private static final int SMALLER_PART_ROUND = 3;

    @Override
    public Case makeCase(CaseRng rng, int index) {
        String method = METHODS.get(index % METHODS.size());
        int[][] lists = lists(rng, index / METHODS.size());
        int[] first = lists[0];
        int[] second = lists[1];
        return new Case("the first list " + Values.list(first) + " and the second list " + Values.list(second),
                Plot.of(1, 1), Call.method(method, Call.of(first), Call.of(second)));
    }

    private static int[][] lists(CaseRng rng, int round) {
        switch (round) {
            case EMPTY_ROUND:
                return new int[][] {new int[0], new int[0]};
            case SAME_LABELS_ROUND: {
                int[] labels = pick(rng, rng.nextInt(3, 6));
                int[] first = withRepeats(rng, labels);
                int[] second = withRepeats(rng, labels);
                return new int[][] {first, second};
            }
            case NOTHING_SHARED_ROUND: {
                int[] first = within(rng, rng.nextInt(2, HALF_LABEL + 1), 1, HALF_LABEL + 1);
                first[1] = first[0];
                int[] second = within(rng, rng.nextInt(1, HALF_LABEL + 1), HALF_LABEL + 1, MOST_LABEL + 1);
                return new int[][] {first, second};
            }
            case SMALLER_PART_ROUND: {
                int[] labels = pick(rng, rng.nextInt(4, 7));
                int part = rng.nextInt(2, labels.length);
                int[] smaller = new int[part + 1];
                for (int i = 0; i < part; i++) {
                    smaller[i] = labels[i];
                }
                smaller[part] = labels[0];
                int[] first = rng.shuffle(labels);
                int[] second = rng.shuffle(smaller);
                return new int[][] {first, second};
            }
            default: {
                int[] first = within(rng, rng.nextInt(MOST_LENGTH + 1), 1, MOST_LABEL + 1);
                int[] second = within(rng, rng.nextInt(MOST_LENGTH + 1), 1, MOST_LABEL + 1);
                return new int[][] {first, second};
            }
        }
    }

    /** count different labels from 1 to MOST_LABEL (count is at most MOST_LABEL), in a shuffled order. */
    private static int[] pick(CaseRng rng, int count) {
        int[] all = new int[MOST_LABEL];
        for (int i = 0; i < MOST_LABEL; i++) {
            all[i] = i + 1;
        }
        return Arrays.copyOf(rng.shuffle(all), count);
    }

    /** The labels plus one or two repeats of labels already there, shuffled. */
    private static int[] withRepeats(CaseRng rng, int[] labels) {
        int extra = rng.nextInt(1, 3);
        int[] out = new int[labels.length + extra];
        for (int i = 0; i < labels.length; i++) {
            out[i] = labels[i];
        }
        for (int i = 0; i < extra; i++) {
            out[labels.length + i] = labels[rng.nextInt(labels.length)];
        }
        return rng.shuffle(out);
    }

    /** length labels, each from lo (inclusive) to hi (exclusive); repeats happen. */
    private static int[] within(CaseRng rng, int length, int lo, int hi) {
        int[] out = new int[length];
        for (int i = 0; i < length; i++) {
            out[i] = rng.nextInt(lo, hi);
        }
        return out;
    }

    /** present[label] is true when the list holds the label; labels are 1 to MOST_LABEL. */
    private static boolean[] present(int[] list) {
        boolean[] in = new boolean[MOST_LABEL + 1];
        for (int label : list) {
            if (label >= 1 && label <= MOST_LABEL) {
                in[label] = true;
            }
        }
        return in;
    }

    private static int shared(int[] first, int[] second) {
        boolean[] a = present(first);
        boolean[] b = present(second);
        int count = 0;
        for (int label = 1; label <= MOST_LABEL; label++) {
            if (a[label] && b[label]) {
                count++;
            }
        }
        return count;
    }

    private static int either(int[] first, int[] second) {
        boolean[] a = present(first);
        boolean[] b = present(second);
        int count = 0;
        for (int label = 1; label <= MOST_LABEL; label++) {
            if (a[label] || b[label]) {
                count++;
            }
        }
        return count;
    }

    private static int onlyFirst(int[] first, int[] second) {
        boolean[] a = present(first);
        boolean[] b = present(second);
        int count = 0;
        for (int label = 1; label <= MOST_LABEL; label++) {
            if (a[label] && !b[label]) {
                count++;
            }
        }
        return count;
    }

    /** The smallest label that second holds and first lacks, or -1 when second is covered. */
    private static int firstMissing(int[] first, int[] second) {
        boolean[] a = present(first);
        boolean[] b = present(second);
        for (int label = 1; label <= MOST_LABEL; label++) {
            if (b[label] && !a[label]) {
                return label;
            }
        }
        return -1;
    }

    /** run.call.expected: shared, either, onlyFirst or covers of the two lists, by method, as the checks judge. */
    @Override
    public Object expected(Case kase) {
        int[] first = kase.call().args().get(0).intArray();
        int[] second = kase.call().args().get(1).intArray();
        String method = kase.call().name();
        if (method.equals(SHARED)) {
            return shared(first, second);
        }
        if (method.equals(EITHER)) {
            return either(first, second);
        }
        if (method.equals(ONLY_FIRST)) {
            return onlyFirst(first, second);
        }
        if (method.equals(COVERS)) {
            return firstMissing(first, second) < 0;
        }
        return null;
    }

    /** The shown test is the example of the task text: onlyFirst on two lists with repeated labels. */
    @Override
    public Case makeVisibleCase(CaseRng rng, int index) {
        int[] first = {1, 2, 2, 3};
        int[] second = {2, 3, 3, 4};
        return new Case("the first list " + Values.list(first) + " and the second list " + Values.list(second),
                Plot.of(1, 1), Call.method(ONLY_FIRST, Call.of(first), Call.of(second)));
    }

    @Override
    public List<Check> checks() {
        return List.of(new Check("shared-right", "Wrong shared count", ManifestMatchChecks::sharedRight),
                new Check("either-right", "Wrong combined count", ManifestMatchChecks::eitherRight),
                new Check("only-first-right", "Wrong difference count", ManifestMatchChecks::onlyFirstRight),
                new Check("covers-right", "Wrong subset answer", ManifestMatchChecks::coversRight));
    }

    /** Whether the case called method; a case that called another method passes this check, which does not judge it. */
    private static boolean judges(CaseState state, String method, CheckResult result) {
        if (state.call().name().equals(method)) {
            return true;
        }
        result.pass();
        return false;
    }

    private static int[] first(CaseState state) {
        return state.call().args().get(0).intArray();
    }

    private static int[] second(CaseState state) {
        return state.call().args().get(1).intArray();
    }

    /** shared counts the different labels that both lists hold. */
    private static void sharedRight(CaseState state, CheckResult result) {
        if (!judges(state, SHARED, result)) {
            return;
        }
        int want = shared(first(state), second(state));
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your shared method returned " + got + "; the right answer is " + want
                + ": count each different label that is in both lists once, however often it is listed");
    }

    /** either counts the different labels that at least one list holds. */
    private static void eitherRight(CaseState state, CheckResult result) {
        if (!judges(state, EITHER, result)) {
            return;
        }
        int want = either(first(state), second(state));
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your either method returned " + got + "; the right answer is " + want
                + ": count each different label that is in at least one list once, however often it is listed");
    }

    /** onlyFirst counts the different labels that first holds and second lacks. */
    private static void onlyFirstRight(CaseState state, CheckResult result) {
        if (!judges(state, ONLY_FIRST, result)) {
            return;
        }
        int want = onlyFirst(first(state), second(state));
        int got = state.returnedInt();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your onlyFirst method returned " + got + "; the right answer is " + want
                + ": count each different label that is in the first list and not in the second, once");
    }

    /** covers is true exactly when every label of second is in first. */
    private static void coversRight(CaseState state, CheckResult result) {
        if (!judges(state, COVERS, result)) {
            return;
        }
        int missing = firstMissing(first(state), second(state));
        boolean want = missing < 0;
        boolean got = state.returnedBoolean();
        if (got == want) {
            result.pass();
            return;
        }
        result.fail("your covers method returned " + got + "; the right answer is " + want + ": "
                + (want ? "every label in the second list is also in the first (an empty second list is covered)"
                        : "the label " + missing + " is in the second list but not in the first"));
    }
}
