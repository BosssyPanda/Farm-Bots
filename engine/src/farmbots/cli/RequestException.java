package farmbots.cli;

/** A request the engine refuses; Main answers it with an infra_error envelope and exit code 2. */
public final class RequestException extends Exception {
    private static final long serialVersionUID = 1L;

    public RequestException(String message) {
        super(message);
    }
}
