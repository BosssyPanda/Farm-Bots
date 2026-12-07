package farmbots.harness;

import java.util.Objects;

/**
 * Values for case labels and check messages, written by the engine itself (lead decision, M1 step 4):
 * from primitives and Strings only, never through a player-defined toString(), so the text is the same in
 * every JVM and no player code runs while a verdict is written.
 */
public final class Values {
    private Values() {
    }

    /** [3, 1, 2], as java.util.Arrays prints an int[]. */
    public static String list(int... values) {
        Objects.requireNonNull(values, "values");
        StringBuilder out = new StringBuilder(values.length * 4 + 2).append('[');
        for (int i = 0; i < values.length; i++) {
            if (i > 0) {
                out.append(", ");
            }
            out.append(values[i]);
        }
        return out.append(']').toString();
    }
}
