package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.cli.MiniJson;
import farmbots.core.Limits;
import java.util.Arrays;
import java.util.List;
import java.util.Map;

/** MiniJson: a strict RFC 8259 parser with a depth limit and no duplicate keys. */
final class MiniJsonTests {
    private MiniJsonTests() {
    }

    static void register(TestKit kit) {
        kit.test("json parse: objects keep key order; arrays, strings, numbers, booleans and null", () -> {
            Object value = MiniJson.parse(" {\"b\": [1, -2.5, \"x\", true, false, null], \"a\": {}, \"c\": []}\n");
            check(value instanceof Map, "object");
            Map<?, ?> map = (Map<?, ?>) value;
            equal(List.of("b", "a", "c"), List.copyOf(map.keySet()), "key order");
            equal(Arrays.asList(1L, -2.5, "x", true, false, null), map.get("b"), "array");
            equal(Map.of(), map.get("a"), "empty object");
            equal(List.of(), map.get("c"), "empty array");
        });

        kit.test("json parse: string escapes, including surrogate pairs", () -> {
            equal("q\"b\\s/n\nr\rt\tb\bf\f", MiniJson.parse("\"q\\\"b\\\\s\\/n\\nr\\rt\\tb\\bf\\f\""), "escapes");
            equal("A\u00e9\uD840\uDC00", MiniJson.parse("\"\\u0041\\u00E9\\ud840\\udc00\""), "unicode escapes");
            equal("caf\u00e9", MiniJson.parse("\"caf\u00e9\""), "raw non-ASCII");
        });

        kit.test("json parse: integers are Long, other numbers Double", () -> {
            equal(2L, MiniJson.parse("2"), "integer");
            equal(-0L, MiniJson.parse("-0"), "minus zero");
            equal(0.5, MiniJson.parse("0.5"), "fraction");
            equal(1200.0, MiniJson.parse("1.2e3"), "exponent");
            equal(1.0E30, MiniJson.parse("1000000000000000000000000000000"), "integer beyond long");
        });

        kit.test("json parse: rejects malformed text with the offset of the problem", () -> {
            List<String> malformed = List.of("", " ", "hello", "{\"v\":2,", "{\"v\" 2}", "{v:2}", "[1,]", "[1 2]", "{\"a\":1,}", "\"abc",
                    "\"a\nb\"", "\"\\x\"", "\"\\u12G4\"", "\"\\u12\"", "02", "-", "1.", "1e", ".5", "+1", "NaN", "Infinity", "tru", "nul",
                    "1 2", "{}{}", "[] x", "\u00a0{}", "{\"a\":1}\u0000", "1e999", "-1e999",
                    "\"\\ud840\"", "\"\\udc00\"", "\"\\ud840\\u0041\"", "\"\uD840\"", "{1:2}", "[\"a\" \"b\"]");
            for (String text : malformed) {
                MiniJson.ParseException error = thrown(MiniJson.ParseException.class, () -> MiniJson.parse(text));
                check(error.offset() >= 0 && error.offset() <= text.length(), "offset in range for " + text);
            }
        });

        kit.test("json parse: refuses a number token longer than 32 characters before parsing it", () -> {
            String digits = "1".repeat(250_000);
            MiniJson.ParseException huge = thrown(MiniJson.ParseException.class, () -> MiniJson.parse(digits));
            check(huge.getMessage().contains("longer than " + Limits.MAX_NUMBER_CHARS + " characters"), "message: " + huge.getMessage());
            equal(0, huge.offset(), "offset");
            thrown(MiniJson.ParseException.class, () -> MiniJson.parse("[1" + "0".repeat(Limits.MAX_NUMBER_CHARS) + "]"));
            thrown(MiniJson.ParseException.class, () -> MiniJson.parse("-0." + "5".repeat(Limits.MAX_NUMBER_CHARS - 2)));
            equal(1.0E31, MiniJson.parse("1" + "0".repeat(Limits.MAX_NUMBER_CHARS - 1)), "32 characters are accepted");
        });

        kit.test("json parse: refuses duplicate keys", () -> {
            MiniJson.ParseException error = thrown(MiniJson.ParseException.class, () -> MiniJson.parse("{\"v\":2,\"v\":2}"));
            check(error.getMessage().contains("duplicate key \"v\""), "message: " + error.getMessage());
        });

        kit.test("json parse: accepts nesting up to the depth limit and refuses one level more without overflowing the stack", () -> {
            int depth = Limits.MAX_JSON_DEPTH;
            MiniJson.parse("[".repeat(depth) + "]".repeat(depth));
            thrown(MiniJson.ParseException.class, () -> MiniJson.parse("[".repeat(depth + 1) + "]".repeat(depth + 1)));
            thrown(MiniJson.ParseException.class, () -> MiniJson.parse("{\"a\":".repeat(100_000) + "1" + "}".repeat(100_000)));
        });

        kit.test("json parse: parsed objects and arrays cannot be changed", () -> {
            Map<?, ?> map = (Map<?, ?>) MiniJson.parse("{\"a\":[1]}");
            thrown(UnsupportedOperationException.class, map::clear);
            thrown(UnsupportedOperationException.class, () -> ((List<?>) map.get("a")).clear());
        });
    }
}
