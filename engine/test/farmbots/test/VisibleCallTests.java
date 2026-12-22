package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.content.Content;
import farmbots.content.ContentObjective;
import farmbots.core.Envelope;
import farmbots.core.JsonOut;
import farmbots.core.Rehearsal;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.Check;
import farmbots.harness.Harness;
import farmbots.harness.Literals;
import farmbots.harness.ObjectiveSpec;
import farmbots.core.Plot;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * run.call, the visible call of a method challenge (M1 step 10): the Java source literals the engine writes for a
 * call's arguments and return value (escapes, non-ASCII, doubles, arrays, the 1,000-character cap), the call of every
 * real method challenge's visible run, and the envelope's call on the run paths (returned, threw, time_limit, huge
 * return values, strategy body, free plot).
 */
final class VisibleCallTests {
    private static final long DEADLINE_MILLIS = 6_000;
    private static final long GRACE_MILLIS = 250;
    private static final String UNICODE = "\\" + "u";
    private static final String MARKER = "\u2026";
    private static final Pattern WRAPPER = Pattern.compile("\"wrapper\"\\s*:\\s*\"([a-z-]+)\"");

    private VisibleCallTests() {
    }

    private static String ret(String type, Object value) {
        return Literals.returned(type, value);
    }

    private static String arg(Call.Arg arg) {
        return Literals.argument(arg);
    }

    private static Wrapper wrapperOf(ContentObjective objective) throws Exception {
        Path spec = ContentTests.contentRoot().resolve("islands").resolve(objective.island()).resolve("objectives").resolve(objective.id())
                .resolve("spec.json");
        Matcher matcher = WRAPPER.matcher(Files.readString(spec, StandardCharsets.UTF_8));
        check(matcher.find(), objective.id() + ": no wrapper in spec.json");
        for (Wrapper wrapper : Wrapper.values()) {
            if (wrapper.wire().equals(matcher.group(1))) {
                return wrapper;
            }
        }
        throw new IllegalStateException("unknown wrapper " + matcher.group(1));
    }

    private static String returnType(ObjectiveSpec spec, Call call) {
        for (StructureRules.Rule rule : spec.structureRules()) {
            if (rule.caller() == StructureRules.Caller.HARNESS && rule.target().equals(call.name()) && rule.params().equals(call.paramTypes())) {
                return rule.returns();
            }
        }
        throw new IllegalStateException(spec.id() + " declares no rule for " + call.name());
    }

    private static int callBytes(Envelope.VisibleCall call) {
        StringBuilder out = new StringBuilder("{\"method\":");
        JsonOut.string(out, call.method()).append(",\"args\":[");
        for (int i = 0; i < call.args().size(); i++) {
            out.append(i == 0 ? "" : ",");
            JsonOut.string(out, call.args().get(i));
        }
        out.append("],\"returned\":");
        JsonOut.string(out, call.returned()).append(",\"expected\":");
        JsonOut.string(out, call.expected()).append('}');
        return JsonOut.utf8Length(out);
    }

    /**
     * The method challenges whose checks name one right value (run.call.expected): every plain-value method challenge but
     * test-the-packer, whose test plans have many right answers. Home Farm's 12 first, then the later islands' 32, then the 34 of the
     * syllabus round. Array
     * and void methods wait for the results board's design.
     */
    private static final List<String> EXPECTED_VALUES = List.of("split-the-harvest", "valve-check", "decode-the-code", "write-a-helper",
            "boolean-helper", "compose-helpers", "name-scan", "safe-reading", "bug-hunt", "field-setup", "hay-pyramid", "follow-the-chart",
            "machine-family", "panel-shop", "manifest-match", "pigeonhole-prices", "hedge-cutter", "mastery-garden", "recursive-factorial",
            "recursive-power", "clamp-the-signal", "count-the-steps", "fast-market", "field-stats", "find-the-crop", "grid-totals",
            "improving-scores", "stock-the-stall", "threshold-count", "basket-rules", "crop-oracle", "pick-the-model", "pick-the-signal",
            "reward-trail", "score-the-model", "seed-sorter", "ones-and-zeros", "signal-codes", "signal-lamp", "guard-the-gate",
            "millers-cipher", "spot-the-attack", "squeeze-the-sacks", "harvest-log",
            "database-matcher", "mine-the-cube", "split-the-ledger", "tiny-processor", "pixel-crew", "chip-race", "cache-keeper",
            "fetch-and-run", "assembly-line", "backup-drives", "resource-desk", "os-duties", "bell-or-look", "tangled-tasks",
            "translator-race", "port-guard", "cloud-stack", "network-reach", "shared-nodes", "packet-path", "packet-delivery", "layer-wrap",
            "topology-pick", "server-desk", "share-the-load", "split-the-network", "address-office", "pick-the-cable", "packet-post",
            "route-planner", "fair-water", "three-ways-to-learn", "pick-the-hardware", "review-the-rules");

