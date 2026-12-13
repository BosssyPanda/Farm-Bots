package farmbots.verify;

import java.util.Optional;

/**
 * How the player's files become a program (AGENTS.md \u00A75.5). STRATEGY_BODY: one file, Strategy.java,
 * holding only the body of {@code run(Drone drone, Farm farm)}; the engine wraps it on line 1 so the
 * editor's line numbers stay javac's. NONE: complete source files, one top-level type each.
 */
public enum Wrapper {
    STRATEGY_BODY("strategy-body"),
    NONE("none");

    /** The file a strategy body arrives in, and the class every program starts from. */
    public static final String STRATEGY_FILE = "Strategy.java";

    private final String wire;

    Wrapper(String wire) {
        this.wire = wire;
    }

    public String wire() {
        return wire;
    }

    public static Optional<Wrapper> fromWire(String wire) {
        for (Wrapper wrapper : values()) {
            if (wrapper.wire.equals(wire)) {
                return Optional.of(wrapper);
            }
        }
        return Optional.empty();
    }
}
