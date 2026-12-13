package farmbots.core;

/**
 * The engine's run statuses (AGENTS.md \u00A75.2). runner_busy and quota_exhausted come from the run API,
 * never from the engine.
 *
 * <p>Engine exit codes: 0 when an envelope was written (every status but infra_error); 2 for infra_error
 * (an envelope and one stderr line); 3 when the JVM runs out of memory under -XX:+ExitOnOutOfMemoryError,
 * with no envelope at all: the runner maps exit 3 to memory_limit (M1 step 6/7). The engine writes
 * memory_limit itself only when it runs without that flag (as under scripts/engine-test.mjs): RunSession
 * then catches the OutOfMemoryError.
 */
public enum Status {
    OK("ok"),
    GATE_ERROR("gate_error"),
    COMPILE_ERROR("compile_error"),
    RUNTIME_ERROR("runtime_error"),
    TIME_LIMIT("time_limit"),
    MEMORY_LIMIT("memory_limit"),
    OBJECTIVE_LOCKED("objective_locked"),
    INFRA_ERROR("infra_error");

    private static final int EXIT_OK = 0;
    private static final int EXIT_INFRA = 2;

    private final String wire;

    Status(String wire) {
        this.wire = wire;
    }

    /** The status as the envelope spells it. */
    public String wire() {
        return wire;
    }

    /** The JVM exit code that goes with this status. */
    public int exitCode() {
        return this == INFRA_ERROR ? EXIT_INFRA : EXIT_OK;
    }
}
