package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.cli.RunCommand;
import farmbots.core.Clock;
import farmbots.core.JsonOut;
import farmbots.core.Limits;
import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.Check;
import farmbots.harness.Harness;
import farmbots.harness.Hashes;
import farmbots.harness.ObjectiveSpec;
import farmbots.harness.Values;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * Objective runs (M1 step 6): a run request whose objectiveId the registry knows answers one envelope with the
 * visible field's replay in run (case 0 from the objective's fixed visible seed, executed exactly as the harness
 * executes a case: Strategy.run for a strategy body, the case's call for a harness-called method) and the hidden
 * cases' verdict, seeded by the run id, as in drill mode. A run whose objectiveId the registry lacks runs on the
 * free plot as before.
 */
final class ObjectiveRunTests {
    private static final long DEADLINE_MILLIS = 6_000;
    private static final long GRACE_MILLIS = 250;
    private static final String RUN_ID = "run-obj-1";
    private static final String SORT_ID = "visible-shelf-sort";

    private ObjectiveRunTests() {
    }

    /** Strategy.run sorts the farm's shelf of 3 to 6 items; the visible case has a shelf too. */
    static final class VisibleShelfSort implements ObjectiveSpec {
        @Override
        public String id() {
            return SORT_ID;
        }

        @Override
        public int caseCount() {
            return 10;
        }

        @Override
        public Case makeCase(CaseRng rng, int index) {
            int[] items = new int[rng.nextInt(3, 7)];
            for (int i = 0; i < items.length; i++) {
                items[i] = rng.nextInt(-50, 100);
            }
            return new Case("the shelf " + Values.list(items), Plot.of(4, 2).withShelf(items), Call.run());
        }

        @Override
        public List<Check> checks() {
            return List.of(new Check("sorted", "Not sorted", FixtureSpecs::sorted));
        }

        @Override
        public List<StructureRules.Rule> structureRules() {
            return List.of();
        }

        @Override
        public java.util.Set<String> featuresUnlocked() {
            return java.util.Set.of();
        }
    }

    static Map<String, ObjectiveSpec> registry() {
        Map<String, ObjectiveSpec> registry = new java.util.HashMap<>(FixtureSpecs.registry());
        registry.put(SORT_ID, new VisibleShelfSort());
        return Map.copyOf(registry);
    }

    static String request(String runId, String objectiveId, String wrapper, String content) {
        return "{\"v\":2,\"runId\":\"" + runId + "\",\"mode\":\"run\",\"objectiveId\":\"" + objectiveId + "\",\"wrapper\":\"" + wrapper
                + "\",\"files\":[{\"name\":\"Strategy.java\",\"content\":" + JsonOut.quote(content) + "}],\"save\":null}";
    }

    static RunCommandTests.Result run(String requestJson, Map<String, ObjectiveSpec> registry, long deadlineMillis, long graceMillis) throws Exception {
        Path path = Files.createTempFile("farmbots-objective-run-", ".json");
        try {
            Files.writeString(path, requestJson, StandardCharsets.UTF_8);
            return RunCommandTests.execute(path.toString(), out -> out, (sink, errors, halter) -> new RunCommand(Clock.SYSTEM, RunCommandTests.STARTED_NOW, sink,
                    errors, halter, deadlineMillis, graceMillis, objectiveId -> RunCommand.RUN_GATE, registry, Map.of()));
        } finally {
            Files.deleteIfExists(path);
        }
    }

    static Map<?, ?> envelope(String requestJson) throws Exception {
        return run(requestJson, registry(), DEADLINE_MILLIS, GRACE_MILLIS).envelope();
    }

    /** The visible case: case caseCount (one past the hidden cases) of the objective's fixed visible seed. */
    static Case visible(ObjectiveSpec spec) {
        int index = spec.caseCount();
        return spec.makeCase(CaseRng.forCase(Harness.VISIBLE_SEED, spec.id(), index), index);
    }

