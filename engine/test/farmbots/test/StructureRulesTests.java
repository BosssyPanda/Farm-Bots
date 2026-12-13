package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.core.Diagnostic;
import farmbots.verify.AllowList;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.SourceFile;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * StructureRules, the Gate's last phase: requiresMethod (declared and called), requiresRecursion (direct
 * or through other player methods, D7), requiresNestedLoop (in one method) and forbidsSymbol.
 */
final class StructureRulesTests {
    private static final String COUNT_RIPE = "\n    private int countRipe(Farm farm) {\n        return 0;\n    }\n";

    private StructureRulesTests() {
    }

    static Gate rules(StructureRules.Rule... rules) {
        return Gates.withRules(rules);
    }

    static void register(TestKit kit) {
        requiresMethod(kit);
        requiresRecursion(kit);
        requiresNestedLoop(kit);
        reachability(kit);
        forbidsSymbol(kit);
        factories(kit);
    }

    /** Review outcome: the structure facts count only code reachable from the roots (run, and what the code it reaches uses). */
    private static void reachability(TestKit kit) {
        String sumTo = "\n    private int sumTo(int n) {\n        if (n <= 0) {\n            return 0;\n        }\n        return n + sumTo(n - 1);\n    }\n";
        String sweep = "\n    private void sweep(Drone drone) {\n        for (int y = 0; y < 2; y++) {\n            for (int x = 0; x < 2; x++) {\n"
                + "                drone.scan();\n            }\n        }\n    }\n";

        kit.test("structure: code that run never reaches counts for nothing: uncalled recursion, nested loops or callers", () -> {
            Diagnostic recursion = Gates.denied(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), Gates.strategy("        drone.moveEast();\n", sumTo)),
                    "requires-recursion", 6, 5);
            check(recursion.message().contains("sumTo"), "names the method: " + recursion.message());
            Gates.denied(Gates.files(rules(StructureRules.requiresNestedLoop()), Gates.strategy("        drone.moveEast();\n", sweep)),
                    "requires-nested-loop", 0, 0);
            SourceFile callerUncalled = Gates.strategy("        drone.moveEast();\n",
                    "\n    private int helper(int n) {\n        return n * 2;\n    }\n\n    private int caller() {\n        return helper(3);\n    }\n");
            Diagnostic method = Gates.denied(Gates.files(rules(StructureRules.requiresMethod("helper")), callerUncalled), "requires-method", 6, 5);
            check(method.message().contains("never called"), "message: " + method.message());
            SourceFile evenOdd = Gates.strategy("        drone.moveEast();\n", "\n    private boolean isEven(int n) {\n        return n == 0 || isOdd(n - 1);\n    }\n\n"
                    + "    private boolean isOdd(int n) {\n        return n != 0 && isEven(n - 1);\n    }\n");
            Gates.denied(Gates.files(rules(StructureRules.requiresMethod("isEven")), evenOdd), "requires-method", 6, 5);
            Gates.denied(Gates.files(rules(StructureRules.requiresRecursion("isEven")), evenOdd), "requires-recursion", 6, 5);
        });

        kit.test("structure: constructors, field initializers and static initializers of the classes run uses are reachable", () -> {
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), Gates.strategy("        drone.watch(\"total\", Table.TOTAL);\n", ""),
                    new SourceFile("Table.java", "public class Table {\n    public static final int TOTAL = sumTo(4);\n\n    private static int sumTo(int n) {\n"
                            + "        return n <= 0 ? 0 : n + sumTo(n - 1);\n    }\n}\n")));
            Gates.passes(Gates.files(rules(StructureRules.requiresNestedLoop()), Gates.strategy("        drone.watch(\"cells\", new Grid().count());\n", ""),
                    new SourceFile("Grid.java", "public class Grid {\n    private int count;\n\n    public Grid() {\n        for (int y = 0; y < 2; y++) {\n"
                            + "            for (int x = 0; x < 2; x++) {\n                count++;\n            }\n        }\n    }\n\n"
                            + "    public int count() {\n        return count;\n    }\n}\n")));
            Gates.passes(Gates.files(rules(StructureRules.requiresMethod("fill")), Gates.strategy("        drone.watch(\"size\", new Plot().size());\n", ""),
                    new SourceFile("Plot.java", "public class Plot {\n    private final int[] cells = fill(3);\n\n    private static int[] fill(int n) {\n"
                            + "        return new int[n];\n    }\n\n    public int size() {\n        return cells.length;\n    }\n}\n")));
            Gates.passes(Gates.files(rules(StructureRules.requiresNestedLoop()), Gates.strategy("        drone.moveEast();\n", "\n    private final int[][] grid = build();\n\n"
                    + "    private static int[][] build() {\n        int[][] grid = new int[2][2];\n        for (int y = 0; y < 2; y++) {\n"
                    + "            for (int x = 0; x < 2; x++) {\n                grid[y][x] = x + y;\n            }\n        }\n        return grid;\n    }\n")));
        });

        kit.test("structure: the roots decide what counts: a Gate given another entry point counts the code that one reaches", () -> {
            SourceFile strategy = Gates.strategy("        drone.moveEast();\n", "\n    public void harvestAll(Drone drone) {\n        sweep(drone);\n    }\n" + sweep);
            Gate runOnly = new Gate(AllowList.STANDARD, Gates.NOTHING_UNLOCKED, List.of(StructureRules.requiresNestedLoop()));
            Gates.denied(Gates.files(runOnly, strategy), "requires-nested-loop", 0, 0);
            Gate harness = new Gate(AllowList.STANDARD, Gates.NOTHING_UNLOCKED, List.of(StructureRules.requiresNestedLoop()),
                    List.of(StructureRules.RUN, new StructureRules.Root("Strategy", "harvestAll", List.of("Drone"))));
            Gates.passes(Gates.files(harness, strategy));
            Gate wrongOverload = new Gate(AllowList.STANDARD, Gates.NOTHING_UNLOCKED, List.of(StructureRules.requiresNestedLoop()),
                    List.of(new StructureRules.Root("Strategy", "harvestAll", List.of("Farm"))));
            Gates.denied(Gates.files(wrongOverload, strategy), "requires-nested-loop", 0, 0);
            equal(new StructureRules.Root("Strategy", "run", List.of("Drone", "Farm")), StructureRules.RUN, "the run entry point");
            thrown(IllegalArgumentException.class, () -> new StructureRules.Root("1Strategy", "run", List.of()));
            thrown(IllegalArgumentException.class, () -> new StructureRules.Root("Strategy", "run", List.of("Drone farm")));
            thrown(NullPointerException.class, () -> new StructureRules.Root("Strategy", null, List.of()));
            List<String> params = new ArrayList<>(List.of("Drone"));
            StructureRules.Root root = new StructureRules.Root("Strategy", "harvestAll", params);
            params.clear();
            equal(List.of("Drone"), root.params(), "params copied");
        });

        kit.test("structure: a branch that never runs still counts as reachable (a documented limit; runtime checks close it)", () -> {
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), Gates.strategy("        drone.watch(\"sum\", sumTo(-1));\n",
                    "\n    private int sumTo(int n) {\n        if (n < 0) {\n            return 0;\n        }\n        if (n > 1000000) {\n"
                            + "            return sumTo(n - 1);\n        }\n        return n * (n + 1) / 2;\n    }\n")));
            Gates.passes(Gates.files(rules(StructureRules.requiresNestedLoop()), Gates.strategy("        if (farm.width() < 0) {\n            sweep(drone);\n        }\n",
                    sweep)));
        });
    }

    private static void requiresMethod(TestKit kit) {
        kit.test("structure: requiresMethod passes when the method is declared and called, by name or by signature", () -> {
            SourceFile strategy = Gates.strategy("        drone.watch(\"ripe\", countRipe(farm));\n", COUNT_RIPE);
            Gates.passes(Gates.files(rules(StructureRules.requiresMethod("countRipe")), strategy));
            Gates.passes(Gates.files(rules(StructureRules.requiresMethod("countRipe", List.of("Farm"), "int")), strategy));
            Gates.passes(Gates.files(rules(StructureRules.requiresMethod("countRipe", List.of("farmbots.api.Farm"), "int")), strategy));
            Diagnostic other = Gates.denied(Gates.files(rules(StructureRules.requiresMethod("countRipe", List.of("Drone"), "int")), strategy),
                    "requires-method", 0, 0);
            check(other.message().contains("countRipe(Drone)") && other.message().contains("int"), "names the signature: " + other.message());
            Gates.denied(Gates.files(rules(StructureRules.requiresMethod("countRipe", List.of("Farm"), "boolean")), strategy), "requires-method", 0, 0);
            Diagnostic missing = Gates.denied(Gates.body(rules(StructureRules.requiresMethod("countRipe")), "drone.moveEast();\n"), "requires-method", 0, 0);
            check(missing.message().contains("countRipe"), "names the method: " + missing.message());
        });

        kit.test("structure: requiresMethod: a method called only from its own body is not called; a call from another class is", () -> {
            SourceFile selfOnly = Gates.strategy("        drone.moveEast();\n",
                    "\n    private int countdown(int n) {\n        return n <= 0 ? 0 : countdown(n - 1);\n    }\n");
            Diagnostic d = Gates.denied(Gates.files(rules(StructureRules.requiresMethod("countdown")), selfOnly), "requires-method", 6, 5);
            check(d.message().contains("never called"), "message: " + d.message());
            Gates.passes(Gates.files(rules(StructureRules.requiresMethod("total")), Gates.strategy("        drone.watch(\"total\", new Helper().total(3));\n", ""),
                    new SourceFile("Helper.java", "public class Helper {\n    public int total(int n) {\n        return n * 2;\n    }\n}\n")));
        });

        kit.test("structure: requiresMethod with a signature looks at that overload only", () -> {
            SourceFile overloads = Gates.strategy("        drone.watch(\"ripe\", countRipe(farm, 2));\n",
                    COUNT_RIPE + "\n    private int countRipe(Farm farm, int limit) {\n        return limit;\n    }\n");
            Gates.passes(Gates.files(rules(StructureRules.requiresMethod("countRipe")), overloads));
            Gates.denied(Gates.files(rules(StructureRules.requiresMethod("countRipe", List.of("Farm"), "int")), overloads), "requires-method", 6, 5);
        });
    }

    private static String[] gradedSpec(String[][] graded, String objective) {
        for (String[] spec : graded) {
            if (spec[0].equals(objective)) {
                return spec;
            }
        }
        throw new IllegalStateException("no graded method for " + objective);
    }

    /** The objective's harness method rule plus requiresRecursion on it: what another lane will add to the Hedge Maze specs. */
    private static Gate hedgeMazeGate(String[] spec) {
        List<String> params = new ArrayList<>(List.of(spec[2].split(",")));
        List<StructureRules.Rule> hedge = List.of(StructureRules.requiresMethod(spec[1], params, "int", StructureRules.Caller.HARNESS),
                StructureRules.requiresRecursion(spec[1]));
        return new Gate(AllowList.STANDARD, Gates.NOTHING_UNLOCKED, hedge, StructureRules.harnessRoots(hedge));
    }

    private static String hedgeMaze(String objective, String folder) {
        Path file = ContentTests.contentRoot().resolve("islands").resolve("hedge-maze").resolve("objectives").resolve(objective).resolve(folder)
                .resolve("Strategy.java");
        try {
            return Files.readString(file, StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new IllegalStateException("cannot read " + file, e);
        }
    }

    private static void requiresRecursion(TestKit kit) {
        kit.test("structure: requiresRecursion: direct and indirect recursion pass (D7); a missing method is named", () -> {
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), Gates.strategy("        drone.watch(\"sum\", sumTo(4));\n",
                    "\n    private int sumTo(int n) {\n        if (n <= 0) {\n            return 0;\n        }\n        return n + sumTo(n - 1);\n    }\n")));
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("isEven")), Gates.strategy("        drone.watch(\"even\", isEven(4));\n",
                    "\n    private boolean isEven(int n) {\n        return n == 0 || isOdd(n - 1);\n    }\n\n"
                            + "    private boolean isOdd(int n) {\n        return n != 0 && isEven(n - 1);\n    }\n")));
            Diagnostic missing = Gates.denied(Gates.body(rules(StructureRules.requiresRecursion("sumTo")), "drone.moveEast();\n"), "requires-recursion", 0, 0);
            check(missing.message().contains("sumTo"), "names the method: " + missing.message());
        });

        kit.test("structure: requiresRecursion: a wrapper that calls a recursive helper passes; a helper cycle the method never reaches does not", () -> {
            SourceFile wrapper = Gates.strategy("        drone.watch(\"sum\", sumTo(4));\n",
                    "\n    private int sumTo(int n) {\n        return helper(n);\n    }\n\n"
                            + "    private int helper(int n) {\n        return n <= 0 ? 0 : n + helper(n - 1);\n    }\n");
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), wrapper));
            SourceFile apart = Gates.strategy("        drone.watch(\"sum\", sumTo(4));\n        drone.watch(\"other\", helper(4));\n",
                    "\n    private int sumTo(int n) {\n        return n * 2;\n    }\n\n"
                            + "    private int helper(int n) {\n        return n <= 0 ? 0 : n + helper(n - 1);\n    }\n");
            Diagnostic refused = Gates.denied(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), apart), "requires-recursion", 7, 5);
            check(refused.message().contains("must be recursive"), "message: " + refused.message());
            SourceFile loop = Gates.strategy("        drone.watch(\"sum\", sumTo(4));\n",
                    "\n    private int sumTo(int n) {\n        int total = 0;\n        for (int i = 1; i <= n; i++) {\n            total += i;\n        }\n"
                            + "        return total;\n    }\n");
            Gates.denied(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), loop), "requires-recursion", 6, 5);
        });

        kit.test("structure: requiresRecursion: a recursive helper the named method reaches only through a second helper passes; unreached from the roots it does not", () -> {
            SourceFile chain = Gates.strategy("        drone.watch(\"sum\", sumTo(4));\n",
                    "\n    private int sumTo(int n) {\n        return first(n);\n    }\n\n    private int first(int n) {\n        return second(n);\n    }\n\n"
                            + "    private int second(int n) {\n        return n <= 0 ? 0 : n + second(n - 1);\n    }\n");
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), chain));
            SourceFile uncalled = Gates.strategy("        drone.moveEast();\n",
                    "\n    private int sumTo(int n) {\n        return helper(n);\n    }\n\n"
                            + "    private int helper(int n) {\n        return n <= 0 ? 0 : n + helper(n - 1);\n    }\n");
            Diagnostic unreached = Gates.denied(Gates.files(rules(StructureRules.requiresRecursion("sumTo")), uncalled), "requires-recursion", 6, 5);
            check(unreached.message().contains("never called"), "message: " + unreached.message());
        });

        kit.test("structure: requiresRecursion on the Hedge Maze: the shipped accumulator and count-up variants and the references pass, plain loops do not", () -> {
            String[][] graded = {{"mastery-garden", "sumTo", "int", "i"}, {"recursive-factorial", "factorial", "int", "i"}, {"recursive-power", "power", "int,int", "ii"}};
            String[][] variants = {{"mastery-garden", "accumulator"}, {"recursive-factorial", "accumulator"}, {"recursive-power", "accumulator"},
                    {"recursive-factorial", "count-up"}, {"mastery-garden", "count-up"}};
            for (String[] variant : variants) {
                String[] spec = gradedSpec(graded, variant[0]);
                Gates.passes(Gates.files(hedgeMazeGate(spec), new SourceFile(Wrapper.STRATEGY_FILE, hedgeMaze(variant[0], "variants/" + variant[1]))));
            }
            for (String[] spec : graded) {
                Gates.passes(Gates.files(hedgeMazeGate(spec), new SourceFile(Wrapper.STRATEGY_FILE, hedgeMaze(spec[0], "solution"))));
            }
            String sumLoop = "public class Strategy {\n    public int sumTo(int n) {\n        int total = 0;\n        for (int i = 1; i <= n; i++) {\n"
                    + "            total += i;\n        }\n        return total;\n    }\n}\n";
            String factorialLoop = "public class Strategy {\n    public int factorial(int n) {\n        int product = 1;\n        for (int i = 2; i <= n; i++) {\n"
                    + "            product *= i;\n        }\n        return product;\n    }\n}\n";
            String powerLoop = "public class Strategy {\n    public int power(int base, int exponent) {\n        int result = 1;\n"
                    + "        for (int i = 0; i < exponent; i++) {\n            result *= base;\n        }\n        return result;\n    }\n}\n";
            String[] loops = {sumLoop, factorialLoop, powerLoop};
            for (int i = 0; i < graded.length; i++) {
                Diagnostic refused = Gates.denied(Gates.files(hedgeMazeGate(graded[i]), new SourceFile(Wrapper.STRATEGY_FILE, loops[i])));
                equal("requires-recursion", refused.code(), "plain loop " + graded[i][1] + " (" + refused + ")");
            }
        });

        kit.test("structure: requiresRecursion follows overriding methods, constructors and field initializers", () -> {
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("size")),
                    Gates.strategy("        Node tree = new Branch(new Leaf(), new Leaf());\n        drone.watch(\"size\", tree.size());\n", ""),
                    new SourceFile("Node.java", "public abstract class Node {\n    public abstract int size();\n}\n"),
                    new SourceFile("Leaf.java", "public class Leaf extends Node {\n    public int size() {\n        return 1;\n    }\n}\n"),
                    new SourceFile("Branch.java", "public class Branch extends Node {\n    private final Node left;\n    private final Node right;\n\n"
                            + "    public Branch(Node left, Node right) {\n        this.left = left;\n        this.right = right;\n    }\n\n"
                            + "    public int size() {\n        return 1 + left.size() + right.size();\n    }\n}\n")));
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("grow")),
                    Gates.strategy("        drone.watch(\"depth\", new Tree(3).depth());\n", ""),
                    new SourceFile("Tree.java", "public class Tree {\n    private final Tree child;\n\n    public Tree(int depth) {\n"
                            + "        child = depth > 0 ? grow(depth - 1) : null;\n    }\n\n    private static Tree grow(int depth) {\n"
                            + "        return new Tree(depth);\n    }\n\n    public int depth() {\n        return child == null ? 0 : 1 + child.depth();\n    }\n}\n")));
            Gates.passes(Gates.files(rules(StructureRules.requiresRecursion("build")),
                    Gates.strategy("        drone.watch(\"chain\", Chain.build(0));\n", ""),
                    new SourceFile("Chain.java", "public class Chain {\n    private final int value = build(2);\n\n"
                            + "    public static int build(int n) {\n        return n <= 0 ? 0 : new Chain().value + n;\n    }\n}\n")));
        });
    }

    private static void requiresNestedLoop(TestKit kit) {
        kit.test("structure: requiresNestedLoop: any loop inside another loop of the same method", () -> {
            Gates.passes(Gates.body(rules(StructureRules.requiresNestedLoop()), "for (int y = 0; y < 2; y++) {\n    int x = 0;\n    while (x < 2) {\n        x++;\n    }\n}\n"));
            Gates.passes(Gates.body(rules(StructureRules.requiresNestedLoop()),
                    "for (Crop crop : Crop.values()) {\n    int n = 0;\n    do {\n        n++;\n    } while (n < 2);\n}\n"));
            Gates.passes(Gates.files(rules(StructureRules.requiresNestedLoop()), Gates.strategy("        sweep(drone);\n",
                    "\n    private void sweep(Drone drone) {\n        for (int y = 0; y < 2; y++) {\n            for (int x = 0; x < 2; x++) {\n"
                            + "                drone.scan();\n            }\n        }\n    }\n")));
        });

        kit.test("structure: requiresNestedLoop: loops one after another, or split across methods, do not count", () -> {
            Gates.denied(Gates.body(rules(StructureRules.requiresNestedLoop()), "for (int i = 0; i < 2; i++) {\n}\nfor (int j = 0; j < 2; j++) {\n}\n"),
                    "requires-nested-loop", 0, 0);
            Gates.denied(Gates.files(rules(StructureRules.requiresNestedLoop()), Gates.strategy(
                    "        for (int i = 0; i < 2; i++) {\n            row(drone);\n        }\n",
                    "\n    private void row(Drone drone) {\n        for (int x = 0; x < 3; x++) {\n            drone.moveEast();\n        }\n    }\n")),
                    "requires-nested-loop", 0, 0);
        });
    }

    private static void forbidsSymbol(TestKit kit) {
        kit.test("structure: forbidsSymbol matches every overload of a member, and a whole type", () -> {
            Gates.denied(Gates.body(rules(StructureRules.forbidsSymbol("java.util.Arrays#sort")), "String[] names = {\"b\", \"a\"};\njava.util.Arrays.sort(names);\n"),
                    "forbidden-symbol", 2, 1);
            Gates.passes(Gates.body(rules(StructureRules.forbidsSymbol("java.util.Arrays#sort")), "int[] a = new int[3];\njava.util.Arrays.fill(a, 1);\n"));
            Diagnostic type = Gates.denied(Gates.body(rules(StructureRules.forbidsSymbol("java.util.Arrays")), "int[] a = new int[3];\njava.util.Arrays.fill(a, 1);\n"),
                    "forbidden-symbol", 2, 1);
            check(type.message().contains("java.util.Arrays"), "message: " + type.message());
        });

        kit.test("structure: forbidsSymbol on a member also matches calls through a subtype; a same-named member elsewhere passes", () -> {
            Gate gate = new Gate(AllowList.STANDARD, FeatureSet.of(Map.of(), Set.of("java.arraylist")),
                    List.of(StructureRules.forbidsSymbol("java.util.List#add")));
            Diagnostic d = Gates.denied(Gates.body(gate, "java.util.ArrayList<Integer> a = new java.util.ArrayList<Integer>();\na.add(1);\n"),
                    "forbidden-symbol", 2, 1);
            check(d.message().contains("java.util.List.add"), "names the rule's symbol: " + d.message());
            Gates.passes(Gates.body(rules(StructureRules.forbidsSymbol("java.lang.Math#max")), "int a = Integer.max(1, 2);\n"));
        });

        kit.test("structure: forbidsSymbol matches a field, and a member reached through a field", () -> {
            Gates.denied(Gates.body(rules(StructureRules.forbidsSymbol("java.lang.Integer#MAX_VALUE")), "int big = Integer.MAX_VALUE;\n"), "forbidden-symbol", 1, 11);
            Gates.denied(Gates.body(rules(StructureRules.forbidsSymbol("java.io.PrintStream#println")), "drone.moveEast();\nSystem.out.println(1);\n"),
                    "forbidden-symbol", 2, 1);
            Gates.passes(Gates.body(rules(StructureRules.forbidsSymbol("java.io.PrintStream#println")), "System.out.print(1);\n"));
        });

        kit.test("structure: forbidsSymbol naming a type or member that does not exist fails loudly, not silently", () -> {
            thrown(IllegalArgumentException.class, () -> Gates.body(rules(StructureRules.forbidsSymbol("java.util.Arrayz#sort")), "drone.moveEast();\n"));
            thrown(IllegalArgumentException.class, () -> Gates.body(rules(StructureRules.forbidsSymbol("java.util.Arrays#sorted")), "drone.moveEast();\n"));
            for (String malformed : List.of("", "Arrays#", "#sort", "java.util.Arrays#sort#x", "java util.Arrays")) {
                thrown(IllegalArgumentException.class, () -> StructureRules.forbidsSymbol(malformed));
            }
        });
    }

    private static void factories(TestKit kit) {
        kit.test("structure: rule factories validate names and copy their lists", () -> {
            thrown(IllegalArgumentException.class, () -> StructureRules.requiresMethod(""));
            thrown(IllegalArgumentException.class, () -> StructureRules.requiresMethod("count ripe"));
            thrown(IllegalArgumentException.class, () -> StructureRules.requiresRecursion("1x"));
            thrown(NullPointerException.class, () -> StructureRules.requiresMethod(null));
            thrown(NullPointerException.class, () -> StructureRules.requiresMethod("countRipe", null, "int"));
            thrown(NullPointerException.class, () -> StructureRules.requiresMethod("countRipe", List.of("Farm"), null));
            List<String> params = new ArrayList<>(List.of("Farm"));
            StructureRules.Rule rule = StructureRules.requiresMethod("countRipe", params, "int");
            params.clear();
            equal(List.of("Farm"), rule.params(), "params copied");
            equal(StructureRules.Kind.REQUIRES_METHOD, rule.kind(), "kind");
            equal(null, StructureRules.requiresMethod("countRipe").params(), "any signature");
        });
    }
}
