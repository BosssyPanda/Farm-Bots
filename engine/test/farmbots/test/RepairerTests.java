package farmbots.test;

import static farmbots.test.TestKit.check;

import farmbots.verify.PlayerCompiler;
import farmbots.verify.Repairer;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Autocorrect (Repairer): what it repairs, what it asks, and every NEVER of the owner's rules. */
final class RepairerTests {
    private static final PlayerCompiler COMPILER = new PlayerCompiler();

    private RepairerTests() {
    }

    static void equal(Object expected, Object actual) {
        TestKit.equal(expected, actual, "expected " + expected + " but got " + actual);
    }

    static Repairer.Result repair(String body, Repairer.Context context) {
        List<SourceFile> files = List.of(new SourceFile("Strategy.java", body));
        PlayerCompiler.Compilation first = COMPILER.compile(Wrapper.STRATEGY_BODY, files, Gates.STANDARD);
        check(!first.ok(), "the typed text must not compile: " + body);
        return Repairer.repair(Wrapper.STRATEGY_BODY, files, first, f -> COMPILER.compile(Wrapper.STRATEGY_BODY, f, Gates.STANDARD), context);
    }

    static String fixed(String body) {
        Repairer.Result result = repair(body, Repairer.Context.NONE);
        check(result != null && result.ask() == null, "expected a repair of: " + body);
        return result.files().get(0).content();
    }

    static void untouched(String body) {
        Repairer.Result result = repair(body, Repairer.Context.NONE);
        check(result == null, "expected no repair of: " + body + " but got " + (result == null ? "" : result.json()));
    }

