package farmbots.harness;

import farmbots.api.Crop;
import java.util.Locale;
import java.util.Objects;

/**
 * Values for case labels and check messages, written by the engine itself (lead decision, M1 step 4):
 * from primitives and Strings only, never through a player-defined toString(), so the text is the same in
 * every JVM and no player code runs while a verdict is written.
 */
public final class Values {
    private static final String NULL = "null";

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

    /** ["wheat", "corn", null]: each String in double quotes, so an empty or spaced name stays visible. */
    public static String strings(String... values) {
        Objects.requireNonNull(values, "values");
        StringBuilder out = new StringBuilder().append('[');
        for (int i = 0; i < values.length; i++) {
            if (i > 0) {
                out.append(", ");
            }
            out.append(values[i] == null ? NULL : "\"" + values[i] + "\"");
        }
        return out.append(']').toString();
    }

    /** [[1, 2], [3]], row by row; a null row prints as null. */
    public static String grid(int[][] rows) {
        Objects.requireNonNull(rows, "rows");
        StringBuilder out = new StringBuilder().append('[');
        for (int row = 0; row < rows.length; row++) {
            if (row > 0) {
                out.append(", ");
            }
            out.append(rows[row] == null ? NULL : list(rows[row]));
        }
        return out.append(']').toString();
    }

    /** A crop's name in lowercase for messages: "wheat", "pumpkin"; Crop.NONE is "nothing". */
    public static String crop(Crop crop) {
        Objects.requireNonNull(crop, "crop");
        return crop == Crop.NONE ? "nothing" : crop.name().toLowerCase(Locale.ROOT);
    }

    /** A tile as messages write it: "(2, 0)", column first. */
    public static String tile(int x, int y) {
        return "(" + x + ", " + y + ")";
    }

    /** "1 crop", "3 crops": a count with its noun in the right number. */
    public static String count(int n, String one, String many) {
        return n + " " + (n == 1 ? one : many);
    }

    /** A copy of the rows and of each row; a null row stays null. */
    public static int[][] copy(int[][] rows) {
        Objects.requireNonNull(rows, "rows");
        int[][] copy = new int[rows.length][];
        for (int row = 0; row < rows.length; row++) {
            copy[row] = rows[row] == null ? null : rows[row].clone();
        }
        return copy;
    }
}
