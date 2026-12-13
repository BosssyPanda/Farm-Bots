package farmbots.step;

/**
 * A lesson step the engine cannot run: its generated JSON is malformed, or its reference program does not run. Always
 * a content problem, never the player's (the drill answers infra_error), and content:lint and content:verify catch it
 * first.
 */
public final class StepError extends RuntimeException {
    private static final long serialVersionUID = 1L;

    public StepError(String message) {
        super(message);
    }

    public StepError(String message, Throwable cause) {
        super(message, cause);
    }
}
