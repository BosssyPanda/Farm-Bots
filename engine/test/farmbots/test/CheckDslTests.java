package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Crop;
import farmbots.core.Limits;
import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseState;
import farmbots.harness.Check;
import farmbots.harness.CheckResult;
import farmbots.harness.Harness;
import farmbots.harness.SpecError;
import farmbots.harness.Verdict;
import farmbots.verify.StructureRules;
import farmbots.verify.StructureSummary;
import farmbots.verify.Wrapper;
import java.io.IOException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * The check DSL (M1 step 4): a CheckResult starts failed and passes only through pass(); CaseState shows
 * engine-owned state, counters, the return value, the thrown exception and structure facts, and never
 * watch() history (bug F2); an objective without checks is refused before any player code runs.
 */
final class CheckDslTests {
    /** Watch history or the replay, after comments and string literals are removed: a call or field named watch..., or the recorder's types. */
    static final Pattern WATCH_ACCESS = Pattern.compile("\\bwatch\\w*|\\bFrameRecorder\\b|\\bRecording\\b|\\brunPart\\b|\\bsnapshotPart\\b");

    private CheckDslTests() {
    }

    /** The source without comments, string literals and char literals, which the grep must not read. */
    static String code(String source) {
        StringBuilder out = new StringBuilder(source.length());
        int i = 0;
        while (i < source.length()) {
            char c = source.charAt(i);
            if (c == '/' && i + 1 < source.length() && source.charAt(i + 1) == '/') {
                while (i < source.length() && source.charAt(i) != '\n') {
                    i++;
                }
            } else if (c == '/' && i + 1 < source.length() && source.charAt(i + 1) == '*') {
                int end = source.indexOf("*/", i + 2);
                i = end < 0 ? source.length() : end + 2;
                out.append(' ');
            } else if (c == '"' || c == '\'') {
                i++;
                while (i < source.length() && source.charAt(i) != c) {
                    i += source.charAt(i) == '\\' ? 2 : 1;
                }
                i++;
                out.append(c).append(c);
            } else {
                out.append(c);
                i++;
            }
        }
        return out.toString();
    }

    static List<String> watchAccess(Path directory) throws IOException {
        List<String> found = new ArrayList<>();
        try (Stream<Path> files = Files.list(directory)) {
            for (Path file : files.filter(path -> path.toString().endsWith(".java")).sorted().toList()) {
                Matcher matcher = WATCH_ACCESS.matcher(code(Files.readString(file, StandardCharsets.UTF_8)));
                while (matcher.find()) {
                    found.add(file.getFileName() + ": " + matcher.group());
                }
            }
        }
        return found;
    }

