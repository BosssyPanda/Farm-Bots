package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.core.Diagnostic;
import farmbots.core.Status;
import farmbots.verify.AllowList;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.TreeSet;

/**
 * The Gate (M1 step 3) through PlayerCompiler: language rules, the symbol allowlist, feature gates and the
 * phase order. The corpus (CorpusTests) carries the acceptance cases; these tests pin the details: each
 * denial's rule, position and named symbol, and the IB-style Java that must keep compiling.
 */
final class GateTests {
    /** A typical beginner program (21 lines) for the Gate's cost. */
    static final String TYPICAL = String.join("\n",
            "int width = farm.width();",
            "int height = farm.height();",
            "int planted = 0;",
            "for (int y = 0; y < height; y++) {",
            "    for (int x = 0; x < width - 1; x++) {",
            "        Tile tile = drone.scan();",
            "        if (tile.crop() == Crop.NONE) {",
            "            drone.plant(Crop.WHEAT);",
            "            planted++;",
            "        } else if (tile.ripe()) {",
            "            drone.harvest();",
            "        }",
            "        drone.moveEast();",
            "    }",
            "    for (int x = 0; x < width - 1; x++) {",
            "        drone.moveWest();",
            "    }",
            "    if (y < height - 1) {",
            "        drone.moveSouth();",
            "    }",
            "}",
            "drone.watch(\"planted\", planted);",
            "");
    private static final int COST_RUNS = 10;
    private static final long NANOS_PER_MILLI = 1_000_000L;

    private GateTests() {
    }

    /** The body must be denied as not-allowed at line:col, naming the symbol. */
    static Diagnostic notAllowed(String body, String at, String symbol) {
        String[] position = at.split(":");
        Diagnostic first = Gates.denied(Gates.body(body), "not-allowed", Integer.parseInt(position[0]), Integer.parseInt(position[1]));
        check(first.message().contains(symbol), "the message names " + symbol + ": " + first.message());
        return first;
    }

    /** Each row: a strategy body, its first denial's line:col and the symbol the message names. */
    static void notAllowed(String[][] rows) {
        for (String[] row : rows) {
            notAllowed(row[0], row[1], row[2]);
        }
    }

    static List<String> codes(PlayerCompiler.Compilation compilation) {
        List<String> codes = new ArrayList<>();
        for (Diagnostic diagnostic : compilation.diagnostics()) {
            codes.add(diagnostic.code());
        }
        return codes;
    }

