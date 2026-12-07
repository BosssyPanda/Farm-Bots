package farmbots.core;

/**
 * Just enough JSON writing for the envelope and frames, with no JSON dependency: quoted strings,
 * numbers, character cuts and UTF-8 byte counts. Output is always valid UTF-8: a lone surrogate is
 * written as a backslash-u escape instead of the raw character.
 */
public final class JsonOut {
    private static final char ELLIPSIS = (char) 0x2026;
    private static final String HEX = "0123456789abcdef";
    private static final int FIRST_PRINTABLE = 0x20;
    private static final int ONE_BYTE_LIMIT = 0x80;
    private static final int TWO_BYTE_LIMIT = 0x800;

    private JsonOut() {
    }

    /** The JSON string literal for text, or {@code null} when text is null. */
    public static String quote(String text) {
        return string(new StringBuilder(text == null ? 4 : text.length() + 2), text).toString();
    }

    /** Appends the JSON string literal for text, or {@code null} when text is null. */
    public static StringBuilder string(StringBuilder out, String text) {
        if (text == null) {
            return out.append("null");
        }
        out.append('"');
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                case '\b' -> out.append("\\b");
                case '\f' -> out.append("\\f");
                default -> {
                    if (c < FIRST_PRINTABLE) {
                        escape(out, c);
                    } else if (Character.isHighSurrogate(c) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1))) {
                        out.append(c).append(text.charAt(++i));
                    } else if (Character.isSurrogate(c)) {
                        escape(out, c);
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.append('"');
    }

    /** A JSON number for value; NaN and the infinities, which JSON cannot hold, become strings. */
    public static String number(double value) {
        if (Double.isNaN(value) || Double.isInfinite(value)) {
            return quote(Double.toString(value));
        }
        return Double.toString(value);
    }

    /**
     * text unchanged when it has at most maxChars characters (code points), otherwise its first
     * maxChars - 1 characters followed by an ellipsis, maxChars in all. Null stays null.
     */
    public static String cut(String text, int maxChars) {
        if (text == null || text.codePointCount(0, text.length()) <= maxChars) {
            return text;
        }
        return text.substring(0, text.offsetByCodePoints(0, maxChars - 1)) + ELLIPSIS;
    }

    /** The number of bytes {@code text.getBytes(UTF_8)} produces, without encoding it. */
    public static int utf8Length(CharSequence text) {
        int bytes = 0;
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            if (c < ONE_BYTE_LIMIT) {
                bytes += 1;
            } else if (c < TWO_BYTE_LIMIT) {
                bytes += 2;
            } else if (Character.isHighSurrogate(c) && i + 1 < text.length() && Character.isLowSurrogate(text.charAt(i + 1))) {
                bytes += 4;
                i++;
            } else if (Character.isSurrogate(c)) {
                bytes += 1;
            } else {
                bytes += 3;
            }
        }
        return bytes;
    }

    private static void escape(StringBuilder out, char c) {
        out.append("\\u").append(HEX.charAt((c >> 12) & 0xF)).append(HEX.charAt((c >> 8) & 0xF)).append(HEX.charAt((c >> 4) & 0xF)).append(HEX.charAt(c & 0xF));
    }
}