    /** check(int) returns twice its argument; the hidden cases call it with 0 to 9, the visible case with 10. */
    static ObjectiveSpec doublingSpec() {
        Check doubles = new Check("doubles", "Wrong result", (state, result) -> {
            int value = state.call().args().get(0).intValue();
            if (state.returnedInt() == 2 * value) {
                result.pass();
            } else {
                result.fail("your method returned " + state.returnedInt() + "; the right answer is " + 2 * value);
            }
        });
        return AdHocSpec.of(doubles).withCases(10, (rng, index) -> new Case("the value " + index, Plot.of(2, 2), Call.method("check", Call.of(index))))
                .withRules(StructureRules.requiresMethod("check", List.of("int"), "int", StructureRules.Caller.HARNESS));
    }

    /** The envelope of a run of the doubling objective whose check(int) has this body (its first line is line 3). */
    static Map<?, ?> doubling(String body) throws Exception {
        String source = "public class Strategy {\n    public int check(int value) {\n        " + body + "\n    }\n}\n";
        return run(request(RUN_ID, "ad-hoc", Wrapper.NONE.wire(), source), Map.of("ad-hoc", doublingSpec()), DEADLINE_MILLIS, GRACE_MILLIS).envelope();
    }

    /** The verdict's message for the check with this id (null when it passed). */
    static Object message(Map<?, ?> envelope, String checkId) {
        for (Object item : (List<?>) RunCommandTests.at(envelope, "verdict", "checks")) {
            Map<?, ?> check = (Map<?, ?>) item;
            if (checkId.equals(check.get("id"))) {
                return check.get("message");
            }
        }
        throw new AssertionError("the verdict has no check " + checkId);
    }

    static List<Long> longs(int[] values) {
        List<Long> list = new ArrayList<>();
        for (int value : values) {
            list.add((long) value);
        }
        return list;
    }

