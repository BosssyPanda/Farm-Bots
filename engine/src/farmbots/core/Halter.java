package farmbots.core;

/**
 * Ends the JVM with a status, skipping shutdown hooks and waiting threads (blueprint D2). Tests
 * inject a recording halter.
 */
@FunctionalInterface
public interface Halter {
    /** Runtime.halt: the only way the engine exits after writing an envelope. */
    Halter RUNTIME = status -> Runtime.getRuntime().halt(status);

    void halt(int status);
}
