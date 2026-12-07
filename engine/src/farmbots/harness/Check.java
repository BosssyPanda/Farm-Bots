package farmbots.harness;

import java.util.Objects;
import java.util.regex.Pattern;

/**
 * One hidden check of an objective (M1 step 4): an id (lowercase words joined by hyphens), the category
 * its failure message starts with (rule R5, as in "Wrong result"), and the body that judges each case.
 * The body reads only the CaseState (engine-owned state, counts, the return value, the thrown exception,
 * structure facts: never watch() history) and decides through the CheckResult.
 */
public record Check(String id, String category, Body body) {
    private static final String ID_PATTERN = "[a-z0-9]+(-[a-z0-9]+)*";

    /** Judges one case: calls result.pass(), or result.fail(detail) with the counterexample. */
    @FunctionalInterface
    public interface Body {
        void judge(CaseState state, CheckResult result);
    }

    public Check {
        Objects.requireNonNull(id, "id");
        Objects.requireNonNull(category, "category");
        Objects.requireNonNull(body, "body");
        if (!Pattern.matches(ID_PATTERN, id)) {
            throw new IllegalArgumentException("a check id is lowercase words joined by hyphens, not " + id);
        }
        if (id.equals(Harness.COMPLETES)) {
            throw new IllegalArgumentException(Harness.COMPLETES + " is the harness's own check");
        }
        if (category.isBlank()) {
            throw new IllegalArgumentException("a check needs a category, such as \"Wrong result\"");
        }
    }
}
