package farmbots.harness;

import java.util.Locale;
import java.util.Objects;

/**
 * Java source literals for the visible call of a method challenge (M1 step 10, envelope run.call), written from
 * values by the engine and never through player code (a String, an array or a boxed primitive has no player-defined
 * toString):
 * <ul>
 * <li>int {@code 12}, {@code -3}; long {@code 12L}; boolean {@code true}; {@code null}.</li>
 * <li>double: {@code Double.toString} ({@code 3.5}, {@code -0.0}, {@code 1.0E-5}); {@code Double.NaN},
 * {@code Double.POSITIVE_INFINITY}, {@code Double.NEGATIVE_INFINITY} when not finite.</li>
 * <li>String: double-quoted; {@code \"}, {@code \\}, {@code \n}, {@code \t}, {@code \r}; every other control
 * character and every non-ASCII UTF-16 unit as {@code \}{@code uXXXX} (uppercase hex), so the literal is pure ASCII.</li>
 * <li>arrays as initializers: {@code {3, 1, 2}}, {@code {}}, {@code {"a", "b"}}, {@code {{1, 2}, {3}}}.</li>
 * </ul>
 * A return value is player-made, so {@link #returned} cuts its literal at {@link #MAX_RETURNED_CHARS} characters,
 * never inside an escape sequence, and appends {@link #CUT_MARKER}. Arguments are the case's own and are never cut.
 */
public final class Literals {
    /** The longest return literal kept, before the marker. */
    public static final int MAX_RETURNED_CHARS = 1_000;
    /** Appended to a cut literal. The formatter escapes every non-ASCII character, so it appears only as this marker. */
    public static final String CUT_MARKER = "…";

    private static final String NULL = "null";
    private static final String HEX = "0123456789ABCDEF";
    private static final int FIRST_PRINTABLE = 0x20;
    private static final int LAST_ASCII = 0x7e;
    private static final String SEPARATOR = ", ";

    private Literals() {
    }

    /** One argument of the call, uncapped: an engine object as its lowercase type name, a value as its literal. */
    public static String argument(Call.Arg arg) {
        Objects.requireNonNull(arg, "arg");
        Writer w = new Writer(Integer.MAX_VALUE);
        switch (arg.kind()) {
            case SHELF:
            case LEDGER:
            case FARM:
            case DRONE:
                return arg.kind().name().toLowerCase(Locale.ROOT);
            case INT:
                w.integer(arg.intValue());
                break;
            case LONG:
                w.plain(arg.longValue() + "L");
                break;
            case BOOLEAN:
                w.plain(Boolean.toString(arg.booleanValue()));
                break;
            case DOUBLE:
                w.real(arg.doubleValue());
                break;
            case STRING:
                w.string(arg.stringValue());
                break;
            case INT_ARRAY:
                w.ints(arg.intArray());
                break;
            case STRING_ARRAY:
                w.strings(arg.stringArray());
                break;
            case INT_GRID:
                w.grid(arg.intGrid());
                break;
            default:
                throw new IllegalStateException("no literal for " + arg.kind());
        }
        return w.finish();
    }

    /**
     * The return value as a literal, by the method's declared return type (one of int, long, boolean, double,
     * String, int[], String[], int[][]); cut at MAX_RETURNED_CHARS with the marker. value may be null (a null
     * String or array). Reads no player code.
     */
    public static String returned(String type, Object value) {
        return returned(type, value, MAX_RETURNED_CHARS);
    }

    /** {@link #returned(String, Object)} with another cap, for tests. */
    public static String returned(String type, Object value, int maxChars) {
        Objects.requireNonNull(type, "type");
        if (maxChars < 1) {
            throw new IllegalArgumentException("the cap must be positive, got " + maxChars);
        }
        Writer w = new Writer(maxChars);
        if (value == null) {
            w.plain(NULL);
            return w.finish();
        }
        switch (type) {
            case "int":
                w.integer((Integer) value);
                break;
            case "long":
                w.plain(value + "L");
                break;
            case "boolean":
                w.plain(value.toString());
                break;
            case "double":
                w.real((Double) value);
                break;
            case "String":
                w.string((String) value);
                break;
            case "int[]":
                w.ints((int[]) value);
                break;
            case "String[]":
                w.strings((String[]) value);
                break;
            case "int[][]":
                w.grid((int[][]) value);
                break;
            default:
                throw new IllegalStateException("the harness cannot write a " + type + " literal");
        }
        return w.finish();
    }

