package farmbots.harness;

import farmbots.core.Limits;
import farmbots.core.Plot;
import java.util.Objects;

/**
 * One hidden test case (M1 step 4): a label for messages ("the ledger [2, 5, 9] and target 5": written
 * by the objective from primitives, see Values), the plot it starts on, what the harness calls, and its
 * tick budget. Its engine-call budget is Limits.CASE_STEP_LIMIT and its time Limits.CASE_DEADLINE_MILLIS.
 */
public record Case(String label, Plot plot, Call call, int tickLimit) {
    public Case {
        Objects.requireNonNull(label, "label");
        if (label.isBlank()) {
            throw new IllegalArgumentException("a case needs a label for its messages");
        }
        Objects.requireNonNull(plot, "plot");
        Objects.requireNonNull(call, "call");
        if (tickLimit < 1) {
            throw new IllegalArgumentException("a case's tick limit must be positive, got " + tickLimit);
        }
    }

    /** A case with a day's ticks (Limits.CASE_TICK_LIMIT). */
    public Case(String label, Plot plot, Call call) {
        this(label, plot, call, Limits.CASE_TICK_LIMIT);
    }
}
