package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.content.Content;
import farmbots.core.JsonOut;
import farmbots.tools.ContentTool;
import farmbots.tools.ToolReport;
import java.io.ByteArrayOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.TreeSet;

/**
 * The content tool's keys mode (U3 and U4, engine half; engine/tools/farmbots/tools/KeyMaker.java): each program of a
 * browser step runs once on the step's literal field, and its record carries the status, the replay, the editor line
 * behind each action frame and the end state that a Predict's measure reads. The answer keys are made from these
 * records by scripts/content/keys.mjs.
 */
final class KeyToolTests {
    private static final String RUN = "{\"run\":true}";
    private static final String TWICE = "public class Strategy {\n    public int twice(int n) {\n        return n * 2;\n    }\n}\n";

    private KeyToolTests() {
    }

    /** Every feature unlocked, so the Gate refuses nothing these programs use. */
    private static String allFeatures() {
        List<String> names = new ArrayList<>();
        for (String name : new TreeSet<>(Content.features().keySet())) {
            names.add(JsonOut.quote(name));
        }
        return "[" + String.join(",", names) + "]";
    }

    static String program(String name, String content) {
        return "{\"name\":" + JsonOut.quote(name) + ",\"files\":[{\"name\":\"Strategy.java\",\"content\":" + JsonOut.quote(content) + "}]}";
    }

    static String step(String id, String wrapper, String call, int tickLimit, String field, String... programs) {
        String harnessId = id.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
        return "{\"id\":" + JsonOut.quote(id) + ",\"harnessId\":" + JsonOut.quote(harnessId) + ",\"wrapper\":" + JsonOut.quote(wrapper) + ",\"features\":"
                + allFeatures() + ",\"call\":" + call + ",\"tickLimit\":" + tickLimit + ",\"field\":" + field + ",\"programs\":[" + String.join(",", programs)
                + "]}";
    }

    static String plan(String... steps) {
        return "{\"pass\":\"first\",\"seeds\":1,\"otherSeeds\":1,\"jvmSeeds\":1,\"objectives\":[],\"browserSteps\":[" + String.join(",", steps) + "]}";
    }

