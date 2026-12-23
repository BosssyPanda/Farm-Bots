package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.cli.DrillCommand;
import farmbots.cli.JvmStart;
import farmbots.core.Clock;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.harness.Hashes;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import java.util.function.Function;

/**
 * Drill mode is a lesson step's run (backend item U2; docs/design/u2-step-runs.md): {@code Main drill <request.json>}
 * looks the step up, checks the edit on the text, compiles the player's files and the reference through the step's
 * Gate, records the reference's fingerprints on the step's 3 mini-cases, then runs the player's program (the visible
 * case first, whose replay is the reply's run part) and compares. The steps here are fixtures (StepFixtures): no step
 * exists in content/ yet.
 */
final class DrillCommandTests {
    static final String RUN_ID = "drill-1";
    private static final String MARKER_LINE = RunCommandTests.MARKER_LINE;
    private static final String REFERENCE_FAILED = "infra-engine";

    private DrillCommandTests() {
    }

    static String request(String stepId, String wrapper, String name, String content) {
        return "{\"v\":2,\"runId\":\"" + RUN_ID + "\",\"mode\":\"drill\",\"objectiveId\":\"" + stepId + "\",\"wrapper\":\"" + wrapper
                + "\",\"files\":[{\"name\":\"" + name + "\",\"content\":" + JsonOut.quote(content) + "}],\"save\":null}";
    }

    static String body(String stepId, String body) {
        return request(stepId, Wrapper.STRATEGY_BODY.wire(), Wrapper.STRATEGY_FILE, body);
    }

    static String file(String stepId, String source) {
        return request(stepId, Wrapper.NONE.wire(), Wrapper.STRATEGY_FILE, source);
    }

    static RunCommandTests.Result drill(String requestJson, Function<String, String> steps, long deadlineMillis, long graceMillis) throws Exception {
        return drill(requestJson, steps, RunCommandTests.STARTED_NOW, deadlineMillis, graceMillis);
    }

    static RunCommandTests.Result drill(String requestJson, Function<String, String> steps, JvmStart jvmStart, long deadlineMillis, long graceMillis)
            throws Exception {
        Path path = Files.createTempFile("farmbots-drill-", ".json");
        try {
            Files.writeString(path, requestJson, StandardCharsets.UTF_8);
            return RunCommandTests.execute(path.toString(), out -> out, (sink, errors, halter) -> new DrillCommand(Clock.SYSTEM,
                    jvmStart, sink, errors, halter, deadlineMillis, graceMillis, steps));
        } finally {
            Files.deleteIfExists(path);
        }
    }

    static RunCommandTests.Result drill(String requestJson, Function<String, String> steps) throws Exception {
        return drill(requestJson, steps, Limits.DRILL_DEADLINE_MILLIS, Limits.WATCHDOG_GRACE_MILLIS);
    }

    static RunCommandTests.Result drill(String requestJson) throws Exception {
        return drill(requestJson, StepFixtures.registry());
    }

    static Object at(Map<?, ?> envelope, Object... path) {
        return RunCommandTests.at(envelope, path);
    }

    /** The message of the verdict's check with this id. */
    static String message(Map<?, ?> envelope, String id) {
        for (Object entry : (List<?>) at(envelope, "verdict", "checks")) {
            Map<?, ?> check = (Map<?, ?>) entry;
            if (check.get("id").equals(id)) {
                return (String) check.get("message");
            }
        }
        throw new AssertionError("no check " + id + " in " + envelope.get("verdict"));
    }

    /** A tweak whose answer is the given token. */
    static String tweak(String token) {
        return StepFixtures.TWEAK_PREFIX + token + StepFixtures.TWEAK_SUFFIX;
    }

    /** A write answer: the given lines between the method's head and its end. */
    static String write(String lines) {
        return StepFixtures.WRITE_PREFIX + lines + StepFixtures.WRITE_SUFFIX;
    }

    static Map<?, ?> envelope(String request) throws Exception {
        return drill(request).envelope();
    }