    static void register(TestKit kit) {
        kit.test("check result: starts failed; only an explicit pass() passes; fail() wins whenever it comes and keeps its first detail", () -> {
            CheckResult untouched = new CheckResult();
            check(!untouched.passed(), "a new result has failed");
            equal("the check made no decision", untouched.detail(), "an undecided result says so");
            CheckResult passed = new CheckResult();
            passed.pass();
            check(passed.passed(), "pass() passes");
            equal(null, passed.detail(), "a pass has no detail");
            CheckResult failedFirst = new CheckResult();
            failedFirst.fail("first");
            failedFirst.pass();
            check(!failedFirst.passed(), "pass() after fail() changes nothing");
            CheckResult failedLater = new CheckResult();
            failedLater.pass();
            failedLater.fail("later");
            failedLater.fail("again");
            check(!failedLater.passed(), "fail() after pass() fails");
            equal("later", failedLater.detail(), "the first detail stays");
            thrown(NullPointerException.class, () -> new CheckResult().fail(null));
            thrown(IllegalArgumentException.class, () -> new CheckResult().fail(" "));
        });

        kit.test("check: ids are lowercase words joined by hyphens, completes is the harness's own; a category and a body are required", () -> {
            Check.Body pass = (state, result) -> result.pass();
            equal("finds-target", new Check("finds-target", "Wrong result", pass).id(), "a valid id");
            thrown(IllegalArgumentException.class, () -> new Check("Finds", "Wrong result", pass));
            thrown(IllegalArgumentException.class, () -> new Check("finds target", "Wrong result", pass));
            thrown(IllegalArgumentException.class, () -> new Check(Harness.COMPLETES, "Wrong result", pass));
            thrown(IllegalArgumentException.class, () -> new Check("finds", " ", pass));
            thrown(NullPointerException.class, () -> new Check("finds", "Wrong result", null));
        });

        kit.test("harness start: an objective with no checks is refused with SpecError before any player code runs (infra_error)", () -> {
            SpecError error = thrown(SpecError.class, () -> HarnessRuns.harness(AdHocSpec.of(), Wrapper.STRATEGY_BODY, "drone.moveEast();\n",
                    HarnessRuns.SEED, Limits.CASE_DEADLINE_MILLIS));
            check(error.getMessage().contains("check"), "names the problem: " + error.getMessage());
        });

        kit.test("case state: shows the engine-owned end state: field, crops, drone, shelf, ledger, ops, engine calls and ticks", () -> {
            AtomicReference<String> seen = new AtomicReference<>();
            Check capture = new Check("capture", "Capture", (state, result) -> {
                seen.compareAndSet(null, state.width() + "x" + state.height() + " tick " + state.tick() + " drone " + state.droneX() + "," + state.droneY()
                        + " crop " + state.cropAt(1, 0) + " planted " + state.plantedAt(1, 0) + " ripe " + state.ripeAt(1, 0) + " moisture "
                        + state.moistureAt(1, 0) + " shelf " + Arrays.toString(state.shelf()) + " ledger " + Arrays.toString(state.ledger())
                        + " ops " + state.compares() + "/" + state.swaps() + "/" + state.probes() + " calls " + state.engineCalls() + " ticks "
                        + state.ticks() + " label " + state.label());
                result.pass();
            });
            AdHocSpec spec = AdHocSpec.of(capture).withCases(10, (rng, index) -> new Case("case " + index,
                    Plot.of(4, 2).withShelf(5, 3).withLedger(7, 8), Call.run()));
            String program = "drone.moveEast();\ndrone.plant(Crop.WHEAT);\nShelf shelf = farm.shelf();\nshelf.compare(0, 1);\nshelf.swap(0, 1);\n"
                    + "Ledger ledger = farm.ledger();\nledger.probe(1);\ndrone.watch(\"answer\", 99);\n";
            Harness.Result result = HarnessRuns.body(spec, program);
            check(result.verdict().passed(), "passes: " + result.verdict().toJson());
            equal("4x2 tick 6 drone 1,0 crop WHEAT planted 3 ripe false moisture 0 shelf [3, 5] ledger [7, 8] ops 1/1/1 calls 8 ticks 6 label case 0",
                    seen.get(), "the state");
        });

        kit.test("case state: the call's return value, typed; a harness call returns Strategy's answer", () -> {
            AtomicReference<String> seen = new AtomicReference<>();
            Check capture = new Check("capture", "Capture", (state, result) -> {
                seen.compareAndSet(null, state.returned() + " " + state.returnedInt() + " threw " + state.threw());
                result.pass();
            });
            AdHocSpec spec = AdHocSpec.of(capture).withCases(10, (rng, index) -> new Case("case " + index, Plot.of(2, 2).withLedger(4, 9),
                    Call.method("pick", Call.ledger(), Call.of(index)))).withRules(StructureRules.requiresMethod("pick", List.of("Ledger", "int"), "int",
                    StructureRules.Caller.HARNESS));
            String program = "public class Strategy {\n    public int pick(Ledger ledger, int k) {\n        return ledger.probe(1) + k;\n    }\n}\n";
            Harness.Result result = HarnessRuns.file(spec, program);
            check(result.verdict().passed(), "passes: " + result.verdict().toJson());
            equal("true 9 threw false", seen.get(), "case 0 returns 9 + 0");
        });

        kit.test("case state: an exception the objective judges reaches the checks, read without calling any player-defined method", () -> {
            List<String> seen = new ArrayList<>();
            Check capture = new Check("capture", "Capture", (state, result) -> {
                synchronized (seen) {
                    if (state.threw()) {
                        seen.add(state.thrown().type() + "|" + state.thrown().message() + "|" + state.thrown().file() + ":" + state.thrown().line());
                    } else {
                        seen.add("returned " + state.returnedInt());
                    }
                }
                thrown(IllegalStateException.class, () -> {
                    if (state.threw()) {
                        state.returnedInt();
                    } else {
                        state.thrown();
                    }
                });
                result.pass();
            });
            AdHocSpec spec = AdHocSpec.of(capture).judgingThrows().withCases(10, (rng, index) -> new Case("case " + index, Plot.of(2, 2),
                    Call.method("check", Call.of(index % 3 - 1)))).withRules(StructureRules.requiresMethod("check", List.of("int"), "int",
                    StructureRules.Caller.HARNESS));
            String strategy = "public class Strategy {\n    public int check(int x) {\n        if (x < 0) {\n            throw new Oops();\n        }\n"
                    + "        if (x == 0) {\n            throw new IllegalArgumentException(\"zero\");\n        }\n        return x;\n    }\n}\n";
            String oops = "public class Oops extends RuntimeException {\n    @Override\n    public String getMessage() {\n        return \"PLAYER\";\n    }\n}\n";
            farmbots.verify.PlayerCompiler.Compilation compilation = new farmbots.verify.PlayerCompiler().compile(Wrapper.NONE,
                    List.of(new farmbots.verify.SourceFile("Strategy.java", strategy), new farmbots.verify.SourceFile("Oops.java", oops)),
                    Harness.gate(spec, Gates.NOTHING_UNLOCKED));
            Gates.passes(compilation);
            farmbots.core.Rehearsal.run();
            Harness.Result result = new Harness(spec, compilation, new farmbots.core.OutputCap(64), farmbots.core.Clock.SYSTEM, HarnessRuns.SEED,
                    "0123456789abcdef", Limits.CASE_DEADLINE_MILLIS).run();
            check(result.verdict().passed(), "judged exceptions do not fail the case by themselves: " + result.verdict().toJson());
            // The line of the throw statement: the JVM leaves the exception's own constructors out of its stack trace.
            equal(List.of("Oops|null|Strategy.java:4", "IllegalArgumentException|zero|Strategy.java:7", "returned 1"), seen.subList(0, 3),
                    "a player-overridden getMessage() is never called; a JDK message is read");
        });

        kit.test("case state: the program's structure facts: declared, reachable and recursive methods, and nested loops in code that runs", () -> {
            AtomicReference<StructureSummary> seen = new AtomicReference<>();
            Check capture = new Check("capture", "Capture", (state, result) -> {
                seen.compareAndSet(null, state.structure());
                result.pass();
            });
            AdHocSpec spec = AdHocSpec.of(capture).withCases(10, (rng, index) -> new Case("case " + index, Plot.of(2, 2).withLedger(1, 3, 5),
                    Call.method("find", Call.ledger(), Call.of(3)))).withRules(StructureRules.requiresMethod("find", List.of("Ledger", "int"), "int",
                    StructureRules.Caller.HARNESS));
            String program = "public class Strategy {\n    public int find(Ledger ledger, int target) {\n"
                    + "        return search(ledger, target, 0, ledger.size() - 1);\n    }\n\n"
                    + "    int search(Ledger ledger, int target, int lo, int hi) {\n        if (lo > hi) {\n            return -1;\n        }\n"
                    + "        int mid = (lo + hi) / 2;\n        if (ledger.probe(mid) == target) {\n            return mid;\n        }\n"
                    + "        if (ledger.probe(mid) < target) {\n            return search(ledger, target, mid + 1, hi);\n        }\n"
                    + "        return search(ledger, target, lo, mid - 1);\n    }\n\n"
                    + "    int unused() {\n        for (int i = 0; i < 2; i++) {\n            for (int j = 0; j < 2; j++) {\n            }\n        }\n"
                    + "        return 0;\n    }\n}\n";
            Harness.Result result = HarnessRuns.file(spec, program);
            check(result.verdict().passed(), "passes: " + result.verdict().toJson());
            StructureSummary facts = seen.get();
            equal(List.of("Strategy.find", "Strategy.search", "Strategy.unused"), List.copyOf(facts.declared()), "declared");
            equal(List.of("Strategy.find", "Strategy.search"), List.copyOf(facts.reachable()), "reachable from find, which the harness calls");
            equal(List.of("Strategy.search"), List.copyOf(facts.recursive()), "recursive");
            check(facts.isRecursive("search") && facts.isRecursive("Strategy.search") && !facts.isRecursive("find"), "by name");
            check(!facts.nestedLoop(), "the only nested loop is in unused(), which never runs");
            thrown(UnsupportedOperationException.class, () -> facts.declared().add("Strategy.extra"));
        });

        kit.test("case state: no watch history: no CaseState method returns frames, recordings or watches, or is named for them", () -> {
            for (Method method : CaseState.class.getMethods()) {
                if (Modifier.isStatic(method.getModifiers()) || method.getDeclaringClass() == Object.class) {
                    continue;
                }
                String name = method.getName().toLowerCase(java.util.Locale.ROOT);
                check(!name.contains("watch") && !name.contains("frame") && !name.contains("record"), "method " + method.getName());
                String type = method.getReturnType().getName();
                check(!type.contains("FrameRecorder") && !type.contains("Envelope") && !type.contains("DroneImpl") && !type.contains("FarmWorld"),
                        method.getName() + " returns " + type);
            }
        });

        kit.test("grep: the harness and verify packages never touch watch() history or the replay (comments and strings aside)", () -> {
            Path src = CorpusTests.testRoot().getParent().resolve("src").resolve("farmbots");
            equal(List.of(), watchAccess(src.resolve("harness")), "watch access in farmbots.harness");
            equal(List.of(), watchAccess(src.resolve("verify")), "watch access in farmbots.verify");
            check(Files.isRegularFile(src.resolve("harness").resolve("CaseState.java")), "the grep reads the real sources: " + src);
            String planted = "class X {\n    // drone.watch(\"a\", 1) in a comment is fine\n    String s = \"watch\";\n    void f(Y y) {\n        y.drone.watch(\"a\", 1);\n"
                    + "        FrameRecorder r = null;\n    }\n}\n";
            Matcher matcher = WATCH_ACCESS.matcher(code(planted));
            List<String> hits = new ArrayList<>();
            while (matcher.find()) {
                hits.add(matcher.group());
            }
            equal(List.of("watch", "FrameRecorder"), hits, "the grep finds a real call and a recorder, not comments or strings");
        });

        kit.test("verdict: per check, passed and the first failing case's message; the harness's completes check comes first", () -> {
            Check never = new Check("never", "Never right", (state, result) -> result.fail("it never is"));
            Check silent = new Check("silent", "Silent", (state, result) -> { });
            Verdict verdict = HarnessRuns.body(AdHocSpec.of(never, silent), "drone.moveEast();\n").verdict();
            equal(List.of(Harness.COMPLETES, "never", "silent"), verdict.checks().stream().map(Verdict.CheckVerdict::id).toList(), "declaration order");
            check(verdict.checks().get(0).passed(), "every case completed");
            equal("Never right. For case 0 it never is.", verdict.checks().get(1).message(), "category, counterexample, detail");
            equal("Silent. For case 0 the check made no decision.", verdict.checks().get(2).message(), "a check that decides nothing fails");
            check(!verdict.passed(), "the verdict fails");
        });
    }
}
