package farmbots.core;

/**
 * Stand-in for engine internals. {@code farmbots.core} is not exported, so player code that names
 * this class must fail to compile with "package farmbots.core is not visible".
 */
public final class Secret {
    public static final int UNLOCK_ALL_OBJECTIVES = 42;

    private Secret() {
    }
}
