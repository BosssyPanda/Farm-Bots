package farmbots.harness;

import java.util.Objects;

/**
 * One check's decision on one case (M1 step 4). It starts failed: a check passes only by calling
 * {@link #pass()}, so a check that decides nothing fails. {@link #fail(String)} wins whenever it comes,
 * and the first detail it was given stays.
 */
public final class CheckResult {
    /** The detail of a check that decided nothing. */
    static final String UNDECIDED = "the check made no decision";

    private boolean passed;
    private boolean failed;
    private String detail;
    private boolean whole;

    public void pass() {
        passed = true;
    }

    /** Fails the case; detail completes "For <case label> ...", as in "your method returned 3; the right answer is 2". */
    public void fail(String detail) {
        Objects.requireNonNull(detail, "detail");
        if (detail.isBlank()) {
            throw new IllegalArgumentException("a failed check needs a detail that shows the counterexample");
        }
        if (!failed) {
            failed = true;
            this.detail = detail;
        }
    }

    /**
     * Fails the case with a whole message that the verdict shows as it is, with no "category. For label" frame: a
     * lesson step's authored symptom (backend item U2). The first failure's text stays.
     */
    public void failWhole(String message) {
        boolean first = !failed;
        fail(message);
        if (first) {
            whole = true;
        }
    }

    /** Whether the failure is a whole message ({@link #failWhole(String)}). */
    boolean whole() {
        return whole;
    }

    public boolean passed() {
        return passed && !failed;
    }

    /** Why the case failed: the first fail() detail, or {@link #UNDECIDED}; null when it passed. */
    public String detail() {
        if (failed) {
            return detail;
        }
        return passed ? null : UNDECIDED;
    }
}