    /** A String as a literal, uncapped. */
    public static String string(String text) {
        Writer w = new Writer(Integer.MAX_VALUE);
        w.string(text);
        return w.finish();
    }

    /** A double as a literal, uncapped. */
    public static String real(double value) {
        Writer w = new Writer(Integer.MAX_VALUE);
        w.real(value);
        return w.finish();
    }

    /** Builds a literal of at most max characters; once something does not fit, everything after it is dropped. */
    private static final class Writer {
        private final StringBuilder out = new StringBuilder();
        private final int max;
        private boolean cut;

        Writer(int max) {
            this.max = max;
        }

        String finish() {
            return cut ? out.append(CUT_MARKER).toString() : out.toString();
        }

        /** Plain text, character by character: a cut may fall anywhere in it. */
        void plain(String text) {
            for (int i = 0; i < text.length() && !cut; i++) {
                if (out.length() >= max) {
                    cut = true;
                } else {
                    out.append(text.charAt(i));
                }
            }
        }

        /** One escape sequence or character, all or nothing. */
        private void atomic(String piece) {
            if (cut) {
                return;
            }
            if (out.length() + piece.length() > max) {
                cut = true;
            } else {
                out.append(piece);
            }
        }

        void integer(int value) {
            plain(Integer.toString(value));
        }

        void real(double value) {
            if (Double.isNaN(value)) {
                plain("Double.NaN");
            } else if (value == Double.POSITIVE_INFINITY) {
                plain("Double.POSITIVE_INFINITY");
            } else if (value == Double.NEGATIVE_INFINITY) {
                plain("Double.NEGATIVE_INFINITY");
            } else {
                plain(Double.toString(value));
            }
        }

        void string(String text) {
            if (text == null) {
                plain(NULL);
                return;
            }
            atomic("\"");
            for (int i = 0; i < text.length() && !cut; i++) {
                atomic(escaped(text.charAt(i)));
            }
            atomic("\"");
        }

        void ints(int[] values) {
            if (values == null) {
                plain(NULL);
                return;
            }
            plain("{");
            for (int i = 0; i < values.length && !cut; i++) {
                if (i > 0) {
                    plain(SEPARATOR);
                }
                integer(values[i]);
            }
            plain("}");
        }

        void strings(String[] values) {
            if (values == null) {
                plain(NULL);
                return;
            }
            plain("{");
            for (int i = 0; i < values.length && !cut; i++) {
                if (i > 0) {
                    plain(SEPARATOR);
                }
                string(values[i]);
            }
            plain("}");
        }

        void grid(int[][] rows) {
            if (rows == null) {
                plain(NULL);
                return;
            }
            plain("{");
            for (int i = 0; i < rows.length && !cut; i++) {
                if (i > 0) {
                    plain(SEPARATOR);
                }
                ints(rows[i]);
            }
            plain("}");
        }
    }

    private static String escaped(char c) {
        switch (c) {
            case '"':
                return "\\\"";
            case '\\':
                return "\\\\";
            case '\n':
                return "\\n";
            case '\t':
                return "\\t";
            case '\r':
                return "\\r";
            default:
                if (c >= FIRST_PRINTABLE && c <= LAST_ASCII) {
                    return String.valueOf(c);
                }
                return "\\u" + HEX.charAt((c >> 12) & 0xF) + HEX.charAt((c >> 8) & 0xF) + HEX.charAt((c >> 4) & 0xF) + HEX.charAt(c & 0xF);
        }
    }
}