    static void register(TestKit kit) {
        kit.test("objective run (strategy body): one envelope with the visible field's replay and the hidden cases' verdict", () -> {
            RunCommandTests.Result result = run(request(RUN_ID, SORT_ID, Wrapper.STRATEGY_BODY.wire(), FixtureSpecs.SORT_REFERENCE), registry(), DEADLINE_MILLIS,
                    GRACE_MILLIS);
            equal(0, result.code(), "exit code");
            equal(RunCommandTests.MARKER_LINE, result.stderr(), "stderr: only the marker line");
            equal(List.of(), result.halts(), "halts");
            Map<?, ?> envelope = result.envelope();
            equal("ok", envelope.get("status"), "status");
            equal(RUN_ID, envelope.get("runId"), "runId");
            equal(SORT_ID, envelope.get("objectiveId"), "objectiveId");
            Plot plot = visible(new VisibleShelfSort()).plot();
            Map<?, ?> start = (Map<?, ?>) RunCommandTests.at(envelope, "run", "start");
            equal(List.of((long) plot.width(), (long) plot.height(), 0L, 0L), List.of(start.get("width"), start.get("height"), start.get("x"), start.get("y")),
                    "start: the visible case's plot, the drone at (0, 0)");
            equal(longs(plot.shelf()), start.get("shelf"), "start: the visible case's shelf");
            int[] sorted = plot.shelf();
            java.util.Arrays.sort(sorted);
            equal(longs(sorted), RunCommandTests.at(envelope, "run", "frames", ((List<?>) RunCommandTests.at(envelope, "run", "frames")).size() - 1, "shelf"),
                    "the end frame's shelf is sorted");
            check(RunCommandTests.kinds(envelope).contains("compare"), "the replay shows the compares: " + RunCommandTests.kinds(envelope));
            equal(true, RunCommandTests.at(envelope, "verdict", "passed"), "verdict passed");
            equal(Map.of("passed", 10L, "total", 10L), RunCommandTests.at(envelope, "verdict", "cases"), "hidden cases");
            equal(Hashes.seedFor(RUN_ID), RunCommandTests.at(envelope, "verdict", "seed"), "the hidden seed comes from the run id");
            equal((long) visible(new VisibleShelfSort()).tickLimit(), RunCommandTests.at(envelope, "run", "tickLimit"), "the visible case's tick limit");
        });

        kit.test("objective run (wrapper none): the visible run is case 0's call, find(ledger, target), with probe frames; no run() is needed", () -> {
            Map<?, ?> envelope = envelope(request(RUN_ID, FixtureSpecs.LEDGER_SEARCH_ID, Wrapper.NONE.wire(), FixtureSpecs.SEARCH_REFERENCE));
            equal("ok", envelope.get("status"), "status");
            Case kase = visible(new FixtureSpecs.LedgerSearch());
            equal(longs(kase.plot().ledger()), RunCommandTests.at(envelope, "run", "start", "ledger"), "start: the visible case's ledger");
            List<Object> kinds = RunCommandTests.kinds(envelope);
            check(kinds.size() >= 2 && kinds.subList(0, kinds.size() - 1).stream().allMatch("probe"::equals) && kinds.get(kinds.size() - 1).equals("end"),
                    "probes, then the end frame: " + kinds);
            equal(null, RunCommandTests.at(envelope, "run", "runtimeError"), "no runtime error");
            equal(true, RunCommandTests.at(envelope, "verdict", "passed"), "verdict passed");
            equal(Map.of("passed", 24L, "total", 24L), RunCommandTests.at(envelope, "verdict", "cases"), "hidden cases");
        });

        kit.test("objective run: the visible field is the same on every run; the run id changes only the hidden seed", () -> {
            Map<?, ?> first = envelope(request("run-a", SORT_ID, Wrapper.STRATEGY_BODY.wire(), FixtureSpecs.SORT_REFERENCE));
            Map<?, ?> second = envelope(request("run-b", SORT_ID, Wrapper.STRATEGY_BODY.wire(), FixtureSpecs.SORT_REFERENCE));
            equal(RunCommandTests.at(first, "run", "start"), RunCommandTests.at(second, "run", "start"), "the same visible field");
            equal(RunCommandTests.at(first, "run", "frames"), RunCommandTests.at(second, "run", "frames"), "the same replay");
            check(!RunCommandTests.at(first, "verdict", "seed").equals(RunCommandTests.at(second, "verdict", "seed")), "different hidden seeds");
        });

        kit.test("run.ops: a Shelf objective reports the visible case's own counts, whatever the run id", () -> {
            Map<?, ?> first = envelope(request("run-ops-a", SORT_ID, Wrapper.STRATEGY_BODY.wire(), FixtureSpecs.SORT_REFERENCE));
            Map<?, ?> second = envelope(request("run-ops-b", SORT_ID, Wrapper.STRATEGY_BODY.wire(), FixtureSpecs.SORT_REFERENCE));
            Map<?, ?> ops = (Map<?, ?>) RunCommandTests.at(first, "run", "ops");
            check(ops != null, "run.ops is present");
            equal(List.of("compares", "swaps", "probes"), List.copyOf(ops.keySet()), "run.ops keys, in order");
            // Bubble sort without an early exit: n(n-1)/2 compares, one swap per inversion, no probes.
            int[] items = visible(new VisibleShelfSort()).plot().shelf();
            long compares = (long) items.length * (items.length - 1) / 2;
            long swaps = 0;
            for (int i = 0; i < items.length; i++) {
                for (int j = i + 1; j < items.length; j++) {
                    swaps += items[i] > items[j] ? 1 : 0;
                }
            }
            equal(Map.of("compares", compares, "swaps", swaps, "probes", 0L), ops, "the visible shelf's own counts");
            long shown = RunCommandTests.kinds(first).stream().filter("compare"::equals).count();
            equal(compares, shown, "compares equal the compare frames the replay shows");
            equal(ops, RunCommandTests.at(second, "run", "ops"), "the run id does not change run.ops");
            check(!RunCommandTests.at(first, "verdict", "seed").equals(RunCommandTests.at(second, "verdict", "seed")), "the hidden seeds did differ");
        });

        kit.test("run.ops: a Ledger objective reports the visible case's probes, whatever the run id", () -> {
            Map<?, ?> first = envelope(request("run-ops-a", FixtureSpecs.LEDGER_SEARCH_ID, Wrapper.NONE.wire(), FixtureSpecs.SEARCH_REFERENCE));
            Map<?, ?> second = envelope(request("run-ops-b", FixtureSpecs.LEDGER_SEARCH_ID, Wrapper.NONE.wire(), FixtureSpecs.SEARCH_REFERENCE));
            Map<?, ?> ops = (Map<?, ?>) RunCommandTests.at(first, "run", "ops");
            long probeFrames = RunCommandTests.kinds(first).stream().filter("probe"::equals).count();
            check(probeFrames > 0, "the visible run probes");
            equal(Map.of("compares", 0L, "swaps", 0L, "probes", probeFrames), ops, "the visible probes");
            equal(ops, RunCommandTests.at(second, "run", "ops"), "the run id does not change run.ops");
            Map<?, ?> verdictOps = (Map<?, ?>) RunCommandTests.at(first, "verdict", "ops");
            check((Long) verdictOps.get("probes") > probeFrames, "the hidden cases' summed probes are a different number");
        });

        kit.test("run.ops: a plot with no shelf or ledger, and the free plot, report zeros", () -> {
            Map<?, ?> free = envelope(request(RUN_ID, "free-plot", Wrapper.STRATEGY_BODY.wire(), "drone.moveEast();\n"));
            equal(Map.of("compares", 0L, "swaps", 0L, "probes", 0L), RunCommandTests.at(free, "run", "ops"), "free plot");
            Check passes = new Check("passes", "Failed", (state, result) -> result.pass());
            ObjectiveSpec bare = AdHocSpec.of(passes).withCases(10, (rng, index) -> new Case("the call", Plot.of(2, 2), Call.method("check", Call.of(1))))
                    .withRules(StructureRules.requiresMethod("check", List.of("int"), "int", StructureRules.Caller.HARNESS));
            String source = "public class Strategy {\n    public int check(int value) {\n        return value;\n    }\n}\n";
            Map<?, ?> envelope = run(request(RUN_ID, "ad-hoc", Wrapper.NONE.wire(), source), Map.of("ad-hoc", bare), DEADLINE_MILLIS, GRACE_MILLIS).envelope();
            equal(Map.of("compares", 0L, "swaps", 0L, "probes", 0L), RunCommandTests.at(envelope, "run", "ops"), "a plot with no shelf or ledger");
        });

        kit.test("objective run: a program without the method the cases call is compile_error with no run and no verdict; a rule the Gate checks is gate_error", () -> {
            RunCommandTests.Result result = run(request(RUN_ID, SORT_ID, Wrapper.NONE.wire(), "public class Strategy {\n}\n"), registry(), DEADLINE_MILLIS,
                    GRACE_MILLIS);
            Map<?, ?> envelope = result.envelope();
            equal("compile_error", envelope.get("status"), "status: the cases call Strategy.run, which is missing");
            equal(null, envelope.get("run"), "run");
            equal(null, envelope.get("verdict"), "verdict");
            equal(1, ((List<?>) envelope.get("diagnostics")).size(), "one diagnostic");
            equal("entry-point", RunCommandTests.at(envelope, "diagnostics", 0, "code"), "code");
            equal("", result.stderr(), "no marker: no player code ran");
            Map<?, ?> ruled = envelope(request(RUN_ID, FixtureSpecs.LEDGER_SEARCH_ID, Wrapper.NONE.wire(), "public class Strategy {\n}\n"));
            equal("gate_error", ruled.get("status"), "fixture-ledger-search requires find(Ledger, int) through its Gate");
            equal("requires-method", RunCommandTests.at(ruled, "diagnostics", 0, "code"), "code");
        });

        kit.test("objective run: an exception on the visible field is runtime_error with the frames before it, and the verdict still comes", () -> {
            String body = "Shelf shelf = farm.shelf();\nshelf.compare(0, 1);\nint zero = 0;\nint q = 1 / zero;\n";
            Map<?, ?> envelope = envelope(request(RUN_ID, SORT_ID, Wrapper.STRATEGY_BODY.wire(), body));
            equal("runtime_error", envelope.get("status"), "status");
            equal(Map.of("type", "ArithmeticException", "message", "/ by zero", "file", "Strategy.java", "line", 4L), RunCommandTests.at(envelope, "run", "runtimeError"),
                    "runtime error");
            equal(List.of("compare", "end"), RunCommandTests.kinds(envelope), "frames");
            equal(false, RunCommandTests.at(envelope, "verdict", "passed"), "verdict");
            equal(0L, RunCommandTests.at(envelope, "verdict", "cases", "passed"), "no hidden case passed");
        });

        kit.test("objective run: the objective's Gate applies, structure rules included", () -> {
            Map<?, ?> envelope = envelope(request(RUN_ID, FixtureSpecs.SHELF_SORT_ID, Wrapper.STRATEGY_BODY.wire(), "farm.shelf().size();\n"));
            equal("gate_error", envelope.get("status"), "status: fixture-shelf-sort requires a nested loop");
            equal(null, envelope.get("run"), "run");
            equal(null, envelope.get("verdict"), "verdict");
        });

        kit.test("objective run: an objectiveId the registry lacks runs on the free plot as before, needing run(Drone, Farm), with no verdict", () -> {
            Map<?, ?> envelope = envelope(request(RUN_ID, "free-plot", Wrapper.STRATEGY_BODY.wire(), "drone.moveEast();\n"));
            equal("ok", envelope.get("status"), "status");
            equal(null, envelope.get("verdict"), "verdict");
            equal(List.of("width", "height", "x", "y", "d", "shelf", "ledger"), List.copyOf(((Map<?, ?>) RunCommandTests.at(envelope, "run", "start")).keySet()),
                    "start keys, in order");
            equal(List.of(12L, 8L), List.of(RunCommandTests.at(envelope, "run", "start", "width"), RunCommandTests.at(envelope, "run", "start", "height")),
                    "the free plot's size");
            Map<?, ?> none = envelope(request(RUN_ID, "free-plot", Wrapper.NONE.wire(), FixtureSpecs.SEARCH_REFERENCE));
            equal("compile_error", none.get("status"), "a free-plot run needs run(Drone, Farm)");
            equal("entry-point", RunCommandTests.at(none, "diagnostics", 0, "code"), "code");
        });

        kit.test("objective run: an Exception the objective judges is an answer on the visible field, not a runtime_error", () -> {
            Check refuses = new Check("refuses", "Accepted a negative value", (state, result) -> {
                if (state.thrown() != null && state.thrown().type().equals("IllegalArgumentException")) {
                    result.pass();
                } else {
                    result.fail("your method did not throw IllegalArgumentException");
                }
            });
            ObjectiveSpec judged = AdHocSpec.of(refuses).withCases(10, (rng, index) -> new Case("the value -1", Plot.of(2, 2), Call.method("check", Call.of(-1))))
                    .withRules(StructureRules.requiresMethod("check", List.of("int"), "int", StructureRules.Caller.HARNESS)).judgingThrows();
            String source = "public class Strategy {\n    public int check(int value) {\n        if (value < 0) {\n"
                    + "            throw new IllegalArgumentException(\"negative\");\n        }\n        return value;\n    }\n}\n";
            Map<?, ?> envelope = run(request(RUN_ID, "ad-hoc", Wrapper.NONE.wire(), source), Map.of("ad-hoc", judged), DEADLINE_MILLIS, GRACE_MILLIS).envelope();
            equal("ok", envelope.get("status"), "status");
            equal(null, RunCommandTests.at(envelope, "run", "runtimeError"), "no runtime error");
            equal(true, RunCommandTests.at(envelope, "verdict", "passed"), "verdict passed");
        });

        kit.test("objective run: past deadline + grace the watchdog writes time_limit with the visible replay so far and the partial verdict", () -> {
            String body = "farm.shelf().compare(0, 1);\nlong n = 0;\nfor (long i = 0; i < 1500000000L; i++) {\n    n += i;\n}\nSystem.out.println(n);\n";
            RunCommandTests.Result result = run(request(RUN_ID, SORT_ID, Wrapper.STRATEGY_BODY.wire(), body), registry(), 300, 100);
            equal(0, result.code(), "exit code");
            equal(List.of(0), result.halts(), "the watchdog halted with 0");
            Map<?, ?> envelope = result.envelope();
            equal("time_limit", envelope.get("status"), "status");
            equal(List.of("compare", "end"), RunCommandTests.kinds(envelope), "the visible replay so far");
            check(RunCommandTests.at(envelope, "run", "start") != null, "the start keyframe");
            equal(false, RunCommandTests.at(envelope, "verdict", "passed"), "the partial verdict");
            equal(10L, RunCommandTests.at(envelope, "verdict", "cases", "total"), "every case counted");
        });

        kit.test("objective run: the visible run's output alone is shown; the hidden cases' output stays in the cap", () -> {
            String body = "System.out.println(\"size \" + farm.shelf().size());\n" + FixtureSpecs.SORT_REFERENCE;
            Map<?, ?> envelope = envelope(request(RUN_ID, SORT_ID, Wrapper.STRATEGY_BODY.wire(), body));
            equal("size " + visible(new VisibleShelfSort()).plot().shelf().length + "\n", RunCommandTests.at(envelope, "run", "stdout"), "the visible run's line only");
            check(Limits.MAX_CASES >= 10, "sanity");
        });

        // The island replays the visible field, never a hidden one (coordinator ruling 2026-12-13): a failure the visible
        // field shares speaks of that field; one only hidden tests have says it comes from another hidden test.
        kit.test("failure words: a check the visible field fails too speaks of the visible field the island replays", () -> {
            Map<?, ?> envelope = doubling("return 0;");
            equal(false, RunCommandTests.at(envelope, "verdict", "passed"), "verdict");
            equal("Wrong result. For the value 10 your method returned 0; the right answer is 20.", message(envelope, "doubles"),
                    "the visible case (10) failed as the first failing hidden case (1) did: the visible case's words");
        });

        kit.test("failure words: a check only hidden tests fail says it comes from another hidden test", () -> {
            Map<?, ?> envelope = doubling("if (value == 10) {\n            return 20;\n        }\n        return 0;");
            equal(false, RunCommandTests.at(envelope, "verdict", "passed"), "verdict");
            equal("Wrong result on another hidden test. For the value 1 your method returned 0; the right answer is 2.", message(envelope, "doubles"),
                    "the visible case passed; the first failing hidden case's words, marked as another hidden test");
        });

        kit.test("failure words: completes follows the same rule, and the checks it left unjudged say so too", () -> {
            Map<?, ?> hidden = doubling("if (value == 10) {\n            return 20;\n        }\n        throw new IllegalStateException(\"no\");");
            equal("ok", hidden.get("status"), "the visible case completed");
            equal("Runtime error on another hidden test. For the value 0 your code threw IllegalStateException (no) at line 6 of Strategy.java.",
                    message(hidden, "completes"), "only hidden cases threw");
            equal("Not checked on another hidden test. For the value 0 your code did not finish, so this check could not judge it.",
                    message(hidden, "doubles"), "the unjudged check names the hidden case too");
            Map<?, ?> shown = doubling("int zero = 0;\n        return value / zero;");
            equal("runtime_error", shown.get("status"), "the visible case threw");
            equal("Runtime error. For the value 10 your code threw ArithmeticException (/ by zero) at line 4 of Strategy.java.", message(shown, "completes"),
                    "the visible case threw as the hidden ones did: the visible case's words");
        });

        kit.test("failure words: a loop that never ends on a hidden case is Too slow on another hidden test, and the words add that a loop may never end", () -> {
            Map<?, ?> hidden = doubling("if (value == 10) {\n            return 20;\n        }\n        while (value > 0) {\n            value = value + 1;\n        }\n        return 0;");
            String slow = (String) message(hidden, "completes");
            check(slow != null && slow.startsWith("Too slow on another hidden test. For the value ") && slow.endsWith(" A loop may never end."), "completes: " + slow);
        });

        kit.test("failure words: a passing program's verdict carries no message, whatever the visible field shows", () -> {
            Map<?, ?> envelope = doubling("return value * 2;");
            equal(true, RunCommandTests.at(envelope, "verdict", "passed"), "verdict");
            equal(null, message(envelope, "doubles"), "doubles passed");
            equal(null, message(envelope, "completes"), "completes passed");
            Map<?, ?> wrongOnShown = doubling("if (value == 10) {\n            return 0;\n        }\n        return value * 2;");
            equal("ok", wrongOnShown.get("status"), "status");
            equal(true, RunCommandTests.at(wrongOnShown, "verdict", "passed"), "every hidden test passed: a pass, though the visible field (10) failed");
            equal(10L, RunCommandTests.at(wrongOnShown, "verdict", "cases", "passed"), "10 of 10 hidden tests passed");
            equal(null, message(wrongOnShown, "doubles"), "no failure message: the visible case never decides");
            equal(null, message(wrongOnShown, "completes"), "completes passed");
        });
    }
}
