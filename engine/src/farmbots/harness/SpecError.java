package farmbots.harness;

/**
 * An objective the harness cannot run (a content bug, not the player's): no checks, a case count outside
 * Limits.MIN_CASES to MAX_CASES, a case generator that fails, a call no HARNESS rule declares, and so on.
 * The harness throws it when it starts, before any player code runs; a command reports it as infra_error.
 */
public final class SpecError extends RuntimeException {
    private static final long serialVersionUID = 1L;

    public SpecError(String message) {
        super(message);
    }

    public SpecError(String message, Throwable cause) {
        super(message, cause);
    }
}
