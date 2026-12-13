package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.cli.DrillCommand;
import farmbots.core.Clock;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.Check;
import farmbots.harness.Hashes;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.SourceFile;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;

/**
 * Drill mode, the M1 step 4 stub (blueprint build order; AGENTS.md §5.2 drill budget 3 s): {@code Main drill
 * <request.json>} looks the objective up in a registry (step 5 generates it), compiles through its Gate,
 * runs its hidden cases and writes one envelope with the verdict and no run part. The deadline and the
 * watchdog work as in run mode, with the harness's partial verdict (D10).
 */
final class DrillCommandTests {
    static final String RUN_ID = "drill-1";
    private static final String MARKER_LINE = RunCommandTests.MARKER_LINE;

    private DrillCommandTests() {
    }

    static String request(String objectiveId, String wrapper, String content) {
        return "{\"v\":2,\"runId\":\"" + RUN_ID + "\",\"mode\":\"drill\",\"objectiveId\":\"" + objectiveId + "\",\"wrapper\":\"" + wrapper
                + "\",\"files\":[{\"name\":\"Strategy.java\",\"content\":" + JsonOut.quote(content) + "}],\"save\":null}";
    }

    static String body(String objectiveId, String body) {
        return request(objectiveId, Wrapper.STRATEGY_BODY.wire(), body);
    }

    static String file(String objectiveId, String source) {
        return request(objectiveId, Wrapper.NONE.wire(), source);
    }

    static RunCommandTests.Result drill(String requestJson, Map<String, ObjectiveSpec> registry, long deadlineMillis, long graceMillis)
            throws Exception {
        Path path = Files.createTempFile("farmbots-drill-", ".json");
        try {
            Files.writeString(path, requestJson, StandardCharsets.UTF_8);
            return RunCommandTests.execute(path.toString(), out -> out, (sink, errors, halter) -> new DrillCommand(Clock.SYSTEM,
                    RunCommandTests.STARTED_NOW, sink, errors, halter, deadlineMillis, graceMillis, registry));
        } finally {
            Files.deleteIfExists(path);
        }
    }

