package farmbots.test;

import static farmbots.test.TestKit.check;

import farmbots.core.Budget;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.RunSession;
import farmbots.core.TraceRecorder;
import farmbots.verify.EntryPoint;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** The step debugger (mode "debug"): probes in the player's source, the trace they make, and that they change nothing. */
final class DebugTests {
    private static final PlayerCompiler COMPILER = new PlayerCompiler();

    private DebugTests() {
    }

    /** A traced run: the trace JSON, the ticks and the run's end frame count, with the probes in (probed) or the plain program. */
    private record Ran(String trace, int ticks, String frames, String status) {
    }

    private static Ran ran(Wrapper wrapper, boolean probed, SourceFile... files) {
        List<SourceFile> list = List.of(files);
        PlayerCompiler.Compilation plain = COMPILER.compile(wrapper, list, Gates.STANDARD);
        check(plain.ok(), "compiles: " + plain.diagnostics());
        PlayerCompiler.Compilation use = probed ? COMPILER.instrumented(wrapper, list, Gates.STANDARD, plain) : plain;
        check(use != null, "the probed program compiles");
        RunSession run = new RunSession(new Budget(Limits.RUN_TICK_LIMIT, Limits.RUN_STEP_LIMIT), new OutputCap(Limits.MAX_STDOUT_BYTES),
                Limits.FREE_PLOT_WIDTH, Limits.FREE_PLOT_HEIGHT);
        TraceRecorder trace = new TraceRecorder(run::frameCount);
        if (probed) {
            System.getProperties().put("farmbots.trace", trace);
        }
        RunSession.Outcome outcome;
        try {
            outcome = run.run(EntryPoint.find(new PlayerClassLoader(use.classes())).orElseThrow());
        } finally {
            System.getProperties().remove("farmbots.trace");
        }
        run.seal();
        String error = outcome.thrown() == null ? null : outcome.thrown().getClass().getSimpleName() + ": " + outcome.thrown().getMessage();
        if (probed) {
            trace.finish(error, null, null);
        }
        return new Ran(trace.json(), run.runPart(null).ticks(), String.join("|", run.runPart(null).recording().frames()), outcome.status().wire());
    }

    private static Ran body(String text) {
        return ran(Wrapper.STRATEGY_BODY, true, new SourceFile("Strategy.java", text));
    }

    /** The player's line numbers of the steps, in order. */
    private static List<Integer> lines(Ran ran) {
        List<Integer> out = new ArrayList<>();
        Matcher m = Pattern.compile("\\{\"f\":\\d+,\"l\":(\\d+),").matcher(ran.trace());
        while (m.find()) {
            out.add(Integer.parseInt(m.group(1)));
        }
        return out;
    }

    private static int indexOf(List<SourceFile> files, String name) {
        for (int i = 0; i < files.size(); i++) {
            if (files.get(i).name().equals(name)) {
                return i;
            }
        }
        return -1;
    }

    /** The lines of the steps in file 0 in order, the end step left out. */
    private static List<Integer> linesOfFile(Ran ran, int file) {
        List<Integer> out = new ArrayList<>();
        Matcher m = Pattern.compile("\\{\"f\":(\\d+),\"l\":(\\d+),\"d\":\\d+,\"m\":\"[^\"]*\",\"k\":\"(\\w+)\"").matcher(ran.trace());
        while (m.find()) {
            if (Integer.parseInt(m.group(1)) == file && !m.group(3).equals("end")) {
                out.add(Integer.parseInt(m.group(2)));
            }
        }
        return out;
    }

    /** The lines in order without a line repeated at once, keeping only the lines in keep (all when null). */
    private static List<Integer> collapse(List<Integer> in, java.util.Set<Integer> keep) {
        List<Integer> out = new ArrayList<>();
        for (int line : in) {
            if (keep != null && !keep.contains(line)) {
                continue;
            }
            if (out.isEmpty() || out.get(out.size() - 1) != line) {
                out.add(line);
            }
        }
        return out;
    }

    private static List<String> kinds(Ran ran) {
        List<String> out = new ArrayList<>();
        Matcher m = Pattern.compile("\"k\":\"(\\w+)\"").matcher(ran.trace());
        while (m.find()) {
            out.add(m.group(1));
        }
        return out;
    }

