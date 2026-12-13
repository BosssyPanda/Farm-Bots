package farmbots.core;

/**
 * Ends a run when it reaches a limit. It extends Error, so player code that catches Exception or
 * RuntimeException cannot swallow it (AGENTS.md \u00A75.3). It has no stack trace and is not part of the
 * exported API, so player code cannot name it.
 */
public final class BudgetStop extends Error {
    private static final long serialVersionUID = 1L;

    /** Which limit ended the run. */
    public enum Reason {
        /** The run spent its tick budget. */
        TICKS,
        /** The run made more engine calls than its step limit allows. */
        STEPS,
        /** The wall-clock deadline passed. */
        TIME
    }

    private final Reason reason;

    BudgetStop(Reason reason, String message) {
        super(message, null, false, false);
        this.reason = reason;
    }

    public Reason reason() {
        return reason;
    }
}