    /** The checks' relative tolerance for a double (crop-oracle, reward-trail, score-the-model): 1e-6, at least 1e-6 absolute. */
    private static final double DOUBLE_TOLERANCE = 1e-6;

    /** The visible run's frames other than the end frame: what Bossy (or the shelf) did on the field the island replays. */
    private static int actions(RunSession session) {
        int count = 0;
        for (String frame : session.runPart(null).recording().frames()) {
            if (!frame.contains("\"a\":\"end\"")) {
                count++;
            }
        }
        return count;
    }

    /** Whether two double literals agree within the checks' tolerance; a literal that does not parse never agrees. */
    private static boolean closeDoubles(String got, String want) {
        try {
            double a = Double.parseDouble(got);
            double b = Double.parseDouble(want);
            return Math.abs(a - b) <= DOUBLE_TOLERANCE * Math.max(1.0, Math.abs(b));
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private static final String PASS_ID = "ad-hoc";

    /** An objective whose harness calls one method, each case the same call. */
    private static ObjectiveSpec method(String name, String returns, List<String> params, Call call) {
        Check passes = new Check("passes", "Failed", (state, result) -> result.pass());
        return AdHocSpec.of(passes).withCases(10, (rng, index) -> new Case("the call", Plot.of(2, 2), call))
                .withRules(StructureRules.requiresMethod(name, params, returns, StructureRules.Caller.HARNESS));
    }

    private static Map<?, ?> adHoc(ObjectiveSpec spec, String source, long deadlineMillis, long graceMillis) throws Exception {
        return ObjectiveRunTests.run(ObjectiveRunTests.request("run-call-1", PASS_ID, Wrapper.NONE.wire(), source), Map.of(PASS_ID, spec), deadlineMillis,
                graceMillis).envelope();
    }

    static void register(TestKit kit) {
        kit.test("literals: ints, longs, booleans and engine objects", () -> {
            equal("12", arg(Call.of(12)), "int");
            equal("-3", arg(Call.of(-3)), "negative int");
            equal("-2147483648", arg(Call.of(Integer.MIN_VALUE)), "int min");
            equal("12L", arg(Call.of(12L)), "long");
            equal("-9223372036854775808L", arg(Call.of(Long.MIN_VALUE)), "long min");
            equal("true", arg(Call.of(true)), "true");
            equal("false", arg(Call.of(false)), "false");
            equal("shelf", arg(Call.shelf()), "shelf");
            equal("ledger", arg(Call.ledger()), "ledger");
            equal("farm", arg(Call.farm()), "farm");
            equal("drone", arg(Call.drone()), "drone");
        });

        kit.test("literals: doubles are Double.toString, with named constants for NaN and the infinities", () -> {
            equal("3.5", arg(Call.of(3.5)), "3.5");
            equal("-0.0", arg(Call.of(-0.0)), "negative zero");
            equal("0.0", arg(Call.of(0.0)), "zero");
            equal("1.0E-5", arg(Call.of(1e-5)), "exponent form");
            equal("1.0E10", arg(Call.of(1e10)), "large exponent");
            equal("Double.NaN", arg(Call.of(Double.NaN)), "NaN");
            equal("Double.POSITIVE_INFINITY", arg(Call.of(Double.POSITIVE_INFINITY)), "+inf");
            equal("Double.NEGATIVE_INFINITY", arg(Call.of(Double.NEGATIVE_INFINITY)), "-inf");
            equal("-0.0", ret("double", -0.0), "returned negative zero");
            equal("Double.NaN", ret("double", Double.NaN), "returned NaN");
        });

        kit.test("literals: strings use the four short escapes, \\uXXXX for every other control and non-ASCII character, and the empty string is two quotes", () -> {
            equal("\"wheat\"", arg(Call.of("wheat")), "plain");
            equal("\"\"", arg(Call.of("")), "empty");
            equal("\"a\\\"b\"", arg(Call.of("a\"b")), "quote");
            equal("\"\\\\\"", arg(Call.of("\\")), "backslash");
            equal("\"\\n\"", arg(Call.of("\n")), "newline");
            equal("\"\\t\"", arg(Call.of("\t")), "tab");
            equal("\"\\r\"", arg(Call.of("\r")), "carriage return");
            equal("\"" + UNICODE + "0000\"", arg(Call.of("\0")), "NUL");
            equal("\"" + UNICODE + "0008\"" + "", arg(Call.of("\b")), "backspace has no short escape");
            equal("\"" + UNICODE + "000C\"", arg(Call.of("\f")), "form feed has no short escape");
            equal("\"" + UNICODE + "007F\"", arg(Call.of("\u007f")), "DEL");
            equal("\"" + UNICODE + "00E9\"", arg(Call.of("\u00e9")), "e acute");
            equal("\"" + UNICODE + "2026\"", arg(Call.of("\u2026")), "a raw ellipsis is escaped too");
            equal("\"" + UNICODE + "D83C" + UNICODE + "DF3E\"", arg(Call.of("\uD83C\uDF3E")), "a surrogate pair, one escape per UTF-16 unit");
            equal("\"" + UNICODE + "D800\"", arg(Call.of("\uD800")), "a lone surrogate");
            equal("\" ~\"", arg(Call.of(" ~")), "the printable ASCII bounds stay as they are");
            String literal = arg(Call.of("caf\u00e9 \u2603 \"x\"\n"));
            check(literal.chars().allMatch(c -> c < 0x7f && c >= 0x20), "a String literal is printable ASCII: " + literal);
        });

        kit.test("literals: arrays are initializers, empty and nested, with null for a null array or element", () -> {
            equal("{3, 1, 2}", arg(Call.of(new int[] {3, 1, 2})), "ints");
            equal("{}", arg(Call.of(new int[0])), "empty ints");
            equal("{-1}", arg(Call.of(new int[] {-1})), "one negative");
            equal("{\"a\", \"b\"}", arg(Call.of(new String[] {"a", "b"})), "strings");
            equal("{}", arg(Call.of(new String[0])), "empty strings");
            equal("{{1, 2}, {3}}", arg(Call.of(new int[][] {{1, 2}, {3}})), "grid with unequal rows");
            equal("{{}, {}}", arg(Call.of(new int[][] {{}, {}})), "grid of empty rows");
            equal("{}", arg(Call.of(new int[0][])), "empty grid");
            equal("null", ret("int[]", null), "a null int[] return");
            equal("null", ret("String", null), "a null String return");
            equal("{\"a\", null}", ret("String[]", new String[] {"a", null}), "a null element");
            equal("{{1}, null}", ret("int[][]", new int[][] {{1}, null}), "a null row");
            equal("7", ret("int", 7), "int return");
            equal("7L", ret("long", 7L), "long return");
            equal("true", ret("boolean", true), "boolean return");
        });

        kit.test("literals: a return value over 1,000 characters is cut at 1,000 and ends with the marker, an exact fit is not", () -> {
            String exact = ret("String", "a".repeat(998));
            equal(1000, exact.length(), "a 1,000-character literal is kept whole");
            check(!exact.endsWith(MARKER), "no marker on an exact fit");
            String over = ret("String", "a".repeat(999));
            equal(1001, over.length(), "1,001 characters cut to 1,000 plus the marker");
            check(over.endsWith(MARKER) && over.startsWith("\"aaa"), "marker after the cut: " + over.substring(990));
            equal("\"" + "a".repeat(999) + MARKER, over, "the cut keeps the first 1,000 characters");
            String huge = ret("String", "z".repeat(5_000_000));
            equal(1001, huge.length(), "a huge string");
            int[] many = new int[200_000];
            String array = ret("int[]", many);
            equal(1001, array.length(), "a huge array");
            check(array.startsWith("{0, 0, 0") && array.endsWith(MARKER), "an array cut mid-list: " + array.substring(990));
            int[][] grid = new int[500][500];
            equal(1001, ret("int[][]", grid).length(), "a huge grid");
            check(ret("int[]", many).chars().filter(c -> c > 0x7e).count() == 1, "the marker is the only non-ASCII character");
        });

        kit.test("literals: a cut never lands inside an escape sequence", () -> {
            String e = UNICODE + "00E9";
            // Cap 8: the opening quote, 'a', 'b' (3 characters), then a 6-character escape would reach 9.
            equal("\"ab" + MARKER, Literals.returned("String", "ab\u00e9\u00e9", 8), "the escape is dropped whole");
            equal("\"ab" + e + MARKER, Literals.returned("String", "ab\u00e9\u00e9", 9), "an escape that fits exactly is kept");
            equal("\"ab" + e + MARKER, Literals.returned("String", "ab\u00e9\u00e9", 14), "the second escape would end at 15");
            equal("\"a\\n" + MARKER, Literals.returned("String", "a\nb", 4), "\\n fits whole, the next character is cut");
            equal("\"a" + MARKER, Literals.returned("String", "a\nb", 2), "a two-character escape that does not fit is dropped");
            equal("\"a\\\\" + MARKER, Literals.returned("String", "a\\b", 4), "a backslash escape that fits is kept, the rest cut");
            String full = ret("String", "\u00e9".repeat(500));
            String body = full.substring(1, full.length() - 1);
            equal(0, body.length() % 6, "whole escapes only: " + body.length());
            check(full.length() <= 1001, "within the cap: " + full.length());
            check(body.chars().filter(c -> c == '\\').count() * 6 == body.length(), "every six characters is one escape");
        });

        kit.test("literals: arguments are never cut", () -> {
            String long2 = arg(Call.of("a".repeat(5000)));
            equal(5002, long2.length(), "a 5,000-character string argument");
            check(!long2.contains(MARKER), "no marker");
            equal(6000, arg(Call.of(new int[2000])).length(), "an array argument keeps every element: {0, 0, ..., 0}");
        });

        kit.test("call: every method challenge's visible run has a call matching its visible Call, returned set for non-void methods", () -> {
            int methodChallenges = 0;
            int maxArg = 0;
            String maxArgId = "";
            int maxBytes = 0;
            String maxBytesId = "";
            List<String> problems = new ArrayList<>();
            List<String> withExpected = new ArrayList<>();
            for (ContentObjective objective : Content.objectives()) {
                Call expected = Harness.visibleCase(objective).call();
                Harness harness = HarnessRuns.harness(objective, wrapperOf(objective), ContentTests.program(objective, "solution"), HarnessRuns.SEED,
                        farmbots.core.Limits.CASE_DEADLINE_MILLIS);
                Rehearsal.run();
                check(harness.missingMethod().isEmpty(), objective.id() + ": the reference lacks a called method");
                RunSession session = harness.visibleSession();
                Harness.VisibleOutcome outcome = harness.runVisible();
                Envelope.VisibleCall call = harness.visibleCall();
                if (expected.isRun()) {
                    if (call != null) {
                        problems.add(objective.id() + " calls Strategy.run but has a call " + call);
                    }
                    // The field the island replays shows Bossy acting (founder ruling 2026-12-13, "A field where Bossy acts").
                    if (actions(session) == 0) {
                        problems.add(objective.id() + ": the reference does nothing on the visible field (no frame but the end)");
                    }
                    continue;
                }
                methodChallenges++;
                if (call == null) {
                    problems.add(objective.id() + " has no call");
                    continue;
                }
                if (!call.method().equals(expected.name()) || call.args().size() != expected.args().size()) {
                    problems.add(objective.id() + ": call " + call + " does not match " + expected.name() + "/" + expected.args().size());
                }
                if (outcome.status() != Status.OK) {
                    problems.add(objective.id() + ": the reference's visible run ended " + outcome.status());
                }
                boolean isVoid = returnType(objective, expected).equals("void");
                if (isVoid != (call.returned() == null)) {
                    problems.add(objective.id() + ": returned " + call.returned() + " for a " + returnType(objective, expected) + " method");
                }
                // The checks' one right value must be what the reference returns (run.call.expected; the results board): the
                // same literal, or for a double the same value within the checks' tolerance.
                if (call.expected() != null) {
                    withExpected.add(objective.id());
                    boolean same = call.expected().equals(call.returned())
                            || returnType(objective, expected).equals("double") && call.returned() != null && closeDoubles(call.returned(), call.expected());
                    if (!same) {
                        problems.add(objective.id() + ": the reference returned " + call.returned() + " where the checks expect " + call.expected());
                    }
                }
                for (String literal : call.args()) {
                    if (literal.length() > maxArg) {
                        maxArg = literal.length();
                        maxArgId = objective.id();
                    }
                }
                int bytes = callBytes(call);
                if (bytes > maxBytes) {
                    maxBytes = bytes;
                    maxBytesId = objective.id();
                }
                System.out.println("  call " + objective.id() + ": " + call.method() + "(" + String.join(", ", call.args()).replaceAll("(?s)(.{60}).*", "$1...")
                        + ") returned " + (call.returned() == null ? null : call.returned().replaceAll("(?s)(.{60}).*", "$1...")));
            }
            System.out.println("MEASURE objectives=" + Content.objectives().size() + " methodChallenges=" + methodChallenges + " longestArgLiteral=" + maxArg + " ("
                    + maxArgId + ") largestCallBytes=" + maxBytes + " (" + maxBytesId + ")");
            System.out.println("MEASURE expected=" + withExpected.size() + " " + withExpected);
            equal(List.of(), problems, "problems");
            check(methodChallenges > 0, "some objective is a method challenge");
            // Exactly the objectives whose checks name one right value carry it: no plain-value challenge left out, none extra.
            List<String> missing = new ArrayList<>(EXPECTED_VALUES);
            missing.removeAll(withExpected);
            List<String> extra = new ArrayList<>(withExpected);
            extra.removeAll(EXPECTED_VALUES);
            equal(List.of(), missing, "plain-value method challenges without an expected value");
            equal(List.of(), extra, "objectives with an unlisted expected value");
        });

        kit.test("call envelope: a method challenge's run carries the call with its return value; a strategy body's and the free plot's are null", () -> {
            Map<?, ?> found = ObjectiveRunTests.envelope(ObjectiveRunTests.request("run-call-1", FixtureSpecs.LEDGER_SEARCH_ID, Wrapper.NONE.wire(),
                    FixtureSpecs.SEARCH_REFERENCE));
            equal("ok", found.get("status"), "status");
            Case kase = ObjectiveRunTests.visible(new FixtureSpecs.LedgerSearch());
            int target = kase.call().args().get(1).intValue();
            int[] ledger = kase.plot().ledger();
            int expected = -1;
            for (int i = 0; i < ledger.length; i++) {
                if (ledger[i] == target) {
                    expected = i;
                }
            }
            equal(List.of("method", "args", "returned", "expected"), List.copyOf(((Map<?, ?>) RunCommandTests.at(found, "run", "call")).keySet()), "call keys, in order");
            equal(null, RunCommandTests.at(found, "run", "call", "expected"), "a spec whose checks name no right value has expected null");
            equal("find", RunCommandTests.at(found, "run", "call", "method"), "method");
            equal(List.of("ledger", Integer.toString(target)), RunCommandTests.at(found, "run", "call", "args"), "args");
            equal(Integer.toString(expected), RunCommandTests.at(found, "run", "call", "returned"), "returned");

            Map<?, ?> body = ObjectiveRunTests.envelope(ObjectiveRunTests.request("run-call-1", FixtureSpecs.SHELF_SORT_ID, Wrapper.STRATEGY_BODY.wire(),
                    FixtureSpecs.SORT_REFERENCE));
            check(body.get("run") instanceof Map<?, ?> run && run.containsKey("call") && run.get("call") == null, "a strategy body's run has call: null");
            Map<?, ?> free = ObjectiveRunTests.envelope(ObjectiveRunTests.request("run-call-1", "free-plot", Wrapper.STRATEGY_BODY.wire(), "drone.moveEast();\n"));
            check(free.get("run") instanceof Map<?, ?> run && run.containsKey("call") && run.get("call") == null, "the free plot's run has call: null");
        });

        kit.test("call envelope: a method that throws keeps its call, with returned null, on a runtime_error", () -> {
            ObjectiveSpec spec = method("check", "int", List.of("int"), Call.method("check", Call.of(-1)));
            Map<?, ?> envelope = adHoc(spec, "public class Strategy {\n    public int check(int value) {\n        throw new IllegalStateException(\"no\");\n    }\n}\n",
                    DEADLINE_MILLIS, GRACE_MILLIS);
            equal("runtime_error", envelope.get("status"), "status");
            equal("check", RunCommandTests.at(envelope, "run", "call", "method"), "method");
            equal(List.of("-1"), RunCommandTests.at(envelope, "run", "call", "args"), "args");
            equal(null, RunCommandTests.at(envelope, "run", "call", "returned"), "returned");
        });

        kit.test("call envelope: a void method has returned null on an ok run", () -> {
            ObjectiveSpec spec = method("note", "void", List.of("String", "double"), Call.method("note", Call.of("a\"b\u00e9"), Call.of(-0.0)));
            Map<?, ?> envelope = adHoc(spec, "public class Strategy {\n    public void note(String text, double weight) {\n    }\n}\n", DEADLINE_MILLIS,
                    GRACE_MILLIS);
            equal("ok", envelope.get("status"), "status");
            equal(List.of("\"a\\\"b" + UNICODE + "00E9\"", "-0.0"), RunCommandTests.at(envelope, "run", "call", "args"), "args");
            equal(null, RunCommandTests.at(envelope, "run", "call", "returned"), "returned");
        });

        kit.test("call envelope: a huge returned String or array is capped at 1,000 characters and the marker", () -> {
            ObjectiveSpec text = method("big", "String", List.of("int"), Call.method("big", Call.of(1)));
            String source = "public class Strategy {\n    public String big(int n) {\n        String s = \"\";\n        for (int i = 0; i < 3000; i++) {\n"
                    + "            s = s + \"\\u00e9\";\n        }\n        return s;\n    }\n}\n";
            Map<?, ?> envelope = adHoc(text, source, DEADLINE_MILLIS, GRACE_MILLIS);
            equal("ok", envelope.get("status"), "status");
            String returned = (String) RunCommandTests.at(envelope, "run", "call", "returned");
            check(returned.length() <= 1001 && returned.endsWith(MARKER) && returned.startsWith("\"" + UNICODE + "00E9"), "capped String: " + returned.length());
            equal(0, (returned.length() - 2) % 6, "whole escapes only");
            ObjectiveSpec ints = method("many", "int[]", List.of("int"), Call.method("many", Call.of(1)));
            Map<?, ?> second = adHoc(ints, "public class Strategy {\n    public int[] many(int n) {\n        return new int[5000];\n    }\n}\n", DEADLINE_MILLIS,
                    GRACE_MILLIS);
            String array = (String) RunCommandTests.at(second, "run", "call", "returned");
            equal(1001, array.length(), "capped array");
            check(array.startsWith("{0, 0, 0") && array.endsWith(MARKER), "array literal cut with the marker");
        });

        kit.test("call envelope: a time_limit inside the method keeps the call, with returned null", () -> {
            ObjectiveSpec spec = method("spin", "int", List.of("int"), Call.method("spin", Call.of(7)));
            String source = "public class Strategy {\n    public int spin(int n) {\n        long t = 0;\n        for (long i = 0; i < 1500000000L; i++) {\n"
                    + "            t += i;\n        }\n        return n;\n    }\n}\n";
            RunCommandTests.Result result = ObjectiveRunTests.run(ObjectiveRunTests.request("run-call-1", PASS_ID, Wrapper.NONE.wire(), source),
                    Map.of(PASS_ID, spec), 300, 100);
            Map<?, ?> envelope = result.envelope();
            equal("time_limit", envelope.get("status"), "status");
            equal("spin", RunCommandTests.at(envelope, "run", "call", "method"), "method");
            equal(List.of("7"), RunCommandTests.at(envelope, "run", "call", "args"), "args");
            equal(null, RunCommandTests.at(envelope, "run", "call", "returned"), "returned");
        });
    }
}
