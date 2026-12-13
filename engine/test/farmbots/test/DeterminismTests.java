package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.cli.MiniJson;
import farmbots.core.JsonOut;
import farmbots.harness.Hashes;
import farmbots.harness.ObjectiveSpec;
import farmbots.verify.Wrapper;
import java.io.File;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.TimeUnit;

/**
 * Deterministic verdict bytes (M1 step 4 item 7; blueprint "Harness (step 4)"): the same seed gives the
 * same verdict bytes twice in this JVM and once in a second JVM (DrillMain) that starts with a Turkish
 * locale and the Asia/Kathmandu time zone, which the engine must not follow. The programs cover a pass,
 * failed checks with counterexamples, and a runtime error whose JDK message names the player's class
 * loader.
 */
final class DeterminismTests {
    private static final String RUN_ID = "determinism-1";
    private static final long CHILD_TIMEOUT_SECONDS = 120;
    private static final List<String> CHILD_FLAGS = List.of("-XX:+UseSerialGC", "-XX:TieredStopAtLevel=1", "-Xmx384m",
            "-XX:+ExitOnOutOfMemoryError", "-XX:+DisplayVMOutputToStderr", "-Duser.language=tr", "-Duser.country=TR",
            "-Duser.timezone=Asia/Kathmandu");

    private DeterminismTests() {
    }

    /** A program for one of the fixture objectives. */
    record Program(String name, String objectiveId, Wrapper wrapper, String source) {
        ObjectiveSpec spec() {
            return FixtureSpecs.registry().get(objectiveId);
        }
    }

    /** A program for one of the fixture steps (StepFixtures), run as a drill. */
    record StepProgram(String name, String stepId, Wrapper wrapper, String source) {
        String request(String runId) {
            return "{\"v\":2,\"runId\":\"" + runId + "\",\"mode\":\"drill\",\"objectiveId\":\"" + stepId + "\",\"wrapper\":\""
                    + wrapper.wire() + "\",\"files\":[{\"name\":\"Strategy.java\",\"content\":" + JsonOut.quote(source) + "}],\"save\":null}";
        }
    }

    static List<StepProgram> stepPrograms() {
        return List.of(new StepProgram("tweak, the answer", StepFixtures.TWEAK_ID, Wrapper.STRATEGY_BODY, DrillCommandTests.tweak("WHEAT")),
                new StepProgram("tweak, wrong crop", StepFixtures.TWEAK_ID, Wrapper.STRATEGY_BODY, DrillCommandTests.tweak("CORN")),
                new StepProgram("fix, the bug still there", StepFixtures.FIX_ID, Wrapper.STRATEGY_BODY, StepFixtures.FIX_SCAFFOLD),
                new StepProgram("write, wrong answer", StepFixtures.WRITE_ID, Wrapper.NONE, DrillCommandTests.write("        return n * 3;\n")),
                new StepProgram("write, a class cast the JDK describes with the class loader", StepFixtures.WRITE_ID, Wrapper.NONE,
                        DrillCommandTests.write("        Object text = \"text\";\n        Strategy strategy = (Strategy) text;\n        return n;\n")));
    }

    static List<Program> programs() {
        return List.of(new Program("shelf sort, the reference", FixtureSpecs.SHELF_SORT_ID, Wrapper.STRATEGY_BODY, FixtureSpecs.SORT_REFERENCE),
                new Program("shelf sort, one pass only", FixtureSpecs.SHELF_SORT_ID, Wrapper.STRATEGY_BODY,
                        FixtureSpecs.SORT_REFERENCE.replace("i < n - 1;", "i < 1;")),
                new Program("ledger search, off by one", FixtureSpecs.LEDGER_SEARCH_ID, Wrapper.NONE,
                        FixtureSpecs.SEARCH_REFERENCE.replace("return mid;", "return mid + 1;")),
                new Program("ledger search, linear", FixtureSpecs.LEDGER_SEARCH_ID, Wrapper.NONE, FixtureSpecs.SEARCH_LINEAR),
                new Program("shelf sort, a class cast the JDK describes with the class loader", FixtureSpecs.SHELF_SORT_ID, Wrapper.STRATEGY_BODY,
                        "Shelf shelf = farm.shelf();\nfor (int i = 0; i < shelf.size(); i++) {\n    for (int j = 0; j < i; j++) {\n    }\n}\n"
                                + "Object text = \"text\";\nStrategy strategy = (Strategy) text;\n"));
    }

    /** The verdict's raw JSON in an envelope line: from after "verdict": to before ,"meta": (meta, with the timing, comes last). */
    static String verdictOf(String envelopeLine) {
        int start = envelopeLine.indexOf("\"verdict\":");
        int end = envelopeLine.lastIndexOf(",\"meta\":");
        check(start >= 0 && end > start, "an envelope with a verdict: " + envelopeLine);
        return envelopeLine.substring(start + "\"verdict\":".length(), end);
    }

