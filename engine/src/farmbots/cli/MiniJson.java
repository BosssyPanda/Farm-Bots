package farmbots.cli;

import farmbots.core.JsonOut;
import farmbots.core.Limits;
import java.math.BigInteger;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * A strict JSON parser (RFC 8259) for the engine's request, so the engine needs no JSON dependency.
 * Objects become unmodifiable maps in key order, arrays unmodifiable lists, integers Long (Double
 * beyond the long range), other numbers Double, and JSON null Java null. Besides what RFC 8259
 * forbids, it refuses duplicate keys, nesting deeper than {@link Limits#MAX_JSON_DEPTH}, unpaired
 * surrogates, number tokens longer than {@link Limits#MAX_NUMBER_CHARS} characters and numbers too large
 * for a double. It never recurses deeper than the depth limit.
 */
public final class MiniJson {
    private static final int MAX_KEY_CHARS_IN_MESSAGE = 40;
    private static final int LONG_BITS = 63;

    /** Malformed JSON; offset is the character position of the problem. */
    public static final class ParseException extends Exception {
        private static final long serialVersionUID = 1L;
        private final int offset;

        ParseException(String problem, int offset) {
            super(problem + " at offset " + offset);
            this.offset = offset;
        }

        public int offset() {
            return offset;
        }
    }

    private final String text;
    private int pos;

    private MiniJson(String text) {
        this.text = text;
    }

    /** Parses one JSON document; whitespace may surround it, nothing else may follow it. */
    public static Object parse(String text) throws ParseException {
        MiniJson parser = new MiniJson(text);
        parser.skipWhitespace();
        Object value = parser.value(1);
        parser.skipWhitespace();
        if (parser.pos < text.length()) {
            throw parser.error("unexpected text after the JSON value");
        }
        return value;
    }

    private Object value(int depth) throws ParseException {
        if (pos >= text.length()) {
            throw error("unexpected end of input, expected a value");
        }
        char c = text.charAt(pos);
        switch (c) {
            case '{':
                return object(depth);
            case '[':
                return array(depth);
            case '"':
                return string();
            case 't':
                return literal("true", Boolean.TRUE);
            case 'f':
                return literal("false", Boolean.FALSE);
            case 'n':
                return literal("null", null);
            default:
                if (c == '-' || isDigit(c)) {
                    return number();
                }
                throw error("expected a value");
        }
    }

    private Map<String, Object> object(int depth) throws ParseException {
        enter(depth);
        pos++;
        Map<String, Object> map = new LinkedHashMap<>();
        skipWhitespace();
        if (at('}')) {
            pos++;
            return Collections.unmodifiableMap(map);
        }
        while (true) {
            skipWhitespace();
            if (!at('"')) {
                throw error("expected a string key");
            }
            int keyAt = pos;
            String key = string();
            if (map.containsKey(key)) {
                throw new ParseException("duplicate key " + JsonOut.quote(JsonOut.cut(key, MAX_KEY_CHARS_IN_MESSAGE)), keyAt);
            }
            skipWhitespace();
            if (!at(':')) {
                throw error("expected ':' after a key");
            }
            pos++;
            skipWhitespace();
            map.put(key, value(depth + 1));
            skipWhitespace();
            if (at(',')) {
                pos++;
            } else if (at('}')) {
                pos++;
                return Collections.unmodifiableMap(map);
            } else {
                throw error("expected ',' or '}'");
            }
        }
    }

    private List<Object> array(int depth) throws ParseException {
        enter(depth);
        pos++;
        List<Object> list = new ArrayList<>();
        skipWhitespace();
        if (at(']')) {
            pos++;
            return Collections.unmodifiableList(list);
        }
        while (true) {
            skipWhitespace();
            list.add(value(depth + 1));
            skipWhitespace();
            if (at(',')) {
                pos++;
            } else if (at(']')) {
                pos++;
                return Collections.unmodifiableList(list);
            } else {
                throw error("expected ',' or ']'");
            }
        }
    }

    private void enter(int depth) throws ParseException {
        if (depth > Limits.MAX_JSON_DEPTH) {
            throw error("nesting deeper than " + Limits.MAX_JSON_DEPTH + " levels");
        }
    }

    private String string() throws ParseException {
        int start = pos;
        pos++;
        StringBuilder out = new StringBuilder();
        while (true) {
            if (pos >= text.length()) {
                throw error("unterminated string");
            }
            char c = text.charAt(pos);
            if (c == '"') {
                pos++;
                checkSurrogates(out, start);
                return out.toString();
            }
            if (c < ' ') {
                throw error("control character inside a string");
            }
            if (c == '\\') {
                escape(out);
            } else {
                out.append(c);
                pos++;
            }
        }
    }

    /** Appends the escape at pos (a backslash) and moves past it. */
    private void escape(StringBuilder out) throws ParseException {
        pos++;
        if (pos >= text.length()) {
            throw error("unterminated escape");
        }
        char e = text.charAt(pos);
        switch (e) {
            case '"':
            case '\\':
            case '/':
                out.append(e);
                break;
            case 'b':
                out.append('\b');
                break;
            case 'f':
                out.append('\f');
                break;
            case 'n':
                out.append('\n');
                break;
            case 'r':
                out.append('\r');
                break;
            case 't':
                out.append('\t');
                break;
            case 'u':
                out.append(hexChar());
                return;
            default:
                throw error("invalid escape");
        }
        pos++;
    }

    /** Reads the four hex digits after a backslash-u (pos is at the u) and moves past them. */
    private char hexChar() throws ParseException {
        int value = 0;
        for (int i = 1; i <= 4; i++) {
            int digit = pos + i < text.length() ? hexValue(text.charAt(pos + i)) : -1;
            if (digit < 0) {
                throw error("invalid unicode escape");
            }
            value = value * 16 + digit;
        }
        pos += 5;
        return (char) value;
    }

    private static int hexValue(char c) {
        if (c >= '0' && c <= '9') {
            return c - '0';
        }
        if (c >= 'a' && c <= 'f') {
            return c - 'a' + 10;
        }
        if (c >= 'A' && c <= 'F') {
            return c - 'A' + 10;
        }
        return -1;
    }

    private static void checkSurrogates(CharSequence s, int stringStart) throws ParseException {
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (Character.isHighSurrogate(c) && i + 1 < s.length() && Character.isLowSurrogate(s.charAt(i + 1))) {
                i++;
            } else if (Character.isSurrogate(c)) {
                throw new ParseException("unpaired surrogate in a string", stringStart);
            }
        }
    }

    private Object number() throws ParseException {
        int start = pos;
        if (at('-')) {
            pos++;
        }
        if (at('0')) {
            pos++;
        } else {
            digits("expected a digit");
        }
        boolean integer = true;
        if (at('.')) {
            integer = false;
            pos++;
            digits("expected a digit after the decimal point");
        }
        if (at('e') || at('E')) {
            integer = false;
            pos++;
            if (at('+') || at('-')) {
                pos++;
            }
            digits("expected a digit in the exponent");
        }
        if (pos - start > Limits.MAX_NUMBER_CHARS) {
            // Refused before BigInteger or double parsing, whose cost grows with the token's length.
            throw new ParseException("number longer than " + Limits.MAX_NUMBER_CHARS + " characters", start);
        }
        String literal = text.substring(start, pos);
        if (integer) {
            BigInteger big = new BigInteger(literal);
            if (big.bitLength() <= LONG_BITS) {
                return big.longValue();
            }
        }
        double value = Double.parseDouble(literal);
        if (Double.isInfinite(value)) {
            throw new ParseException("number too large", start);
        }
        return value;
    }

    private void digits(String problem) throws ParseException {
        if (pos >= text.length() || !isDigit(text.charAt(pos))) {
            throw error(problem);
        }
        while (pos < text.length() && isDigit(text.charAt(pos))) {
            pos++;
        }
    }

    private Object literal(String word, Object value) throws ParseException {
        if (!text.startsWith(word, pos)) {
            throw error("expected a value");
        }
        pos += word.length();
        return value;
    }

    private void skipWhitespace() {
        while (pos < text.length()) {
            char c = text.charAt(pos);
            if (c != ' ' && c != '\t' && c != '\n' && c != '\r') {
                return;
            }
            pos++;
        }
    }

    private boolean at(char c) {
        return pos < text.length() && text.charAt(pos) == c;
    }

    private static boolean isDigit(char c) {
        return c >= '0' && c <= '9';
    }

    private ParseException error(String problem) {
        return new ParseException(problem, pos);
    }
}