    static void register(TestKit kit) {
        kit.test("keys: a program runs once on its field; its record has the replay, the editor line of each action and the end state", () -> {
            String field = "{\"width\":5,\"height\":2,\"crops\":[{\"x\":4,\"y\":1,\"crop\":\"PUMPKIN\",\"ripe\":true}]}";
            ToolReport report = ContentTool.keys(plan(step("B2.3.1/watch", "strategy-body", RUN, 600, field,
                    program("program", "drone.moveEast();\ndrone.watch(\"n\", 7);\n\ndrone.plant(Crop.CORN);\n"))), Content.features());
            equal(List.of(), report.problems(), "problems");
            equal(1, report.browserRuns().size(), "one record per program");
            ToolReport.BrowserRun run = report.browserRuns().get(0);
            equal("ok", run.status(), "status");
            equal(null, run.message(), "a run that ends well has no words");
            equal("[{\"file\":\"Strategy.java\",\"line\":1},{\"file\":\"Strategy.java\",\"line\":4},null]", run.lines(),
                    "the move is on line 1 and the plant on line 4 (watch makes no frame); the end frame has no line");
            check(run.end().startsWith("{\"x\":1,\"y\":0,\"tick\":"), "Bossy ends on (1, 0): " + run.end());
            check(run.end().endsWith(",\"tiles\":[{\"x\":1,\"y\":0,\"crop\":\"CORN\",\"ripe\":false},{\"x\":4,\"y\":1,\"crop\":\"PUMPKIN\",\"ripe\":true}],"
                    + "\"watches\":{\"n\":7},\"returned\":null}"), "the planted tiles, the field's ripe pumpkin and the last watch value: " + run.end());
            check(run.envelope().contains("\"run\":{\"start\":"), "the envelope carries the run to replay: " + run.envelope());
        });

        kit.test("keys: a traced step also has every line its program runs, with each test and its numbers; another step has none", () -> {
            String field = "{\"width\":3,\"height\":1}";
            String loop = program("program", "for (int i = 0; i < 1; i++) {\n    drone.moveEast();\n}\n");
            String plain = step("B2.3.3/predict", "strategy-body", RUN, 600, field, loop);
            ToolReport report = ContentTool.keys(plan(plain, plain.replace("/predict", "/watch").replaceFirst("\\{", "{\"trace\":true,")), Content.features());
            equal(List.of(), report.problems(), "problems");
            equal(null, report.browserRuns().get(0).trace(), "no trace unless the plan asks for one");
            String trace = report.browserRuns().get(1).trace();
            check(trace.contains("\"l\":1,\"d\":0,\"m\":\"run\",\"k\":\"test\",\"t\":{\"q\":\"i < 1\",\"as\":\"0 < 1\",\"a\":true},\"i\":-1"), "the first test comes before any frame: " + trace);
            check(trace.contains("\"as\":\"1 < 1\",\"a\":false},\"i\":0"), "the last test is false, after the move: " + trace);
            equal(report.browserRuns().get(0).lines(), report.browserRuns().get(1).lines(), "the run itself is the same");
        });

        kit.test("keys: a compile error, a runtime error and a run out of ticks each have their status; a method step returns its value", () -> {
            String field = "{\"width\":3,\"height\":1}";
            ToolReport report = ContentTool.keys(plan(
                    step("B2.3.3/fill", "strategy-body", RUN, 3, field,
                            program("compile", "drone.fly();\n"),
                            program("throws", "int zero = 0;\ndrone.watch(\"q\", 1 / zero);\n"),
                            program("ticks", "while (true) {\n    drone.moveEast();\n    drone.moveWest();\n}\n")),
                    step("B2.4.1/predict", "none", "{\"method\":\"twice\",\"params\":[\"int\"],\"returns\":\"int\",\"args\":[4]}", 600, field,
                            program("program", TWICE))),
                    Content.features());
            equal(List.of(), report.problems(), "problems");
            List<ToolReport.BrowserRun> runs = report.browserRuns();
            equal(4, runs.size(), "one record per program");
            equal("compile_error", runs.get(0).status(), "an unknown method does not compile");
            check(runs.get(0).message() != null && runs.get(0).envelope() == null && runs.get(0).end() == null, "a compile error has words and no run");
            equal("runtime_error", runs.get(1).status(), "dividing by zero");
            check(runs.get(1).message().startsWith("ArithmeticException"), runs.get(1).message());
            equal("out_of_ticks", runs.get(2).status(), "a loop that never ends runs out of its 3 ticks");
            equal("ok", runs.get(3).status(), "the method step runs");
            check(runs.get(3).end().endsWith("\"returned\":\"8\"}"), "twice(4) returns 8: " + runs.get(3).end());
        });

        kit.test("keys: run() prints a browser-run line per program and the done line; a bad keys plan exits 2", () -> {
            Path dir = Files.createTempDirectory("farmbots-keys-");
            try {
                Path planFile = dir.resolve("plan.json");
                Files.writeString(planFile, plan(step("B2.3.1/predict", "strategy-body", RUN, 600, "{\"width\":3,\"height\":1}",
                        program("program", "drone.moveEast();\n"))), StandardCharsets.UTF_8);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                ByteArrayOutputStream err = new ByteArrayOutputStream();
                equal(0, ContentTool.run(new String[] {ContentTool.KEYS, planFile.toString()}, print(out), print(err)),
                        "exit code; stderr: " + err.toString(StandardCharsets.UTF_8));
                String[] lines = out.toString(StandardCharsets.UTF_8).split("\n");
                equal(2, lines.length, "a browser-run line and the done line: " + String.join(" | ", lines));
                check(lines[0].startsWith("{\"kind\":\"browser-run\",\"step\":\"B2.3.1/predict\",\"program\":\"program\",\"status\":\"ok\","), lines[0]);
                check(lines[1].startsWith("{\"kind\":\"done\",\"mode\":\"keys\",\"objectives\":1,\"programs\":1,\"runs\":1,\"millis\":"), lines[1]);
                Files.writeString(planFile, "{\"browserSteps\":[{\"id\":\"B2.3.1/predict\"}]}", StandardCharsets.UTF_8);
                ByteArrayOutputStream badErr = new ByteArrayOutputStream();
                equal(2, ContentTool.run(new String[] {ContentTool.KEYS, planFile.toString()}, print(new ByteArrayOutputStream()), print(badErr)),
                        "a browser step without its wrapper");
                check(badErr.toString(StandardCharsets.UTF_8).startsWith("content tool: cannot read the plan "), badErr.toString(StandardCharsets.UTF_8));
                thrown(IllegalArgumentException.class, () -> ContentTool.keys("{", Content.features()));
            } finally {
                Files.deleteIfExists(dir.resolve("plan.json"));
                Files.deleteIfExists(dir);
            }
        });
    }

    private static PrintStream print(ByteArrayOutputStream bytes) {
        return new PrintStream(bytes, true, StandardCharsets.UTF_8);
    }
}