    private static void same(Object expected, Object actual) {
        TestKit.equal(expected, actual, "expected " + expected + " but got " + actual);
    }

    static void register(TestKit kit) {
        kit.test("debug: a for loop gives its start, then one test per question; x++ shows on the next test", () -> {
            Ran r = body("int total = 0;\nfor (int i = 0; i < 2; i++) {\n    total = total + i;\n}\n");
            same(List.of(1, 2, 2, 3, 2, 3, 2), lines(r).subList(0, 7));
            check(r.trace().contains("\"t\":{\"q\":\"i < 2\",\"as\":\"1 < 2\",\"a\":true}"), r.trace());
            check(r.trace().contains("{\"n\":\"i\",\"to\":\"1\",\"was\":\"0\"}"), "i changed shows was: " + r.trace());
            check(r.trace().endsWith("\"more\":false}"), "not cut");
        });
        kit.test("debug: while and do-while tests, if/else with && and ||", () -> {
            Ran r = body("int n = 3;\nwhile (n > 1) {\n    n = n - 1;\n}\nint k = 0;\ndo {\n    k++;\n} while (k < 2);\nif (n == 1 && k == 2 || n > 5) {\n    n = 7;\n} else {\n    n = 8;\n}\n");
            check(r.trace().contains("\"q\":\"n > 1\",\"as\":\"3 > 1\",\"a\":true"), r.trace());
            check(r.trace().contains("\"q\":\"k < 2\",\"as\":\"1 < 2\",\"a\":true"), r.trace());
            check(r.trace().contains("\"q\":\"n == 1 && k == 2 || n > 5\",\"as\":\"1 == 1 && 2 == 2 || 1 > 5\",\"a\":true"), r.trace());
            check(lines(r).contains(10) && !lines(r).contains(12), "the then branch only: " + lines(r));
        });
        kit.test("debug: methods and recursion have their own depth and a return step with its value", () -> {
            Ran r = ran(Wrapper.NONE, true, new SourceFile("Strategy.java", String.join("\n",
                    "public class Strategy {",
                    "    int fact(int n) {",
                    "        if (n <= 1) {",
                    "            return 1;",
                    "        }",
                    "        return n * fact(n - 1);",
                    "    }",
                    "    public void run(Drone drone, Farm farm) {",
                    "        int x = fact(3);",
                    "    }",
                    "}", "")));
            check(r.trace().contains("\"d\":2,\"m\":\"fact\",\"k\":\"return\""), r.trace());
            check(r.trace().contains("\"l\":6,\"d\":1,\"m\":\"fact\",\"k\":\"call\""), "the return line is lit before its call: " + r.trace());
            check(r.trace().contains("\"g\":\"6\""), r.trace());
            check(r.trace().contains("{\"n\":\"x\",\"to\":\"6\"}"), r.trace());
            check(r.trace().contains("\"k\":\"return\"") && r.trace().contains("\"g\":\"1\""), "the base case");
        });
        kit.test("debug: arrays print as {7, 8, 9}, objects in several files as their class name", () -> {
            Ran r = ran(Wrapper.NONE, true, new SourceFile("Strategy.java", String.join("\n",
                    "public class Strategy {",
                    "    public void run(Drone drone, Farm farm) {",
                    "        int[] a = {7, 8, 9};",
                    "        a[1] = 5;",
                    "        Counter c = new Counter();",
                    "        c.add();",
                    "    }",
                    "}", "")), new SourceFile("Counter.java", String.join("\n",
                    "public class Counter {",
                    "    int n;",
                    "    void add() {",
                    "        int before = n;",
                    "        n = before + 1;",
                    "    }",
                    "}", "")));
            check(r.trace().contains("{\"n\":\"a\",\"to\":\"{7, 8, 9}\"}"), r.trace());
            check(r.trace().contains("{\"n\":\"a\",\"to\":\"{7, 5, 9}\",\"was\":\"{7, 8, 9}\"}"), r.trace());
            check(r.trace().contains("{\"n\":\"c\",\"to\":\"Counter\"}"), r.trace());
            check(r.trace().contains("\"f\":1,\"l\":4,\"d\":1,\"m\":\"add\""), "the second file, one deeper: " + r.trace());
        });
        kit.test("debug: try/catch and a crash end with a stop step carrying the error", () -> {
            Ran caught = body("int x = 1;\ntry {\n    x = 5 / (x - 1);\n} catch (ArithmeticException e) {\n    x = -1;\n}\n");
            check(lines(caught).contains(5), "the catch body runs: " + lines(caught));
            check(kinds(caught).get(kinds(caught).size() - 1).equals("end"), "ends normally");
            Ran crash = body("int x = 1;\nx = 5 / (x - 1);\n");
            check(crash.trace().contains("\"k\":\"stop\",\"e\":\"ArithmeticException: / by zero\""), crash.trace());
        });
        kit.test("debug: farm answers (r) and calls", () -> {
            Ran r = body("int m = drone.scan().moisture();\ndrone.moveEast();\n");
            check(r.trace().contains("\"r\":[{\"q\":\"drone.scan().moisture()\",\"a\":\""), r.trace());
            check(kinds(r).contains("call"), r.trace());
        });
        kit.test("debug: a probe changes nothing: the ticks and the frames are the same with and without", () -> {
            String text = "int s = 0;\nfor (int i = 0; i < 4; i++) {\n    drone.moveEast();\n    s = s + drone.scan().moisture();\n}\ndrone.plant(Crop.WHEAT);\n";
            Ran with = body(text);
            Ran without = ran(Wrapper.STRATEGY_BODY, false, new SourceFile("Strategy.java", text));
            same(without.ticks(), with.ticks());
            same(without.frames(), with.frames());
            same(without.status(), with.status());
        });
        kit.test("debug: a program that runs out of ticks still gives a trace and the trace cap says more", () -> {
            Ran r = body("while (true) {\n    drone.moveEast();\n    drone.moveWest();\n}\n");
            check(r.trace().startsWith("{\"steps\":["), r.trace().substring(0, 40));
            check(r.trace().endsWith("\"more\":true}") || r.trace().contains("\"k\":\"stop\"") || r.trace().contains("\"k\":\"end\""), "ends with a mark");
        });
        kit.test("debug: the golden programs of spike S3: the tracer's line order matches the exact JDI recorder (the oracle)", () -> {
            java.nio.file.Path golden = java.nio.file.Path.of("spikes/s3-jdi/golden");
            if (!java.nio.file.Files.isDirectory(golden)) {
                return;
            }
            int matched = 0;
            List<String> problems = new ArrayList<>();
            try (java.util.stream.Stream<java.nio.file.Path> dirs = java.nio.file.Files.list(golden)) {
                for (java.nio.file.Path dir : dirs.sorted().toList()) {
                    List<SourceFile> files = new ArrayList<>();
                    try (java.util.stream.Stream<java.nio.file.Path> sources = java.nio.file.Files.list(dir)) {
                        for (java.nio.file.Path source : sources.sorted().filter(x -> x.toString().endsWith(".java")).toList()) {
                            String text = java.nio.file.Files.readString(source);
                            String name = source.getFileName().toString();
                            if (name.equals("Main.java")) {
                                text = text.replace("public class Main", "public class Strategy").replace("public static void main(String[] args)", "public void run(Drone drone, Farm farm)");
                                name = "Strategy.java";
                            }
                            files.add(new SourceFile(name, text));
                        }
                    }
                    String expected = java.nio.file.Files.readString(dir.resolve("expected.txt"));
                    Ran ran;
                    try {
                        ran = ran(Wrapper.NONE, true, files.toArray(new SourceFile[0]));
                    } catch (AssertionError e) {
                        problems.add(dir.getFileName() + ": " + e.getMessage());
                        continue;
                    }
                    List<Integer> mine = collapse(linesOfFile(ran, indexOf(files, "Strategy.java")), null);
                    List<Integer> oracle = new ArrayList<>();
                    Matcher m = Pattern.compile("(?m)^\\d+ (\\w+)\\.[\\w<>]+:(\\d+) d\\d+ \\|").matcher(expected);
                    while (m.find()) {
                        if (m.group(1).equals("Main") || m.group(1).equals("Strategy")) {
                            oracle.add(Integer.parseInt(m.group(2)));
                        }
                    }
                    oracle = collapse(oracle, new java.util.HashSet<>(mine));
                    mine = collapse(mine, null);
                    if (mine.equals(oracle)) {
                        matched++;
                    } else {
                        problems.add(dir.getFileName() + ": tracer " + mine + " oracle " + oracle);
                    }
                }
            }
            check(problems.isEmpty(), matched + " matched; " + problems);
        });
        kit.test("debug: an error in a second file names that file (the index of the file the error names)", () -> {
            List<SourceFile> files = List.of(new SourceFile("Strategy.java", "x"), new SourceFile("Helper.java", "y"));
            same(1, farmbots.cli.EngineCommand.fileIndex("Helper.java", files));
            same(0, farmbots.cli.EngineCommand.fileIndex("Strategy.java", files));
            same(null, farmbots.cli.EngineCommand.fileIndex("Other.java", files));
            same(null, farmbots.cli.EngineCommand.fileIndex(null, files));
        });
        kit.test("debug: a crash keeps the depth and the method of the crashed line, so its variables stay", () -> {
            Ran r = ran(Wrapper.NONE, true, new SourceFile("Strategy.java", String.join("\n",
                    "public class Strategy {",
                    "    int share(int n) {",
                    "        int total = 10;",
                    "        return total / n;",
                    "    }",
                    "    public void run(Drone drone, Farm farm) {",
                    "        int a = share(0);",
                    "    }",
                    "}", "")));
            check(r.trace().contains("\"d\":1,\"m\":\"share\",\"k\":\"stop\",\"e\":\"ArithmeticException: / by zero\""), r.trace());
        });
        kit.test("debug: a trace cut by a cap says more and never claims the program finished", () -> {
            Ran r = body("int n = 0;\nwhile (n < 30000) {\n    n = n + 1;\n}\n");
            check(r.trace().endsWith("\"more\":true}"), "more is true: " + r.trace().substring(r.trace().length() - 80));
            check(!r.trace().contains("\"k\":\"end\"") && !r.trace().contains("\"k\":\"stop\""), "no end step on a cut trace");
        });
        kit.test("debug: a variable declared in a loop starts again each round and goes when its block ends", () -> {
            Ran r = body("for (int i = 0; i < 2; i++) {\n    int t = 5;\n}\nint after = 1;\n");
            int first = r.trace().indexOf("{\"n\":\"t\",\"to\":\"5\"}");
            check(first >= 0 && r.trace().indexOf("{\"n\":\"t\",\"to\":\"5\"}", first + 1) > first, "t starts at 5 in both rounds, never 'was 5': " + r.trace());
            check(!r.trace().contains("\"was\":\"5\""), "no was on a new t: " + r.trace());
            check(r.trace().contains("\"x\":[\"t\"]"), "t is gone when its block ends: " + r.trace());
        });
        kit.test("debug on the farm: the request must carry the farm save, like a farm run", () -> {
            String base = "{\"v\":2,\"runId\":\"r1\",\"mode\":\"debug\",\"objectiveId\":\"farm\",\"wrapper\":\"strategy-body\","
                    + "\"files\":[{\"name\":\"Strategy.java\",\"content\":\"\"}],\"save\":";
            farmbots.cli.RunRequest ok = farmbots.cli.RunRequest.parse((base + "{}}").getBytes(java.nio.charset.StandardCharsets.UTF_8), "debug");
            same("farm", ok.objectiveId());
            boolean refused = false;
            try {
                farmbots.cli.RunRequest.parse((base + "null}").getBytes(java.nio.charset.StandardCharsets.UTF_8), "debug");
            } catch (farmbots.cli.RequestException e) {
                refused = true;
            }
            check(refused, "a debug request on the farm without a save is refused");
        });
        kit.test("debug: values print as Java prints them, cut at 60 letters", () -> {
            same("{1, 2}", TraceRecorder.format(new int[] {1, 2}));
            same("{{1}, {2, 3}}", TraceRecorder.format(new int[][] {{1}, {2, 3}}));
            same("[1, 2]", TraceRecorder.format(new java.util.ArrayList<>(List.of(1, 2))));
            same("null", TraceRecorder.format(null));
            same("a", TraceRecorder.format('a'));
            check(TraceRecorder.format(new int[100]).length() <= 60, "cut");
        });
    }
}