    static void register(TestKit kit) {
        kit.test("repairer: a wrong letter, a wrong capital, a swapped letter", () -> {
            equal("drone.moveEast();", fixed("drone.movEast();"));
            equal("drone.plant(Crop.WHEAT);", fixed("drone.plant(Crop.wheat);"));
            equal("drone.harvest();", fixed("drone.harvset();"));
        });
        kit.test("repairer: a missing ; ) and ()", () -> {
            equal("drone.harvest();\ndrone.moveEast();", fixed("drone.harvest()\ndrone.moveEast();"));
            equal("drone.plant(Crop.WHEAT);", fixed("drone.plant(Crop.WHEAT;"));
            equal("drone.harvest();", fixed("drone.harvest;"));
            equal("String s = \"hi\";\nint n = s.length();", fixed("String s = \"hi\";\nint n = s.length;"));
        });
        kit.test("repairer: a misspelled keyword is put right before a ; is put in", () -> {
            equal("while (drone.x() < 3) {\n    drone.moveEast();\n}", fixed("whlie (drone.x() < 3) {\n    drone.moveEast();\n}"));
            equal("for (int i = 0; i < 3; i++) {\n    drone.moveEast();\n}", fixed("fro (int i = 0; i < 3; i++) {\n    drone.moveEast();\n}"));
            equal("if (drone.x() < 3) {\n    drone.moveEast();\n} else {\n    drone.moveWest();\n}",
                    fixed("if (drone.x() < 3) {\n    drone.moveEast();\n} esle {\n    drone.moveWest();\n}"));
        });
        kit.test("repairer: a missing } only at the very end and only when the lines after the { are indented deeper", () -> {
            equal("while (drone.x() < 3) {\n    drone.moveEast();\n}", fixed("while (drone.x() < 3) {\n    drone.moveEast();"));
            untouched("while (drone.x() < 3) {\ndrone.moveEast();");
        });
        kit.test("repairer: only the capital letters wrong: that is the word, with no question about a word near it", () -> {
            equal("drone.moveEast();", fixed("drone.moveeast();"));
            equal("drone.moveNorth();", fixed("drone.MoveNorth();"));
            equal("int sumX = 1;\nint sumXY = 2;\nsumXY = sumXY + sumX;", fixed("int sumX = 1;\nint sumXY = 2;\nsumXy = sumXY + sumX;"));
        });
        kit.test("repairer: 2 words that fit equally ask, in the typed text's positions", () -> {
            Repairer.Result result = repair("drone.moveEst();", Repairer.Context.NONE);
            check(result != null && result.ask() != null, "an ask");
            equal(List.of("moveEast", "moveWest"), result.ask().options());
            equal(7, result.ask().col());
            equal(0, result.fixes().size());
        });
        kit.test("repairer: a Tweak never asks when one of the 2 words stood there before", () -> {
            Repairer.Context tweak = new Repairer.Context(Map.of(), f -> true, Set.of("moveEast"));
            check(repair("drone.moveEst();", tweak) == null, "no ask");
        });
        kit.test("repairer: a made-up name: the form that stands less often is the typo", () -> {
            equal("int count = 0;\ncount = count + 1;", fixed("int cuont = 0;\ncount = count + 1;"));
            Repairer.Result many = repair("int count = 0;\ncount = count + 1;\ncuont = cuont + 2;\ncuont++;", Repairer.Context.NONE);
            check(many != null && many.fixes().size() == 1, "a rename of a name that stands 3 times is 1 repair");
            equal("int count = 0;\ncount = count + 1;\ncount = count + 2;\ncount++;", many.files().get(0).content());
        });
        kit.test("repairer: NEVER numbers, signs, quoted text, an extra (), another known word, a missing comma", () -> {
            untouched("int n = 5 +;");
            untouched("if (drone.x() = 3) {\n    drone.moveEast();\n}");
            equal("drone.watch(\"helo\", 3);", fixed("drone.wtach(\"helo\", 3);"));
            untouched("int[] prices = new int[3];\nint n = prices.length();");
            untouched("drone.moveWest(1);");
            untouched("drone.plant(Crop.WHEAT Crop.CORN);");
        });
        kit.test("repairer: after Crop. only the names of Crop count, and the length of the right name sets the edits", () -> {
            untouched("Crop c = Crop.Crrop;");
            equal("Crop c = Crop.CARROT;", fixed("Crop c = Crop.CARRT;"));
            equal("Crop c = Crop.CARROT;", fixed("Crop c = Crop.CARROTT;"));
            untouched("Crop c = Crop.CRT;");
        });
        kit.test("repairer: a missing ) that could go in 2 places is not guessed", () -> {
            untouched("int a = Math.max(1, 2 + Math.min(3, 4);");
        });
        kit.test("repairer: a typo in a declaration whose uses are given code is repaired at the declaration", () -> {
            Repairer.Context given = new Repairer.Context(Map.of("Strategy.java", "int total = 0;\ntotal = total + 1;\n"), f -> true, Set.of());
            Repairer.Result result = repair("int totla = 0;\ntotal = total + 1;\n", given);
            check(result != null && result.fixes().size() == 1, "1 fix");
            equal("int total = 0;\ntotal = total + 1;\n", result.files().get(0).content());
        });
        kit.test("repairer: all or nothing, and at most 3 fixes", () -> {
            untouched("drone.movEast();\ndrone.plant(Crop.WHEAT);\nint n = \"a\";");
            untouched("drone.movEast();\ndrone.movWest();\ndrone.moveNorht();\ndrone.moveSouht();");
        });
        kit.test("repairer: a line equal to a given line is never touched", () -> {
            Repairer.Context given = new Repairer.Context(Map.of("Strategy.java", "drone.movEast();"), f -> true, Set.of());
            check(repair("drone.movEast();", given) == null, "given code stays");
        });
        kit.test("repairer: the step's own edit rule runs again on the repaired text", () -> {
            Repairer.Context refuse = new Repairer.Context(Map.of(), f -> false, Set.of());
            check(repair("drone.movEast();", refuse) == null, "refused by the edit rule");
        });
        kit.test("repairer: 200 unknown names of 5,000 letters come back fast with the normal error", () -> {
            StringBuilder body = new StringBuilder();
            for (int i = 0; i < 200; i++) {
                body.append("int ").append("q".repeat(5000)).append(i % 10).append(" = ").append("z".repeat(5000)).append(i % 10).append(";\n");
            }
            long start = System.nanoTime();
            Repairer.Result result = repair(body.toString(), Repairer.Context.NONE);
            long millis = (System.nanoTime() - start) / 1_000_000;
            check(result == null, "no repair");
            check(millis < 6000, "took " + millis + " ms");
        });
        kit.test("repairer: of 2 known names the one with the fewest changes: packTimes is packTime, not pickTime; a plural alone is still not guessed", () -> {
            String names = "int packTime = 2;\nint pickTime = 3;\nint total = packTime + pickTime;\n";
            equal(names + "int all = packTime + packTime;", fixed(names + "int all = packTime + packTimes;"));
            equal(names + "int all = packTime + packTime;", fixed(names + "int all = packTime + packtimes;"));
            equal(names + "int all = pickTime + pickTime;", fixed(names + "int all = pickTime + pickTim;"));
            untouched("int stage = 2;\nint total = stage + stages;");
        });
        kit.test("repairer: a name is never repaired into the method its line stands in, and one in another method still is", () -> {
            String own = "public class Strategy {\n    public boolean xnor(boolean a, boolean b) {\n        return !xor(a, b);\n    }\n}\n";
            List<SourceFile> files = List.of(new SourceFile("Strategy.java", own));
            PlayerCompiler.Compilation first = COMPILER.compile(Wrapper.NONE, files, Gates.STANDARD);
            check(!first.ok(), "the typed text must not compile");
            check(Repairer.repair(Wrapper.NONE, files, first, f -> COMPILER.compile(Wrapper.NONE, f, Gates.STANDARD), Repairer.Context.NONE) == null,
                    "xor is not made into xnor inside xnor");
            String other = "public class Strategy {\n    public boolean xnor(boolean a, boolean b) {\n        return a == b;\n    }\n"
                    + "    public boolean check(boolean a, boolean b) {\n        return !xnro(a, b);\n    }\n}\n";
            List<SourceFile> otherFiles = List.of(new SourceFile("Strategy.java", other));
            PlayerCompiler.Compilation otherFirst = COMPILER.compile(Wrapper.NONE, otherFiles, Gates.STANDARD);
            Repairer.Result result = Repairer.repair(Wrapper.NONE, otherFiles, otherFirst, f -> COMPILER.compile(Wrapper.NONE, f, Gates.STANDARD), Repairer.Context.NONE);
            check(result != null && result.ask() == null && result.files().get(0).content().contains("return !xnor(a, b);"), "xnro in check is xnor");
        });
        kit.test("repairer: integer written as a type is int, not Integer", () -> {
            equal("int count = 0;\ncount = count + 1;", fixed("integer count = 0;\ncount = count + 1;"));
            equal("int[] prices = new int[3];", fixed("integer[] prices = new int[3];"));
            List<SourceFile> files = List.of(new SourceFile("Strategy.java", "public class Strategy {\n    public integer getTurns() {\n        return 3;\n    }\n}\n"));
            PlayerCompiler.Compilation first = COMPILER.compile(Wrapper.NONE, files, Gates.STANDARD);
            Repairer.Result result = Repairer.repair(Wrapper.NONE, files, first, f -> COMPILER.compile(Wrapper.NONE, f, Gates.STANDARD), Repairer.Context.NONE);
            check(result != null && result.ask() == null && result.files().get(0).content().contains("public int getTurns()"), "a method head: int");
        });
        kit.test("repairer: the reply fields are JSON members", () -> {
            Repairer.Result result = repair("drone.movEast();", Repairer.Context.NONE);
            equal("\"fixes\":[{\"file\":\"Strategy.java\",\"line\":1,\"col\":7,\"endCol\":15,\"from\":\"movEast\",\"to\":\"moveEast\"}],"
                    + "\"repaired\":[{\"name\":\"Strategy.java\",\"content\":\"drone.moveEast();\"}]", result.json());
        });
    }
}