    static RunCommandTests.Result drill(String requestJson) throws Exception {
        return drill(requestJson, FixtureSpecs.registry(), Limits.DRILL_DEADLINE_MILLIS, Limits.WATCHDOG_GRACE_MILLIS);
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

    static void register(TestKit kit) {
        kit.test("drill command: the reference passes: one ok envelope, no run, the verdict with the run id's seed, the code's hash and ops", () -> {
            RunCommandTests.Result result = drill(body(FixtureSpecs.SHELF_SORT_ID, FixtureSpecs.SORT_REFERENCE));
            equal(0, result.code(), "exit code");
            equal(MARKER_LINE, result.stderr(), "stderr: only the marker line");
            equal(List.of(), result.halts(), "halts");
            check(result.streamsStayCaptured(), "player output stays captured");
            Map<?, ?> envelope = result.envelope();
            equal(List.of("v", "runId", "objectiveId", "status", "diagnostics", "run", "verdict", "meta"), List.copyOf(envelope.keySet()), "keys");
            equal("ok", envelope.get("status"), "status");
            equal(RUN_ID, envelope.get("runId"), "runId");
            equal(FixtureSpecs.SHELF_SORT_ID, envelope.get("objectiveId"), "objectiveId");
            equal(null, envelope.get("run"), "a drill has no replay");
            equal(true, at(envelope, "verdict", "passed"), "passed: " + envelope.get("verdict"));
            equal(List.of("passed", "checks", "seed", "codeHash", "ops", "cases"), List.copyOf(((Map<?, ?>) envelope.get("verdict")).keySet()), "verdict keys");
            equal(20L, at(envelope, "verdict", "cases", "passed"), "every case passed");
            equal(20L, at(envelope, "verdict", "cases", "total"), "total: the objective's case count");
            equal(Hashes.seedFor(RUN_ID), at(envelope, "verdict", "seed"), "the seed comes from the run id");
            equal(Hashes.codeHash(Wrapper.STRATEGY_BODY, List.of(new SourceFile(Wrapper.STRATEGY_FILE, FixtureSpecs.SORT_REFERENCE))),
                    at(envelope, "verdict", "codeHash"), "codeHash");
            check((Long) at(envelope, "verdict", "ops", "compares") > 0 && (Long) at(envelope, "verdict", "ops", "swaps") > 0, "ops counted");
            equal(0L, at(envelope, "verdict", "ops", "probes"), "no probes");
        });

        kit.test("drill command: a wrong program is ok too: the verdict fails and names the first failing case", () -> {
            String offByOne = FixtureSpecs.SEARCH_REFERENCE.replace("return mid;", "return mid + 1;");
            Map<?, ?> envelope = drill(file(FixtureSpecs.LEDGER_SEARCH_ID, offByOne)).envelope();
            equal("ok", envelope.get("status"), "status");
            equal(false, at(envelope, "verdict", "passed"), "passed");
            check(message(envelope, "finds-target").startsWith("Wrong result. For the ledger ["), "message: " + message(envelope, "finds-target"));
            equal(null, message(envelope, "completes"), "every case completed");
            equal(24L, at(envelope, "verdict", "cases", "total"), "total: the objective's case count");
            check((Long) at(envelope, "verdict", "cases", "passed") < 24L, "some cases failed: " + envelope.get("verdict"));
        });

        kit.test("drill command: an unknown objective is infra_error: exit 2, one stderr line, no request value echoed, no player code", () -> {
            RunCommandTests.Result result = drill(body("no-such-drill", "drone.moveEast();\n"));
            equal(2, result.code(), "exit code");
            Map<?, ?> envelope = result.envelope();
            equal("infra_error", envelope.get("status"), "status");
            equal(null, envelope.get("runId"), "runId");
            equal(null, envelope.get("objectiveId"), "objectiveId");
            equal("infra-request", at(envelope, "diagnostics", 0, "code"), "code");
            equal(null, envelope.get("verdict"), "verdict");
            check(result.stderr().startsWith("farmbots: ") && result.stderr().indexOf('\n') == result.stderr().length() - 1, "one stderr line: "
                    + result.stderr());
            check(!result.stderr().contains("no-such-drill") && !result.stdout().contains("no-such-drill"), "the objective id is not echoed: "
                    + result.stderr());
        });

        kit.test("drill command: a run-mode request is infra_error in drill mode", () -> {
            String runRequest = body(FixtureSpecs.SHELF_SORT_ID, FixtureSpecs.SORT_REFERENCE).replace("\"mode\":\"drill\"", "\"mode\":\"run\"");
            RunCommandTests.Result result = drill(runRequest);
            equal(2, result.code(), "exit code");
            equal("infra_error", result.envelope().get("status"), "status");
        });

        kit.test("drill command: gate_error and compile_error come back with their diagnostics, no run and no verdict", () -> {
            Map<?, ?> gate = drill(body(FixtureSpecs.SHELF_SORT_ID, "Shelf shelf = farm.shelf();\n")).envelope();
            equal("gate_error", gate.get("status"), "a sort without a nested loop");
            equal("requires-nested-loop", at(gate, "diagnostics", 0, "code"), "code");
            equal(null, gate.get("verdict"), "verdict");
            Map<?, ?> compile = drill(body(FixtureSpecs.SHELF_SORT_ID, "int x = ;\n")).envelope();
            equal("compile_error", compile.get("status"), "status");
            equal(null, compile.get("run"), "run");
            equal(null, compile.get("verdict"), "verdict");
        });

        kit.test("drill command: a Strategy the harness cannot construct is compile_error entry-point, naming the method", () -> {
            String hidden = FixtureSpecs.SEARCH_REFERENCE.replace("public class Strategy {\n", "public class Strategy {\n    private Strategy() {\n    }\n\n");
            Map<?, ?> envelope = drill(file(FixtureSpecs.LEDGER_SEARCH_ID, hidden)).envelope();
            equal("compile_error", envelope.get("status"), "status");
            equal("entry-point", at(envelope, "diagnostics", 0, "code"), "code");
            check(((String) at(envelope, "diagnostics", 0, "message")).contains("int find(Ledger, int)"), "names the method: "
                    + at(envelope, "diagnostics", 0, "message"));
            equal(null, envelope.get("verdict"), "verdict");
        });

        kit.test("drill command: an objective the harness cannot run is infra_error, before any player code runs", () -> {
            Map<String, ObjectiveSpec> broken = Map.of("ad-hoc", AdHocSpec.of());
            RunCommandTests.Result result = drill(body("ad-hoc", "drone.moveEast();\n"), broken, Limits.DRILL_DEADLINE_MILLIS,
                    Limits.WATCHDOG_GRACE_MILLIS);
            equal(2, result.code(), "exit code");
            equal("infra_error", result.envelope().get("status"), "status");
            equal("infra-engine", at(result.envelope(), "diagnostics", 0, "code"), "code");
            check(!result.stderr().contains(MARKER_LINE), "no player code started: " + result.stderr());
        });

        kit.test("drill command: pins Locale.ROOT and UTC as run mode does, so a method's String answer never follows the host", () -> {
            String expected = "UTC title 1,234,567";
            Check pinned = new Check("pinned", "Not pinned", (state, result) -> {
                if (expected.equals(state.returnedString())) {
                    result.pass();
                } else {
                    result.fail("your method returned " + JsonOut.quote(state.returnedString()));
                }
            });
            ObjectiveSpec spec = AdHocSpec.of(pinned).withCases(10, (rng, index) -> new Case("case " + index, Plot.of(1, 1), Call.method("text")))
                    .withRules(StructureRules.requiresMethod("text", List.of(), "String", StructureRules.Caller.HARNESS));
            String program = "public class Strategy {\n    public String text() {\n        return String.format(\"%tZ\", 0L) + \" \" + \"TITLE\".toLowerCase()"
                    + " + \" \" + String.format(\"%,d\", 1234567);\n    }\n}\n";
            Locale savedLocale = Locale.getDefault();
            Locale savedDisplay = Locale.getDefault(Locale.Category.DISPLAY);
            Locale savedFormat = Locale.getDefault(Locale.Category.FORMAT);
            TimeZone savedZone = TimeZone.getDefault();
            RunCommandTests.Result result;
            try {
                Locale.setDefault(Locale.forLanguageTag("tr-TR"));
                TimeZone.setDefault(TimeZone.getTimeZone("Pacific/Auckland"));
                result = drill(file("ad-hoc", program), Map.of("ad-hoc", spec), Limits.DRILL_DEADLINE_MILLIS, Limits.WATCHDOG_GRACE_MILLIS);
            } finally {
                Locale.setDefault(savedLocale);
                Locale.setDefault(Locale.Category.DISPLAY, savedDisplay);
                Locale.setDefault(Locale.Category.FORMAT, savedFormat);
                TimeZone.setDefault(savedZone);
            }
            Map<?, ?> envelope = result.envelope();
            equal("ok", envelope.get("status"), "status");
            equal(true, at(envelope, "verdict", "passed"), "the verdict: " + envelope.get("verdict"));
        });

        kit.test("drill command: at the deadline the running case stops at its next engine call: time_limit with the partial verdict", () -> {
            long started = System.nanoTime();
            RunCommandTests.Result result = drill(body("ad-hoc", "while (true) {\n    for (int i = 0; i < 1000000; i++) {\n    }\n    drone.x();\n}\n"),
                    Map.of("ad-hoc", AdHocSpec.of(new Check("always", "Always", (state, r) -> r.pass()))), 600, 5_000);
            long millis = (System.nanoTime() - started) / 1_000_000;
            equal(0, result.code(), "exit code");
            equal(List.of(), result.halts(), "the main thread wrote it, not the watchdog (" + HarnessTests.loadNote(millis) + ")");
            Map<?, ?> envelope = result.envelope();
            equal("time_limit", envelope.get("status"), "status");
            equal(false, at(envelope, "verdict", "passed"), "the partial verdict fails");
            check(message(envelope, "completes").startsWith("Too slow. "), "completes: " + message(envelope, "completes"));
            check(message(envelope, "always").startsWith("Not checked. "), "the rest did not run: " + message(envelope, "always"));
            check(millis < 5_000, "ended near the deadline, not the grace: " + HarnessTests.loadNote(millis));
        });

        kit.test("drill command: past deadline + grace the watchdog writes time_limit with the partial verdict and halts with 0 (D10)", () -> {
            String program = "long n = 0;\nfor (long i = 0; i < 3000000000L; i++) {\n    n += i ^ (n >>> 3);\n}\nif (n == 42) {\n    drone.moveEast();\n}\n";
            long started = System.nanoTime();
            RunCommandTests.Result result = drill(body("ad-hoc", program), Map.of("ad-hoc", AdHocSpec.of(new Check("always", "Always",
                    (state, r) -> r.pass()))), 800, 100);
            long millis = (System.nanoTime() - started) / 1_000_000;
            equal(0, result.code(), "exit code");
            equal(List.of(0), result.halts(), "the watchdog halted with 0 (" + HarnessTests.loadNote(millis) + ")");
            Map<?, ?> envelope = result.envelope();
            equal("time_limit", envelope.get("status"), "status");
            equal(null, envelope.get("run"), "no run part");
            equal("Too slow. For case 0 your code was still running when time ran out.", message(envelope, "completes"), "completes");
            equal("Not checked. For case 0 your code did not finish, so this check could not judge it.", message(envelope, "always"), "always");
        });
    }
}