    static long median(long[] values) {
        long[] sorted = values.clone();
        Arrays.sort(sorted);
        return (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2;
    }

    static String millis(long nanos) {
        return String.format("%.1f ms", nanos / (double) NANOS_PER_MILLI);
    }

    static void register(TestKit kit) {
        languageRules(kit);
        allowlist(kit);
        features(kit);
        order(kit);
        cost(kit);
    }

    private static void languageRules(TestKit kit) {
        kit.test("gate: classes inside a method, anonymous classes and nested classes are denied, each by name (D5)", () -> {
            Gates.denied(Gates.body("class Helper {\n}\n"), "local-class", 1, 1);
            Gates.denied(Gates.body("Object spare = new Object() {\n};\n"), "anonymous-class", 1, 16);
            Gates.denied(Gates.files(Gates.strategy("", "    static class Inner {\n    }\n")), "nested-class", 4, 5);
            Gates.denied(Gates.files(Gates.strategy("", "    class Inner {\n    }\n")), "nested-class", 4, 5);
            Diagnostic constant = Gates.denied(Gates.files(Gates.strategy("", ""), new SourceFile("Mode.java", "public enum Mode {\n    FAST {\n    };\n}\n")),
                    "anonymous-class", 2, 10);
            equal("Mode.java", constant.file(), "file");
            check(constant.message().contains("Anonymous classes"), "the message names the feature: " + constant.message());
        });

        kit.test("gate: assert, synchronized and annotations other than @Override are denied; @Override passes", () -> {
            Gates.denied(Gates.body("assert drone.x() == 0;\n"), "assert", 1, 1);
            Gates.denied(Gates.body("synchronized (farm) {\n    drone.moveEast();\n}\n"), "synchronized", 1, 1);
            Gates.denied(Gates.files(new SourceFile("Strategy.java",
                    "public class Strategy {\n    public synchronized void run(Drone drone, Farm farm) {\n    }\n}\n")), "synchronized", 2, 5);
            Gates.denied(Gates.body("@SuppressWarnings(\"unused\")\nint spare = 0;\n"), "annotation", 1, 1);
            Diagnostic marker = Gates.denied(Gates.files(Gates.strategy("", ""), new SourceFile("Marker.java", "public @interface Marker {\n}\n")),
                    "annotation", 1, 1);
            equal("Marker.java", marker.file(), "file");
            Gates.passes(Gates.files(Gates.strategy("", "\n    @Override\n    public String toString() {\n        return \"Strategy\";\n    }\n")));
        });

        kit.test("gate: imports: farmbots.api.* and allowed classes by name pass; on-demand and static imports are denied", () -> {
            String run = "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n        drone.watch(\"max\", Math.max(1, 2));\n    }\n}\n";
            Gates.passes(Gates.files(new SourceFile("Strategy.java", "import farmbots.api.*;\nimport java.util.Arrays;\nimport java.lang.Math;\n" + run)));
            Gates.denied(Gates.files(new SourceFile("Strategy.java", "import java.util.*;\n" + run)), "import", 1, 1);
            Gates.denied(Gates.files(new SourceFile("Strategy.java", "import java.io.*;\n" + run)), "import", 1, 1);
            Diagnostic statics = Gates.denied(Gates.files(new SourceFile("Strategy.java", "import static java.lang.Math.max;\n" + run)), "import", 1, 1);
            check(statics.message().contains("Static imports"), "the message names the feature: " + statics.message());
            notAllowedFile("import java.util.Random;\n" + run, "1:8", "java.util.Random");
        });

        kit.test("gate: a strategy body may add methods to Strategy but no types; a full file holds one top-level type", () -> {
            Gates.passes(Gates.body("drone.watch(\"twice\", twice(2));\n}\n\nint twice(int n) {\n    return n * 2;\n"));
            Gates.denied(Gates.files(new SourceFile("Strategy.java", Gates.strategy("        drone.moveEast();\n", "").content() + "class Extra {\n}\n")),
                    "extra-type", 6, 1);
        });

        kit.test("gate: catch: Exception and its subclasses pass, per alternative; Throwable and Error subtrees are denied at the written type", () -> {
            Gates.passes(Gates.body("try {\n    drone.moveEast();\n} catch (IllegalStateException | ArithmeticException e) {\n    drone.moveWest();\n}\n"));
            Diagnostic error = Gates.denied(Gates.body("try {\n    drone.moveEast();\n} catch (RuntimeException | OutOfMemoryError e) {\n}\n"),
                    "catch-throwable", 3, 29);
            check(error.message().contains("OutOfMemoryError"), "the message names the caught type: " + error.message());
            String run = "        try {\n            drone.moveEast();\n        } catch (Oops e) {\n        }\n";
            Diagnostic own = Gates.denied(Gates.files(Gates.strategy(run, ""), new SourceFile("Oops.java", "public class Oops extends Error {\n}\n")),
                    "catch-throwable", 5, 18);
            equal("Strategy.java", own.file(), "file");
        });

        kit.test("gate: var is denied wherever a variable is declared with it", () -> {
            Gates.denied(Gates.body("for (var crop : Crop.values()) {\n    drone.plant(crop);\n}\n"), "var", 1, 6);
            Gates.denied(Gates.body("for (var i = 0; i < 3; i++) {\n    drone.moveEast();\n}\n"), "var", 1, 6);
            Gates.denied(Gates.body("try {\n    drone.moveEast();\n} catch (RuntimeException e) {\n    var copy = e;\n}\n"), "var", 4, 5);
        });

        kit.test("gate: a player method named hashCode is denied, in a class or an interface (A8)", () -> {
            Diagnostic declared = Gates.denied(Gates.files(Gates.strategy("", "\n    public int hashCode() {\n        return 7;\n    }\n")),
                    "hash-code", 5, 5);
            check(declared.message().contains("hashCode"), "the message names the method: " + declared.message());
            Diagnostic inInterface = Gates.denied(Gates.files(Gates.strategy("", ""),
                    new SourceFile("Hashed.java", "public interface Hashed {\n    int hashCode();\n}\n")), "hash-code", 2, 5);
            equal("Hashed.java", inInterface.file(), "file");
        });

        kit.test("gate: in a strategy body the nested-class and local-class messages name the body, never a file", () -> {
            Diagnostic local = Gates.denied(Gates.body("drone.moveEast();\nclass Counter {\n}\n"), "local-class", 2, 1);
            Diagnostic nested = Gates.denied(Gates.body("drone.moveEast();\n}\n\nclass Inner {\n}\n\nvoid spare() {\n"), "nested-class", 4, 1);
            for (Diagnostic d : List.of(local, nested)) {
                check(!d.message().contains("file") && !d.message().contains(".java"), "no file in a strategy body: " + d.message());
                check(d.message().contains("run(Drone drone, Farm farm)"), "names the body: " + d.message());
            }
            Diagnostic full = Gates.denied(Gates.files(Gates.strategy("", "    class Inner {\n    }\n")), "nested-class", 4, 5);
            check(full.message().contains("own file"), "with wrapper none the message points to a file: " + full.message());
        });

        kit.test("gate: try ... finally nests at most 4 deep; the 5th is denied before javac generates code", () -> {
            Gates.passes(Gates.body(nestedFinally(4)));
            Diagnostic fifth = Gates.denied(Gates.body(nestedFinally(5)), "nested-finally", 6, 1);
            check(fifth.message().contains("4"), "the message names the limit: " + fifth.message());
            equal(1, Gates.body(nestedFinally(9)).diagnostics().size(), "one finding for the outermost try past the limit");
            Gates.passes(Gates.body("int k = 0;\n" + "try {\n    k++;\n} finally {\n    k++;\n}\n".repeat(6)));
        });
    }

    /** A strategy body with `levels` try statements, each inside the previous one's finally block. */
    static String nestedFinally(int levels) {
        return "int k = 0;\n" + "try { k++; } finally {\n".repeat(levels) + "k++;\n" + "}\n".repeat(levels);
    }

    private static void notAllowedFile(String source, String at, String symbol) {
        String[] position = at.split(":");
        Diagnostic first = Gates.denied(Gates.files(new SourceFile("Strategy.java", source)), "not-allowed", Integer.parseInt(position[0]),
                Integer.parseInt(position[1]));
        check(first.message().contains(symbol), "the message names " + symbol + ": " + first.message());
    }

    private static void allowlist(TestKit kit) {
        kit.test("gate: System members other than out and err are denied, each by name (D8 included)", () -> notAllowed(new String[][] {
            {"Object a = System.in;", "1:12", "java.lang.System.in"},
            {"Object a = System.console();", "1:12", "java.lang.System.console"},
            {"String a = System.getProperty(\"farm\");", "1:12", "java.lang.System.getProperty"},
            {"String a = System.getenv(\"HOME\");", "1:12", "java.lang.System.getenv"},
            {"long a = System.currentTimeMillis();", "1:10", "java.lang.System.currentTimeMillis"},
            {"long a = System.nanoTime();", "1:10", "java.lang.System.nanoTime"},
            {"int a = System.identityHashCode(drone);", "1:9", "java.lang.System.identityHashCode"},
            {"System.gc();", "1:1", "java.lang.System.gc"},
            {"System.setOut(System.out);", "1:1", "java.lang.System.setOut"},
            {"String a = System.lineSeparator();", "1:12", "java.lang.System.lineSeparator"},
            {"int[] a = {1};\nint[] b = new int[1];\nSystem.arraycopy(a, 0, b, 0, 1);", "3:1", "java.lang.System.arraycopy"},
            {"System.exit(0);", "1:1", "java.lang.System.exit"},
        }));

        kit.test("gate: System.out and System.err allow print, println, printf and format; the rest of PrintStream is denied", () -> {
            Gates.passes(Gates.body("System.out.print(1);\nSystem.out.println(\"row\");\nSystem.out.printf(\"%d%n\", 3);\n"
                    + "System.err.format(\"%s%n\", \"note\");\nSystem.out.println();\n"));
            notAllowed(new String[][] {
                {"System.out.flush();", "1:1", "java.io.PrintStream.flush"},
                {"System.out.close();", "1:1", "java.io.PrintStream.close"},
                {"System.out.write(65);", "1:1", "java.io.PrintStream.write"},
                {"boolean a = System.out.checkError();", "1:13", "java.io.PrintStream.checkError"},
                {"java.io.PrintStream p = System.out;", "1:1", "java.io.PrintStream"},
                {"Object p = new java.io.PrintStream(System.out);", "1:12", "java.io.PrintStream"},
            });
        });

        kit.test("gate: Object's getClass, hashCode, notify and notifyAll are denied on any receiver; equals and toString pass", () -> {
            notAllowed(new String[][] {
                {"Object a = drone.getClass();", "1:12", "java.lang.Object.getClass"},
                {"int a = farm.hashCode();", "1:9", "java.lang.Object.hashCode"},
                {"farm.notify();", "1:1", "java.lang.Object.notify"},
                {"farm.notifyAll();", "1:1", "java.lang.Object.notifyAll"},
            });
            Gates.passes(Gates.body("boolean same = drone.equals(farm);\nString text = farm.toString();\nString crop = Crop.WHEAT.toString();\n"));
        });

        kit.test("gate: an array's length and clone() pass; the Object methods it inherits are checked like any other", () -> {
            Gates.passes(Gates.body("int[] cells = new int[2];\nint n = cells.length;\nint[] copy = cells.clone();\nboolean same = cells.equals(copy);\n"));
            notAllowed(new String[][] {
                {"int[] cells = new int[2];\nObject type = cells.getClass();", "2:15", "java.lang.Object.getClass"},
                {"int[] cells = new int[2];\nint h = cells.hashCode();", "2:9", "java.lang.Object.hashCode"},
                {"int[][] grid = new int[2][2];\ngrid[0].notify();", "2:1", "java.lang.Object.notify"},
            });
        });

        kit.test("gate: hashCode is denied on Integer, Objects and Arrays too (A8)", () -> notAllowed(new String[][] {
            {"int a = Integer.hashCode(3);", "1:9", "java.lang.Integer.hashCode"},
            {"Integer boxed = 7;\nint a = boxed.hashCode();", "2:9", "java.lang.Integer.hashCode"},
            {"int a = java.util.Objects.hash(1, 2);", "1:9", "java.util.Objects.hash"},
            {"int a = java.util.Objects.hashCode(drone);", "1:9", "java.util.Objects.hashCode"},
            {"int a = java.util.Arrays.hashCode(new int[1]);", "1:9", "java.util.Arrays.hashCode"},
        }));

        kit.test("gate: randomness, streams and Comparator are denied", () -> notAllowed(new String[][] {
            {"double a = Math.random();", "1:12", "java.lang.Math.random"},
            {"java.util.Random r = new java.util.Random();", "1:1", "java.util.Random"},
            {"java.util.List<Integer> l = null;\njava.util.Collections.shuffle(l);", "2:1", "java.util.Collections.shuffle"},
            {"Object s = \"abc\".chars();", "1:12", "java.lang.String.chars"},
            {"Object s = \"a\\nb\".lines();", "1:12", "java.lang.String.lines"},
            {"Object s = java.util.Arrays.stream(new int[1]);", "1:12", "java.util.Arrays.stream"},
            {"Object c = java.util.Comparator.naturalOrder();", "1:12", "java.util.Comparator"},
        }));

        kit.test("gate: class literals are denied, the player's own types included", () -> {
            notAllowed("Object t = Strategy.class;", "1:12", "Strategy.class");
            notAllowed("Object t = int.class;", "1:12", "int.class");
        });

        kit.test("gate: a denied constructor is reported at new, and its arguments are still checked", () -> {
            PlayerCompiler.Compilation compilation = Gates.body("Object r = new java.util.Random(System.nanoTime());\n");
            Diagnostic first = Gates.denied(compilation, "not-allowed", 1, 12);
            check(first.message().contains("new java.util.Random"), "the constructor: " + first.message());
            equal(2, compilation.diagnostics().size(), "diagnostics: " + compilation.diagnostics());
            Diagnostic argument = compilation.diagnostics().get(1);
            equal("1:33", argument.line() + ":" + argument.col(), "the argument's position");
            check(argument.message().contains("java.lang.System.nanoTime"), "the argument: " + argument.message());
        });

        kit.test("gate: a denied qualified call is one finding that spans the call's target", () -> {
            PlayerCompiler.Compilation compilation = Gates.body("java.lang.Runtime.getRuntime().halt(0);\n");
            Diagnostic only = Gates.denied(compilation, "not-allowed", 1, 1);
            equal(1, compilation.diagnostics().size(), "diagnostics: " + compilation.diagnostics());
            equal("1:36", only.endLine() + ":" + only.endCol(), "end");
            check(only.message().contains("java.lang.Runtime.halt"), "message: " + only.message());
        });

        kit.test("gate: at most 50 findings, sorted by file in request order and then by position", () -> {
            PlayerCompiler.Compilation many = Gates.body("System.gc();\n".repeat(60));
            equal(50, many.diagnostics().size(), "capped");
            equal(1, many.diagnostics().get(0).line(), "first line");
            equal(50, many.diagnostics().get(49).line(), "last line");
            PlayerCompiler.Compilation twoFiles = Gates.files(
                    new SourceFile("Helper.java", "public class Helper {\n    public void go() {\n        System.gc();\n    }\n}\n"),
                    Gates.strategy("        System.gc();\n", ""));
            Gates.denied(twoFiles, "not-allowed", 3, 9);
            equal(List.of("Helper.java", "Strategy.java"), List.of(twoFiles.diagnostics().get(0).file(), twoFiles.diagnostics().get(1).file()),
                    "files in request order");
        });

        kit.test("gate: IB-style Java in several files passes: interfaces, abstract classes, enums, generics, casts, exceptions", () -> {
            Gates.passes(Gates.files(new SourceFile("Strategy.java", String.join("\n",
                    "public class Strategy {",
                    "    private static final int LIMIT = 3;",
                    "    private final Planner planner = new RowPlanner(LIMIT);",
                    "    private int planted;",
                    "",
                    "    public void run(Drone drone, Farm farm) {",
                    "        int[] plan = planner.plan(farm.width());",
                    "        for (int x = 0; x < plan.length; x++) {",
                    "            Mode mode = Mode.valueOf(plan[x] > 0 ? \"SOW\" : \"WAIT\");",
                    "            switch (mode) {",
                    "                case SOW:",
                    "                    drone.plant(Crop.WHEAT);",
                    "                    planted++;",
                    "                    break;",
                    "                default:",
                    "                    break;",
                    "            }",
                    "            if (x < plan.length - 1) {",
                    "                drone.moveEast();",
                    "            }",
                    "        }",
                    "        StringBuilder report = new StringBuilder(\"planted \");",
                    "        report.append(planted).append(\" of \").append(plan.length);",
                    "        String text = report.toString().toUpperCase();",
                    "        double share = (double) planted / Math.max(1, plan.length);",
                    "        Object boxed = Integer.valueOf(planted);",
                    "        if (boxed instanceof Integer) {",
                    "            int back = (Integer) boxed;",
                    "            drone.watch(\"back\", back);",
                    "        }",
                    "        try {",
                    "            check(planted);",
                    "        } catch (FarmException e) {",
                    "            System.out.println(e.getMessage());",
                    "        }",
                    "        drone.watch(\"report\", text + \" \" + String.format(\"%.2f\", share) + \" \" + larger(\"wheat\", \"corn\") + \" \"",
                    "                + Mode.SOW.ordinal() + \" \" + Character.isDigit(text.charAt(0)) + \" \" + Integer.parseInt(\"12\") + \" \" + text.length());",
                    "    }",
                    "",
                    "    private void check(int count) throws FarmException {",
                    "        if (count < 0) {",
                    "            throw new FarmException(\"negative count \" + count);",
                    "        }",
                    "    }",
                    "",
                    "    private static <T extends Comparable<T>> T larger(T a, T b) {",
                    "        return a.compareTo(b) >= 0 ? a : b;",
                    "    }",
                    "}",
                    "")),
                    new SourceFile("Planner.java", "public interface Planner {\n    int[] plan(int width);\n}\n"),
                    new SourceFile("BasePlanner.java", "public abstract class BasePlanner {\n    private final int limit;\n\n"
                            + "    protected BasePlanner(int limit) {\n        if (limit < 0) {\n            throw new IllegalArgumentException(\"limit \" + limit);\n"
                            + "        }\n        this.limit = limit;\n    }\n\n    protected int limit() {\n        return limit;\n    }\n}\n"),
                    new SourceFile("RowPlanner.java", "public class RowPlanner extends BasePlanner implements Planner {\n"
                            + "    public RowPlanner(int limit) {\n        super(limit);\n    }\n\n    public int[] plan(int width) {\n"
                            + "        int[] plan = new int[width];\n        for (int i = 0; i < plan.length && i < limit(); i++) {\n"
                            + "            plan[i] = 1;\n        }\n        return plan;\n    }\n}\n"),
                    new SourceFile("Mode.java", "public enum Mode {\n    SOW, WAIT\n}\n"),
                    new SourceFile("FarmException.java", "public class FarmException extends Exception {\n"
                            + "    public FarmException(String message) {\n        super(message);\n    }\n}\n")));
        });
    }

    private static void features(TestKit kit) {
        Map<String, FeatureSet.Unlock> registry = Map.of(
                "java.arraylist", new FeatureSet.Unlock("market-1", "Stock the Stall", "Market Town"),
                "java.hashmap", new FeatureSet.Unlock("harbor-2", "Count the Crates", "Harbor"));

        kit.test("gate: a feature gate locks members too: List.size() through Arrays.asList(...) until java.arraylist unlocks", () -> {
            String viaMember = "int n = java.util.Arrays.asList(1, 2).size();\n";
            Diagnostic locked = Gates.denied(Gates.body(Gates.unlocking(registry, Set.of()), viaMember), "feature-locked", 1, 9);
            equal("java.arraylist", locked.feature(), "feature");
            equal("market-1", locked.unlockedBy(), "unlockedBy");
            // Q8 (fix round 1): the message names the unlocking objective by its title; the id stays in unlockedBy.
            equal("List unlocks at Market Town, in the objective \"Stock the Stall\".", locked.message(), "message");
            Gates.passes(Gates.body(Gates.unlocking(registry, Set.of("java.arraylist")), viaMember));
            Diagnostic unknown = Gates.denied(Gates.body(Gates.unlocking(Map.of(), Set.of()), viaMember), "feature-locked", 1, 9);
            equal(null, unknown.unlockedBy(), "no registry entry, no unlocking objective");
            check(unknown.message().contains("java.arraylist"), "names the feature: " + unknown.message());
        });

        kit.test("gate: HashMap and Map.Entry stay locked until java.hashmap unlocks; iterating entrySet() is iterating a Set", () -> {
            String entries = "java.util.HashMap<String, Integer> counts = new java.util.HashMap<String, Integer>();\ncounts.put(\"wheat\", 2);\n"
                    + "for (java.util.Map.Entry<String, Integer> e : counts.entrySet()) {\n    drone.watch(e.getKey(), e.getValue());\n}\n";
            Diagnostic locked = Gates.denied(Gates.body(Gates.unlocking(registry, Set.of()), entries), "feature-locked", 1, 1);
            equal("harbor-2", locked.unlockedBy(), "unlockedBy");
            // The Gate stays strict (review outcome (b)): content orders unlocks so this never surprises a player.
            Diagnostic set = Gates.denied(Gates.body(Gates.unlocking(registry, Set.of("java.hashmap")), entries), "feature-locked", 3, 47);
            equal("java.hashset", set.feature(), "feature");
            Gates.passes(Gates.body(Gates.unlocking(registry, Set.of("java.hashmap", "java.hashset")), entries));
        });

        kit.test("gate: try-with-resources counts as close() on the resource's type, so try (System.out) is denied", () -> {
            notAllowed("try (System.out) {\n    System.out.println(\"inside\");\n}\n", "1:6", "java.io.PrintStream.close");
        });

        kit.test("gate: an enhanced for over a collection is a use of iterator() and needs the feature of the type it iterates", () -> {
            String overList = "int total = 0;\nfor (Integer value : java.util.Arrays.asList(3, 1, 2)) {\n    total += value;\n}\n";
            Diagnostic list = Gates.denied(Gates.body(Gates.unlocking(registry, Set.of()), overList), "feature-locked", 2, 22);
            equal("java.arraylist", list.feature(), "feature");
            Gates.passes(Gates.body(Gates.unlocking(registry, Set.of("java.arraylist")), overList));
            String overKeys = "java.util.HashMap<String, Integer> counts = new java.util.HashMap<String, Integer>();\n"
                    + "for (String key : counts.keySet()) {\n    drone.watch(key, counts.get(key));\n}\n";
            Diagnostic keys = Gates.denied(Gates.body(Gates.unlocking(registry, Set.of("java.hashmap")), overKeys), "feature-locked", 2, 19);
            equal("java.hashset", keys.feature(), "iterating keySet() is iterating a Set");
            Gates.passes(Gates.body(Gates.unlocking(registry, Set.of("java.hashmap", "java.hashset")), overKeys));
            Gates.passes(Gates.body("int[] cells = {1, 2};\nfor (int cell : cells) {\n    drone.watch(\"cell\", cell);\n}\n"));
        });

        kit.test("gate: Arrays.asList and the List-taking Collections members need java.arraylist; max, min and frequency do not", () -> {
            Gate locked = Gates.unlocking(registry, Set.of());
            Diagnostic asList = Gates.denied(Gates.body(locked, "Object view = java.util.Arrays.asList(1, 2);\n"), "feature-locked", 1, 15);
            check(asList.message().startsWith("Arrays.asList unlocks at Market Town"), "names the member: " + asList.message());
            String[][] members = {
                {"java.util.Collections.sort(java.util.Arrays.asList(5, 3));", "1:1", "Collections.sort"},
                {"java.util.Collections.reverse(java.util.Arrays.asList(1, 2));", "1:1", "Collections.reverse"},
                {"java.util.Collections.swap(java.util.Arrays.asList(1, 2), 0, 1);", "1:1", "Collections.swap"},
                {"int i = java.util.Collections.binarySearch(java.util.Arrays.asList(1, 2), 1);", "1:9", "Collections.binarySearch"},
                {"java.util.Collections.fill(java.util.Arrays.asList(1, 2), 3);", "1:1", "Collections.fill"},
                {"Object copies = java.util.Collections.nCopies(2, \"a\");", "1:17", "Collections.nCopies"},
            };
            for (String[] row : members) {
                String[] at = row[1].split(":");
                Diagnostic d = Gates.denied(Gates.body(locked, row[0] + "\n"), "feature-locked", Integer.parseInt(at[0]), Integer.parseInt(at[1]));
                check(d.message().startsWith(row[2] + " unlocks at Market Town"), "names " + row[2] + ": " + d.message());
            }
            Gates.passes(Gates.body(Gates.unlocking(registry, Set.of("java.hashmap")),
                    "java.util.HashMap<String, Integer> counts = new java.util.HashMap<String, Integer>();\ncounts.put(\"a\", 1);\n"
                            + "int most = java.util.Collections.max(counts.values());\nint least = java.util.Collections.min(counts.values());\n"
                            + "int ones = java.util.Collections.frequency(counts.values(), 1);\n"));
        });

        kit.test("gate: one feature-locked finding per position and feature", () -> {
            PlayerCompiler.Compilation compilation = Gates.body(Gates.unlocking(registry, Set.of()), "int n = java.util.Arrays.asList(1, 2).size();\n");
            Gates.denied(compilation, "feature-locked", 1, 9);
            equal(1, compilation.diagnostics().size(), "diagnostics: " + compilation.diagnostics());
        });

        kit.test("gate: the constructor refuses registry and unlocked ids the allowlist never names", () -> {
            IllegalArgumentException registered = thrown(IllegalArgumentException.class, () -> new Gate(AllowList.STANDARD,
                    FeatureSet.of(Map.of("java.arraylists", new FeatureSet.Unlock("market-1", "Stock the Stall", "Market Town")), Set.of()), List.of()));
            check(registered.getMessage().contains("java.arraylists"), "names the id: " + registered.getMessage());
            IllegalArgumentException unlocked = thrown(IllegalArgumentException.class,
                    () -> new Gate(AllowList.STANDARD, FeatureSet.of(Map.of(), Set.of("java.treemap")), List.of()));
            check(unlocked.getMessage().contains("java.treemap"), "names the id: " + unlocked.getMessage());
            Gates.passes(Gates.body(new Gate(AllowList.STANDARD, FeatureSet.of(registry, Set.of("java.hashset")), List.of()), "drone.moveEast();\n"));
        });

        autoImports(kit, registry);

        kit.test("feature set: lookups, defensive copies and null checks", () -> {
            Map<String, FeatureSet.Unlock> source = new HashMap<>();
            source.put("java.arraylist", new FeatureSet.Unlock("market-1", "Stock the Stall", "Market Town"));
            Set<String> unlocked = new HashSet<>(Set.of("java.hashmap"));
            FeatureSet set = FeatureSet.of(source, unlocked);
            source.clear();
            unlocked.clear();
            check(set.isUnlocked("java.hashmap"), "unlocked");
            check(!set.isUnlocked("java.arraylist"), "locked");
            equal(Optional.of(new FeatureSet.Unlock("market-1", "Stock the Stall", "Market Town")), set.unlock("java.arraylist"), "unlock");
            equal(Optional.empty(), set.unlock("java.hashset"), "no unlock");
            thrown(NullPointerException.class, () -> FeatureSet.of(null, Set.of()));
            thrown(NullPointerException.class, () -> FeatureSet.of(Map.of(), null));
            thrown(NullPointerException.class, () -> new FeatureSet.Unlock(null, "Count the Crates", "Harbor"));
            thrown(NullPointerException.class, () -> new FeatureSet.Unlock("harbor-2", null, "Harbor"));
            thrown(NullPointerException.class, () -> new FeatureSet.Unlock("harbor-2", "Count the Crates", null));
        });
    }

    /** Item F (user ruling 2026-12-07): a strategy body's line-1 prefix imports the java.util types the game teaches. */
    private static void autoImports(TestKit kit, Map<String, FeatureSet.Unlock> registry) {
        kit.test("gate: a strategy body auto-imports java.util: a locked ArrayList gets the feature lock at its line and column", () -> {
            String body = "drone.moveEast();\nArrayList<Integer> rows = new ArrayList<>();\nrows.add(1);\n";
            Diagnostic locked = Gates.denied(Gates.body(Gates.unlocking(registry, Set.of()), body), "feature-locked", 2, 1);
            equal("ArrayList unlocks at Market Town, in the objective \"Stock the Stall\".", locked.message(), "message");
            Gates.passes(Gates.body(Gates.unlocking(registry, Set.of("java.arraylist")), body));
        });

        kit.test("gate: with the longer prefix, columns on line 1 and later lines still map exactly", () -> {
            PlayerCompiler.Compilation compilation = Gates.body(Gates.unlocking(Map.of(), Set.of()),
                    "HashMap<String, Integer> m = null;\n  HashSet<Integer> s = null;\nint n = List.of(1).size();\n");
            Gates.denied(compilation, "feature-locked", 1, 1);
            List<String> found = new ArrayList<>();
            for (Diagnostic d : compilation.diagnostics()) {
                found.add(d.code() + " " + d.line() + ":" + d.col() + " " + d.feature());
            }
            equal(List.of("feature-locked 1:1 java.hashmap", "feature-locked 2:3 java.hashset", "feature-locked 3:9 java.arraylist"), found,
                    "diagnostics");
        });

        kit.test("gate: no farmbots.api type shares a simple name with an auto-imported java.util type", () -> {
            Set<String> imported = new TreeSet<>();
            for (AllowList.TypeRule rule : AllowList.STANDARD.rules()) {
                String name = rule.type().startsWith(JAVA_UTIL) ? rule.type().substring(JAVA_UTIL.length()) : "";
                if (rule.nameable() && !name.isEmpty() && name.indexOf('.') < 0) {
                    imported.add(name);
                }
            }
            check(imported.containsAll(List.of("ArrayList", "HashMap", "HashSet", "List", "Map", "Set")), "auto-imported: " + imported);
            Set<String> wrapperImports = new TreeSet<>();
            for (String type : AllowList.STANDARD.javaUtilImports()) {
                wrapperImports.add(type.substring(JAVA_UTIL.length()));
            }
            equal(imported, wrapperImports, "the strategy-body wrapper imports exactly these");
            Set<String> shared = new TreeSet<>();
            for (String engineClass : EngineRulesTests.engineClassNames()) {
                String simple = engineClass.substring(engineClass.lastIndexOf('.') + 1);
                if (engineClass.startsWith("farmbots.api.") && simple.indexOf('$') < 0 && imported.contains(simple)) {
                    shared.add(simple);
                }
            }
            // A single-type import would silently shadow a farmbots.api type of the same name.
            equal(Set.of(), shared, "farmbots.api types an auto-import would shadow");
        });
    }

    private static final String JAVA_UTIL = "java.util.";

    private static void order(TestKit kit) {
        kit.test("gate: the phases run in order and stop at the first that finds something", () -> {
            equal(List.of("var"), codes(Gates.body("System.exit(0);\nfor (var v : new int[] {1}) {\n}\n")), "language rules first");
            equal(List.of("not-allowed"), codes(Gates.body("java.util.ArrayList<String> names = null;\nSystem.exit(0);\n")),
                    "the allowlist before feature gates");
            equal(List.of("feature-locked"), codes(Gates.body(Gates.withRules(StructureRules.requiresNestedLoop()),
                    "java.util.ArrayList<String> names = null;\n")), "feature gates before structure rules");
            equal(List.of("requires-nested-loop", "requires-method"), codes(Gates.body(Gates.withRules(StructureRules.requiresNestedLoop(),
                    StructureRules.requiresMethod("helper")), "drone.moveEast();\n")), "structure rules last, in rule order");
        });
    }

    private static void cost(TestKit kit) {
        kit.test("gate: cost on a typical 21-line program: median of 10 compiles with the Gate, and the Gate's share", () -> {
            PlayerCompiler compiler = new PlayerCompiler();
            List<SourceFile> files = List.of(new SourceFile(Wrapper.STRATEGY_FILE, TYPICAL));
            long started = System.nanoTime();
            PlayerCompiler.Compilation first = compiler.compile(Wrapper.STRATEGY_BODY, files, Gates.STANDARD);
            long firstNanos = System.nanoTime() - started;
            Gates.passes(first);
            long[] totals = new long[COST_RUNS];
            long[] gates = new long[COST_RUNS];
            for (int i = 0; i < COST_RUNS; i++) {
                long start = System.nanoTime();
                PlayerCompiler.Compilation compilation = compiler.compile(Wrapper.STRATEGY_BODY, files, Gates.STANDARD);
                totals[i] = System.nanoTime() - start;
                gates[i] = compilation.gateNanos();
                equal(Status.OK, compilation.status(), "status");
                check(compilation.gateNanos() > 0 && compilation.gateNanos() < totals[i], "the Gate's time is part of the compile: " + compilation.gateNanos());
            }
            long total = median(totals);
            long gate = median(gates);
            System.out.println("  gate cost: first compile in this test " + millis(firstNanos) + " (Gate " + millis(first.gateNanos())
                    + "); median of " + COST_RUNS + ": compile with the Gate " + millis(total) + ", Gate alone " + millis(gate)
                    + ", compile without the Gate " + millis(total - gate) + "; 1-min load "
                    + String.format("%.1f", ManagementFactory.getOperatingSystemMXBean().getSystemLoadAverage()) + " on "
                    + Runtime.getRuntime().availableProcessors() + " cores");
        });
    }
}