    static void register(TestKit kit) {
        kit.test("drill command: a tweak with the right token passes: one ok envelope with the case 0 replay, 3 of 3 cases, the run id's seed", () -> {
            RunCommandTests.Result result = drill(body(StepFixtures.TWEAK_ID, tweak("WHEAT")));
            equal(0, result.code(), "exit code");
            equal(MARKER_LINE, result.stderr(), "stderr: only the marker line");
            equal(List.of(), result.halts(), "halts");
            check(result.streamsStayCaptured(), "player output stays captured");
            Map<?, ?> envelope = result.envelope();
            equal(List.of("v", "runId", "objectiveId", "status", "diagnostics", "run", "verdict", "meta"), List.copyOf(envelope.keySet()), "keys");
            equal("ok", envelope.get("status"), "status");
            equal(RUN_ID, envelope.get("runId"), "runId");
            equal(StepFixtures.TWEAK_ID, envelope.get("objectiveId"), "objectiveId: the step id");
            check(envelope.get("run") != null, "a step run carries the case 0 replay");
            check(((List<?>) at(envelope, "run", "frames")).size() > 0, "the replay has frames: " + envelope.get("run"));
            equal(true, at(envelope, "verdict", "passed"), "passed: " + envelope.get("verdict"));
            equal(3L, at(envelope, "verdict", "cases", "passed"), "every case passed");
            equal(3L, at(envelope, "verdict", "cases", "total"), "total: the 3 mini-cases");
            equal(Hashes.seedFor(RUN_ID), at(envelope, "verdict", "seed"), "the seed comes from the run id");
            equal(Hashes.codeHash(Wrapper.STRATEGY_BODY, List.of(new SourceFile(Wrapper.STRATEGY_FILE, tweak("WHEAT")))),
                    at(envelope, "verdict", "codeHash"), "codeHash is the player's code");
            equal(List.of("completes", "matches-goal"), List.of(((Map<?, ?>) ((List<?>) at(envelope, "verdict", "checks")).get(0)).get("id"),
                    ((Map<?, ?>) ((List<?>) at(envelope, "verdict", "checks")).get(1)).get("id")), "the checks");
        });

        kit.test("drill command: a tweak with the wrong token fails with the counterexample, and the replay shows the same field", () -> {
            Map<?, ?> envelope = envelope(body(StepFixtures.TWEAK_ID, tweak("CORN")));
            equal("ok", envelope.get("status"), "status");
            equal(false, at(envelope, "verdict", "passed"), "passed");
            String message = message(envelope, "matches-goal");
            check(message.startsWith("Wrong result. For the ") && message.endsWith(" field your code left corn at (1, 0); the goal has wheat there."),
                    "the counterexample: " + message);
            equal(null, message(envelope, "completes"), "every case completed");
            equal(0L, at(envelope, "verdict", "cases", "passed"), "no case passed");
            check(envelope.get("run") != null, "the replay comes with a failed verdict too");
        });

        kit.test("drill command: a fix shows the authored symptom whole, never the expected state; the repaired program passes", () -> {
            Map<?, ?> broken = envelope(body(StepFixtures.FIX_ID, StepFixtures.FIX_SCAFFOLD));
            equal("ok", broken.get("status"), "status");
            equal(false, at(broken, "verdict", "passed"), "the bug is still there");
            equal("Bossy leaves the last tile bare.", message(broken, "matches-goal"), "the symptom, with no frame");
            Map<?, ?> fixed = envelope(body(StepFixtures.FIX_ID, StepFixtures.FIX_REFERENCE));
            equal(true, at(fixed, "verdict", "passed"), "fixed: " + fixed.get("verdict"));
            Map<?, ?> other = envelope(body(StepFixtures.FIX_ID, "for (int x = 0; x < farm.width(); x++) {\n    drone.plant(Crop.WHEAT);\n"
                    + "    if (x != farm.width() - 1) {\n        drone.moveEast();\n    }\n}\n"));
            equal(true, at(other, "verdict", "passed"), "another correct way passes: " + other.get("verdict"));
        });

        kit.test("drill command: a wrong repair of a fix shows the counterexample, not the symptom of the bug it no longer has; the same bug in other words keeps the symptom", () -> {
            String corn = "for (int x = 0; x < farm.width(); x++) {\n    drone.plant(Crop.CORN);\n    if (x < farm.width() - 1) {\n        drone.moveEast();\n    }\n}\n";
            long passStarted = System.nanoTime();
            envelope(body(StepFixtures.FIX_ID, StepFixtures.FIX_REFERENCE));
            long passMillis = (System.nanoTime() - passStarted) / 1_000_000;
            long wrongStarted = System.nanoTime();
            Map<?, ?> wrong = envelope(body(StepFixtures.FIX_ID, corn));
            long wrongMillis = (System.nanoTime() - wrongStarted) / 1_000_000;
            System.out.println("  fix drill, in this JVM: right repair " + passMillis + " ms; wrong repair, with the given program run too " + wrongMillis + " ms (1-min load "
                    + String.format("%.1f", java.lang.management.ManagementFactory.getOperatingSystemMXBean().getSystemLoadAverage()) + ")");
            equal("ok", wrong.get("status"), "status");
            equal(false, at(wrong, "verdict", "passed"), "still wrong");
            String message = message(wrong, "matches-goal");
            check(message.startsWith("Wrong result. For the ") && message.endsWith(" your code left corn at (0, 0); the goal has wheat there."),
                    "the counterexample, not the symptom: " + message);
            Map<?, ?> shorter = envelope(body(StepFixtures.FIX_ID, StepFixtures.FIX_SCAFFOLD.replace("farm.width() - 1; x++", "farm.width() - 2; x++")));
            check(message(shorter, "matches-goal").startsWith("Wrong result. For the "), "a loop that is shorter still: " + message(shorter, "matches-goal"));
            String same = "int last = farm.width() - 1;\nfor (int x = 0; x < last; x++) {\n    drone.plant(Crop.WHEAT);\n    if (x < farm.width() - 1) {\n"
                    + "        drone.moveEast();\n    }\n}\n";
            equal("Bossy leaves the last tile bare.", message(envelope(body(StepFixtures.FIX_ID, same)), "matches-goal"),
                    "another way to write the same bug is still that bug");
        });

        kit.test("drill command: a fix whose bug is a crash: a program that no longer crashes but is wrong gets the counterexample; the given that never ends is no match either", () -> {
            String crash = "drone.plant(Crop.WHEAT);\nint[] a = new int[1];\na[1] = 2;\n";
            String id = "T3.1/fix";
            Function<String, String> steps = StepFixtures.registryOf(id, StepFixtures.json(id, "fix", "strategy-body", StepFixtures.RUN_CASES,
                    StepFixtures.COMPARE_DEFAULT, "null", "The method stops with an error and never plants.", crash, "null", "drone.plant(Crop.WHEAT);\n"));
            Map<?, ?> wrong = drill(body(id, "drone.plant(Crop.CORN);\n"), steps).envelope();
            equal(false, at(wrong, "verdict", "passed"), "wrong");
            check(message(wrong, "matches-goal").startsWith("Wrong result. For the ") && message(wrong, "matches-goal").contains("left corn at (0, 0)"),
                    "no crash any more: " + message(wrong, "matches-goal"));
            equal(true, at(drill(body(id, "drone.plant(Crop.WHEAT);\n"), steps).envelope(), "verdict", "passed"), "the right repair passes");
            String never = "T3.2/fix";
            Function<String, String> loop = StepFixtures.registryOf(never, StepFixtures.json(never, "fix", "strategy-body", StepFixtures.RUN_CASES,
                    StepFixtures.COMPARE_DEFAULT, "null", "Bossy never stops.", "drone.plant(Crop.WHEAT);\nwhile (true) {\n    drone.x();\n}\n", "null",
                    "drone.plant(Crop.WHEAT);\n"));
            long started = System.nanoTime();
            Map<?, ?> other = drill(body(never, "drone.plant(Crop.CORN);\n"), loop).envelope();
            long millis = (System.nanoTime() - started) / 1_000_000;
            check(message(other, "matches-goal").startsWith("Wrong result. For the "), "counterexample: " + message(other, "matches-goal"));
            check(millis < 4_000, "asking what the given program does costs well under a second (" + millis + " ms in all, on a busy machine)");
        });

        kit.test("drill command: a write step compares the returned value; any code that returns the right answers passes", () -> {
            for (String answer : List.of("        return n * 2;\n", "        return n + n;\n", "        int twice = n;\n        twice += n;\n        return twice;\n")) {
                Map<?, ?> envelope = envelope(file(StepFixtures.WRITE_ID, write(answer)));
                equal(true, at(envelope, "verdict", "passed"), answer + ": " + envelope.get("verdict"));
                equal("ok", envelope.get("status"), "status");
            }
            Map<?, ?> envelope = envelope(file(StepFixtures.WRITE_ID, write("        return n * 3;\n")));
            equal(false, at(envelope, "verdict", "passed"), "n * 3");
            String message = message(envelope, "matches-goal");
            check(message.matches("Wrong result\\. For doubleIt\\(\\d+\\) your method returned \\d+; the right answer is \\d+\\."), "the counterexample: "
                    + message);
            check(envelope.get("run") != null && at(envelope, "run", "call", "method").equals("doubleIt"), "the visible call is the case 0 call: "
                    + envelope.get("run"));
        });

        kit.test("drill command: comment-only and blank lines of a write edit are free; more code lines than the cap is gate_error step-too-long", () -> {
            Map<?, ?> free = envelope(file(StepFixtures.WRITE_ID, write("        // A\n\n        // B\n        // C\n        // D\n        return n * 2;\n")));
            equal(true, at(free, "verdict", "passed"), "comments are free: " + free.get("verdict"));
            Map<?, ?> long4 = envelope(file(StepFixtures.WRITE_ID, write("        int a = n;\n        int b = a;\n        int c = b;\n        return c * 2;\n")));
            equal("gate_error", long4.get("status"), "four code lines");
            equal("step-too-long", at(long4, "diagnostics", 0, "code"), "code");
            equal(null, long4.get("verdict"), "no verdict");
            equal(null, long4.get("run"), "no run");
            check(((String) at(long4, "diagnostics", 0, "message")).startsWith("That is more than 3 lines."), "message: " + at(long4, "diagnostics", 0, "message"));
        });

        kit.test("drill command: a tweak that is not one token is gate_error step-one-token, placed where the edit starts", () -> {
            Map<?, ?> envelope = envelope(body(StepFixtures.TWEAK_ID, tweak("WHEAT); drone.plant(Crop.WHEAT")));
            equal("gate_error", envelope.get("status"), "status");
            equal("step-one-token", at(envelope, "diagnostics", 0, "code"), "code");
            equal(3L, at(envelope, "diagnostics", 0, "line"), "line");
            equal("Strategy.java", at(envelope, "diagnostics", 0, "file"), "file");
            equal(null, envelope.get("verdict"), "verdict");
            Map<?, ?> blank = envelope(body(StepFixtures.TWEAK_ID, tweak("")));
            equal("step-one-token", at(blank, "diagnostics", 0, "code"), "an empty edit is no token");
            Map<?, ?> spaced = envelope(body(StepFixtures.TWEAK_ID, tweak(" WHEAT ")));
            equal(true, at(spaced, "verdict", "passed"), "spaces around the token do not count: " + spaced.get("verdict"));
        });

        kit.test("drill command: one sign or one number the player mistypes (=>, =, |, - 1) is not refused as more than one token: javac answers it", () -> {
            for (String slip : List.of("=>", "=<", "=", "|", "&&&", "- 1")) {
                Map<?, ?> envelope = envelope(body(StepFixtures.TWEAK_ID, tweak(slip)));
                check(!"gate_error".equals(envelope.get("status")), slip + " reaches the compiler: " + envelope.get("status") + " " + envelope.get("diagnostics"));
                equal("compile_error", envelope.get("status"), slip + ": the compiler's own complaint");
            }
        });

        kit.test("drill command: a change outside the marked part is gate_error step-locked-part, on the first line changed", () -> {
            Map<?, ?> head = envelope(body(StepFixtures.TWEAK_ID, tweak("WHEAT").replace("drone.plant(Crop.WHEAT);\ndrone.moveEast();", "drone.plant(Crop.CORN);\ndrone.moveEast();")));
            equal("gate_error", head.get("status"), "status");
            equal("step-locked-part", at(head, "diagnostics", 0, "code"), "code");
            equal(1L, at(head, "diagnostics", 0, "line"), "line");
            Map<?, ?> tail = envelope(body(StepFixtures.TWEAK_ID, tweak("WHEAT") + "// more\n"));
            equal("step-locked-part", at(tail, "diagnostics", 0, "code"), "a line after the edit");
            Map<?, ?> shortened = envelope(body(StepFixtures.TWEAK_ID, "drone.plant(Crop.WHEAT);\n"));
            equal("step-locked-part", at(shortened, "diagnostics", 0, "code"), "text cut away");
            Map<?, ?> head2 = envelope(file(StepFixtures.WRITE_ID, write("        return n * 2;\n").replace("public int doubleIt", "public long doubleIt")));
            equal("step-locked-part", at(head2, "diagnostics", 0, "code"), "the method head of a write");
            Map<?, ?> crlf = envelope(body(StepFixtures.TWEAK_ID, tweak("WHEAT").replace("\n", "\r\n")));
            equal(true, at(crlf, "verdict", "passed"), "Windows line ends are the same text: " + crlf.get("verdict"));
        });

        kit.test("drill command: a fix has no marked part, so any edit is allowed; the Gate still refuses what is not IB Java", () -> {
            Map<?, ?> gate = envelope(body(StepFixtures.FIX_ID, "System.exit(0);\n"));
            equal("gate_error", gate.get("status"), "status");
            check(!((String) at(gate, "diagnostics", 0, "code")).startsWith("step-"), "a Gate code: " + at(gate, "diagnostics", 0, "code"));
            Map<?, ?> inside = envelope(file(StepFixtures.WRITE_ID, write("        System.exit(0);\n        return n * 2;\n")));
            equal("gate_error", inside.get("status"), "the Gate checks inside the edit of a write");
            equal(null, inside.get("verdict"), "verdict");
        });

        kit.test("drill command: compile_error and runtime_error come back as in run mode, with the diagnostics or the run part's error", () -> {
            Map<?, ?> compile = envelope(file(StepFixtures.WRITE_ID, write("        return;\n")));
            equal("compile_error", compile.get("status"), "status");
            equal(null, compile.get("verdict"), "verdict");
            Map<?, ?> crash = envelope(file(StepFixtures.WRITE_ID, write("        return n / 0;\n")));
            equal("runtime_error", crash.get("status"), "status");
            equal("ArithmeticException", at(crash, "run", "runtimeError", "type"), "the run part carries the error");
            equal(false, at(crash, "verdict", "passed"), "passed");
            check(message(crash, "completes").startsWith("Runtime error. For "), "completes: " + message(crash, "completes"));
        });

        kit.test("drill command: position and ticks are compared only when the step says so; counted operations never reach a step with ignore", () -> {
            String both = "T2.1/write";
            Function<String, String> steps = StepFixtures.registryOf(both, StepFixtures.moves(both, true, true), "T2.2/write",
                    StepFixtures.moves("T2.2/write", false, false), "T2.3/write", StepFixtures.moves("T2.3/write", false, true));
            String swerve = "    drone.move(i == 0 ? Direction.SOUTH : Direction.EAST);\n";
            Map<?, ?> position = drill(body(both, StepFixtures.movesWith(swerve)), steps).envelope();
            equal(false, at(position, "verdict", "passed"), "another route ends elsewhere");
            check(message(position, "matches-goal").endsWith("your drone ended at (1, 1); the goal ends at (2, 0)."), message(position, "matches-goal"));
            String slow = "    drone.moveEast();\n    drone.harvest();\n";
            Map<?, ?> ticks = drill(body("T2.3/write", StepFixtures.movesWith(slow)), steps).envelope();
            equal(false, at(ticks, "verdict", "passed"), "slower, same place");
            check(message(ticks, "matches-goal").matches(".*your code took 6 ticks; the goal takes 2\\."), message(ticks, "matches-goal"));
            equal(true, at(drill(body("T2.2/write", StepFixtures.movesWith(swerve)), steps).envelope(), "verdict", "passed"), "not compared, so it passes");
            equal(true, at(drill(body("T2.2/write", StepFixtures.movesWith(slow)), steps).envelope(), "verdict", "passed"), "ticks not compared");
            equal(true, at(drill(body(both, StepFixtures.movesWith("    drone.moveEast();\n")), steps).envelope(), "verdict", "passed"), "the reference route");
        });

        kit.test("drill command: an unknown step is infra_error: exit 2, one stderr line, no request value echoed, no player code", () -> {
            RunCommandTests.Result result = drill(body("Z9.9/tweak", "drone.moveEast();\n"));
            equal(2, result.code(), "exit code");
            Map<?, ?> envelope = result.envelope();
            equal("infra_error", envelope.get("status"), "status");
            equal(null, envelope.get("runId"), "runId");
            equal(null, envelope.get("objectiveId"), "objectiveId");
            equal("infra-request", at(envelope, "diagnostics", 0, "code"), "code");
            equal(null, envelope.get("verdict"), "verdict");
            check(result.stderr().startsWith("farmbots: ") && result.stderr().indexOf('\n') == result.stderr().length() - 1, "one stderr line: "
                    + result.stderr());
            check(!result.stderr().contains("Z9.9") && !result.stdout().contains("Z9.9"), "the step id is not echoed: " + result.stderr());
        });

        kit.test("drill command: an objective id, free-plot or a run-mode request is infra_error before any step is looked up", () -> {
            for (String id : List.of("fixture-shelf-sort", "free-plot")) {
                RunCommandTests.Result result = drill(body(id, "drone.moveEast();\n"));
                equal(2, result.code(), id + ": exit code");
                equal("infra-request", at(result.envelope(), "diagnostics", 0, "code"), id + ": code");
                check(!result.stderr().contains(MARKER_LINE), "no player code started");
            }
            String runRequest = body(StepFixtures.TWEAK_ID, tweak("WHEAT")).replace("\"mode\":\"drill\"", "\"mode\":\"run\"");
            RunCommandTests.Result result = drill(runRequest);
            equal(2, result.code(), "exit code");
            equal("infra_error", result.envelope().get("status"), "status");
            String withSave = body(StepFixtures.TWEAK_ID, tweak("WHEAT")).replace("\"save\":null", "\"save\":{}");
            equal(2, drill(withSave).code(), "a drill with a save is refused");
        });

        kit.test("drill command: another wrapper or other file names than the step's scaffold are infra_error infra-request", () -> {
            RunCommandTests.Result wrapper = drill(request(StepFixtures.WRITE_ID, Wrapper.STRATEGY_BODY.wire(), Wrapper.STRATEGY_FILE, write("        return n * 2;\n")));
            equal(2, wrapper.code(), "wrong wrapper: exit code");
            equal("infra-request", at(wrapper.envelope(), "diagnostics", 0, "code"), "wrong wrapper: code");
            RunCommandTests.Result name = drill(request(StepFixtures.WRITE_ID, Wrapper.NONE.wire(), "Other.java", write("        return n * 2;\n")));
            equal(2, name.code(), "wrong file name: exit code");
            equal("infra-request", at(name.envelope(), "diagnostics", 0, "code"), "wrong file name: code");
            check(!name.stderr().contains(MARKER_LINE), "no player code started");
        });

        kit.test("drill command: a step whose JSON is unreadable or whose recipe is broken is infra_error infra-engine, before player code", () -> {
            Function<String, String> garbled = StepFixtures.registryOf(StepFixtures.TWEAK_ID, "{\"id\":");
            RunCommandTests.Result json = drill(body(StepFixtures.TWEAK_ID, tweak("WHEAT")), garbled);
            equal(2, json.code(), "exit code");
            equal(REFERENCE_FAILED, at(json.envelope(), "diagnostics", 0, "code"), "code");
            String recipe = StepFixtures.json(StepFixtures.TWEAK_ID, "tweak", "strategy-body", "{\"call\":{\"run\":true},\"plot\":{\"width\":\"wide\",\"height\":1}}",
                    StepFixtures.COMPARE_DEFAULT, "null", null, StepFixtures.TWEAK_SCAFFOLD,
                    StepFixtures.region("token", StepFixtures.TWEAK_PREFIX, "CORN", StepFixtures.TWEAK_SUFFIX), StepFixtures.TWEAK_REFERENCE);
            RunCommandTests.Result broken = drill(body(StepFixtures.TWEAK_ID, tweak("WHEAT")), StepFixtures.registryOf(StepFixtures.TWEAK_ID, recipe));
            equal(2, broken.code(), "a recipe the generator cannot read: exit code");
            equal(REFERENCE_FAILED, at(broken.envelope(), "diagnostics", 0, "code"), "code");
            check(!broken.stderr().contains(MARKER_LINE), "no player code started: " + broken.stderr());
        });

        kit.test("drill command: a reference that does not compile, lacks the method or does not complete is the content's fault: infra_error, never the player's", () -> {
            String[] references = {write("        return ;\n"), "public class Strategy {\n}\n", write("        return n / 0;\n")};
            for (String reference : references) {
                Function<String, String> steps = StepFixtures.registryOf(StepFixtures.WRITE_ID, StepFixtures.writeWithReference(reference));
                RunCommandTests.Result result = drill(file(StepFixtures.WRITE_ID, write("        return n * 2;\n")), steps);
                equal(2, result.code(), "exit code for " + reference);
                equal("infra_error", result.envelope().get("status"), "status");
                equal(REFERENCE_FAILED, at(result.envelope(), "diagnostics", 0, "code"), "code");
                equal(null, result.envelope().get("verdict"), "no verdict");
            }
        });

        kit.test("drill command: the reply is the same bytes for the same run id and differs in the seed for another", () -> {
            String request = body(StepFixtures.TWEAK_ID, tweak("CORN"));
            RunCommandTests.Result first = drill(request);
            RunCommandTests.Result second = drill(request);
            equal(DeterminismTests.verdictOf(first.stdout().strip()), DeterminismTests.verdictOf(second.stdout().strip()), "the same verdict bytes");
            String other = request.replace(RUN_ID, "drill-2");
            check(!at(drill(other).envelope(), "verdict", "seed").equals(at(first.envelope(), "verdict", "seed")), "another run id, another seed");
        });

        kit.test("drill command: case 0 is fixed per step: the replay's field is the same on every run id", () -> {
            String request = body(StepFixtures.TWEAK_ID, tweak("WHEAT"));
            Object first = at(drill(request).envelope(), "run", "start");
            Object second = at(drill(request.replace(RUN_ID, "drill-77")).envelope(), "run", "start");
            equal(first, second, "the start keyframe of the visible case");
        });

        kit.test("drill command: pins Locale.ROOT and UTC as run mode does, so a method's String answer never follows the host", () -> {
            java.util.Locale savedLocale = java.util.Locale.getDefault();
            java.util.TimeZone savedZone = java.util.TimeZone.getDefault();
            RunCommandTests.Result result;
            try {
                java.util.Locale.setDefault(java.util.Locale.forLanguageTag("tr-TR"));
                java.util.TimeZone.setDefault(java.util.TimeZone.getTimeZone("Pacific/Auckland"));
                result = drill(file(StepFixtures.WRITE_ID, write("        return n * 2;\n")));
            } finally {
                java.util.Locale.setDefault(savedLocale);
                java.util.TimeZone.setDefault(savedZone);
            }
            equal(true, at(result.envelope(), "verdict", "passed"), "passes under a Turkish locale: " + result.stdout());
        });

        kit.test("drill command: at the deadline the running case stops at its next engine call: time_limit with the partial verdict and the replay", () -> {
            long started = System.nanoTime();
            RunCommandTests.Result result = drill(body(StepFixtures.FIX_ID, "while (true) {\n    for (int i = 0; i < 1000000; i++) {\n    }\n    drone.x();\n}\n"),
                    StepFixtures.registry(), 600, 5_000);
            long millis = (System.nanoTime() - started) / 1_000_000;
            equal(0, result.code(), "exit code");
            equal(List.of(), result.halts(), "the main thread wrote it, not the watchdog (" + HarnessTests.loadNote(millis) + ")");
            Map<?, ?> envelope = result.envelope();
            equal("time_limit", envelope.get("status"), "status");
            equal(false, at(envelope, "verdict", "passed"), "the partial verdict fails");
            check(message(envelope, "completes").startsWith("Too slow. "), "completes: " + message(envelope, "completes"));
            check(message(envelope, "matches-goal").startsWith("Not checked") || message(envelope, "matches-goal").startsWith("Too slow"),
                    "the rest did not run: " + message(envelope, "matches-goal"));
            check(envelope.get("run") != null, "the visible run's frames so far come with it");
            check(millis < 5_000, "ended near the deadline, not the grace: " + HarnessTests.loadNote(millis));
        });

        kit.test("drill command: past deadline + grace the watchdog writes time_limit with the partial verdict and halts with 0 (D10)", () -> {
            String program = "long n = 0;\nfor (long i = 0; i < 3000000000L; i++) {\n    n += i ^ (n >>> 3);\n}\nif (n == 42) {\n    drone.moveEast();\n}\n";
            long started = System.nanoTime();
            RunCommandTests.Result result = drill(body(StepFixtures.FIX_ID, program), StepFixtures.registry(), 800, 100);
            long millis = (System.nanoTime() - started) / 1_000_000;
            equal(0, result.code(), "exit code");
            equal(List.of(0), result.halts(), "the watchdog halted with 0 (" + HarnessTests.loadNote(millis) + ")");
            Map<?, ?> envelope = result.envelope();
            equal("time_limit", envelope.get("status"), "status");
            check(envelope.get("run") != null, "the visible run's part so far");
            check(message(envelope, "completes").startsWith("Too slow. "), "completes: " + message(envelope, "completes"));
        });

        kit.test("drill command: a deadline that passes while the reference is still running ends as time_limit with no run and no verdict", () -> {
            String slowReference = "long n = 0;\nfor (long i = 0; i < 3000000000L; i++) {\n    n += i ^ (n >>> 3);\n}\nif (n == 42) {\n    drone.moveEast();\n}\n";
            String step = StepFixtures.json(StepFixtures.FIX_ID, "fix", "strategy-body", StepFixtures.RUN_CASES, StepFixtures.COMPARE_DEFAULT, "null", "x",
                    StepFixtures.FIX_SCAFFOLD, "null", slowReference);
            RunCommandTests.Result result = drill(body(StepFixtures.FIX_ID, StepFixtures.FIX_REFERENCE), StepFixtures.registryOf(StepFixtures.FIX_ID, step), 800, 100);
            equal(0, result.code(), "exit code");
            equal(List.of(0), result.halts(), "the watchdog halted");
            Map<?, ?> envelope = result.envelope();
            equal("time_limit", envelope.get("status"), "status");
            equal(null, envelope.get("run"), "no run yet");
            equal(null, envelope.get("verdict"), "no verdict yet");
        });

        kit.test("drill command: a slow start (the JVM already up for 5 s, past the 3 s deadline) does not refuse the right answer: the clock for the player starts at the marker", () -> {
            RunCommandTests.Result result = drill(body(StepFixtures.FIX_ID, StepFixtures.FIX_REFERENCE), StepFixtures.registry(), () -> 5_000L,
                    Limits.DRILL_DEADLINE_MILLIS, Limits.WATCHDOG_GRACE_MILLIS);
            equal(0, result.code(), "exit code");
            Map<?, ?> envelope = result.envelope();
            equal("ok", envelope.get("status"), "status: " + result.stdout());
            equal(List.of(), result.halts(), "no watchdog write or halt: 5 s is past deadline + grace (3.25 s), yet nothing struck before the marker");
            equal(true, at(envelope, "verdict", "passed"), "passed: " + envelope.get("verdict"));
        });

        kit.test("drill command: an endless loop after a slow start still ends as time_limit, a player window after the marker (not never)", () -> {
            long started = System.nanoTime();
            RunCommandTests.Result result = drill(body(StepFixtures.FIX_ID, "while (true) {\n    drone.x();\n}\n"), StepFixtures.registry(), () -> 5_000L, 600,
                    5_000);
            long millis = (System.nanoTime() - started) / 1_000_000;
            equal(0, result.code(), "exit code");
            equal("time_limit", result.envelope().get("status"), "status");
            check(millis < 5_000, "ended at the player window, not the grace: " + HarnessTests.loadNote(millis));
        });
    }
}