    /** One drill in this JVM, through DrillCommand: the verdict's bytes as text. */
    static String drillHere(StepProgram program, String runId) throws Exception {
        RunCommandTests.Result result = DrillCommandTests.drill(program.request(runId));
        equal(0, result.code(), "exit code of " + program.name());
        return verdictOf(result.stdout().strip());
    }

    /** Every program once in a second JVM (DrillMain): one verdict per program, in order. */
    static List<String> drillInSecondJvm(List<StepProgram> programs, String runId) throws Exception {
        Path folder = Files.createTempDirectory("farmbots-determinism-");
        List<Path> files = new ArrayList<>();
        try {
            List<String> command = new ArrayList<>();
            command.add(Path.of(System.getProperty("java.home"), "bin", "java").toString());
            command.addAll(CHILD_FLAGS);
            command.addAll(List.of("--module-path", System.getProperty("jdk.module.path"), "--add-modules", "farmbots"));
            for (String pkg : List.of("core", "verify", "cli", "harness")) {
                command.addAll(List.of("--add-exports", "farmbots/farmbots." + pkg + "=ALL-UNNAMED"));
            }
            command.addAll(List.of("-cp", System.getProperty("java.class.path"), DrillMain.class.getName()));
            for (int i = 0; i < programs.size(); i++) {
                Path file = folder.resolve("request-" + i + ".json");
                Files.writeString(file, programs.get(i).request(runId), StandardCharsets.UTF_8);
                files.add(file);
                command.add(file.toString());
            }
            File out = folder.resolve("stdout.txt").toFile();
            File err = folder.resolve("stderr.txt").toFile();
            files.add(out.toPath());
            files.add(err.toPath());
            Process child = new ProcessBuilder(command).redirectOutput(out).redirectError(err).start();
            if (!child.waitFor(CHILD_TIMEOUT_SECONDS, TimeUnit.SECONDS)) {
                child.destroyForcibly();
                throw new AssertionError("the second JVM did not finish within " + CHILD_TIMEOUT_SECONDS + " s");
            }
            String stderr = Files.readString(err.toPath(), StandardCharsets.UTF_8);
            equal(0, child.exitValue(), "the second JVM's exit code; its stderr: " + stderr);
            List<String> verdicts = new ArrayList<>();
            for (String line : Files.readAllLines(out.toPath(), StandardCharsets.UTF_8)) {
                verdicts.add(verdictOf(line));
            }
            equal(programs.size(), verdicts.size(), "one envelope per request");
            return verdicts;
        } finally {
            for (Path file : files) {
                Files.deleteIfExists(file);
            }
            Files.deleteIfExists(folder);
        }
    }

    static void register(TestKit kit) {
        kit.test("determinism: the same seed twice in one JVM gives the harness identical verdict bytes", () -> {
            for (Program program : programs()) {
                String first = HarnessRuns.run(program.spec(), program.wrapper(), program.source(), HarnessRuns.SEED).verdict().toJson();
                String second = HarnessRuns.run(program.spec(), program.wrapper(), program.source(), HarnessRuns.SEED).verdict().toJson();
                equal(first, second, program.name());
            }
        });

        kit.test("determinism: a step drill's verdict bytes are the same twice in this JVM and once in a second JVM with Turkish and Kathmandu defaults", () -> {
            List<StepProgram> programs = stepPrograms();
            List<String> second = drillInSecondJvm(programs, RUN_ID);
            for (int i = 0; i < programs.size(); i++) {
                StepProgram program = programs.get(i);
                String first = drillHere(program, RUN_ID);
                equal(first, drillHere(program, RUN_ID), program.name() + ": twice in this JVM");
                equal(first, second.get(i), program.name() + ": in a second JVM");
            }
            check(second.get(0).startsWith("{\"passed\":true,"), "the answer passes: " + second.get(0));
            for (int i = 1; i < programs.size(); i++) {
                check(second.get(i).startsWith("{\"passed\":false,"), programs.get(i).name() + " fails: " + second.get(i));
            }
        });

        kit.test("determinism: the seed comes from the run id: another run id draws another seed, the same code the same codeHash", () -> {
            StepProgram reference = stepPrograms().get(0);
            Map<?, ?> first = (Map<?, ?>) MiniJson.parse(drillHere(reference, "determinism-a"));
            Map<?, ?> second = (Map<?, ?>) MiniJson.parse(drillHere(reference, "determinism-b"));
            equal(Hashes.seedFor("determinism-a"), first.get("seed"), "seed a");
            equal(Hashes.seedFor("determinism-b"), second.get("seed"), "seed b");
            check(!first.get("seed").equals(second.get("seed")), "the seeds differ");
            equal(first.get("codeHash"), second.get("codeHash"), "codeHash");
        });
    }
}
