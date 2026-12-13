package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Ledger;
import farmbots.core.Status;
import farmbots.verify.CaseLoader;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.PlayerMethod;
import farmbots.verify.SourceFile;
import farmbots.verify.Wrapper;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** CaseLoader (M1 step 4): a fresh loader per case defines the player's classes anew, so static fields start over. */
final class CaseLoaderTests {
    private static final String COUNTER = "public class Strategy {\n    static int n;\n\n    public int count() {\n        n++;\n        return n;\n    }\n}\n";

    private CaseLoaderTests() {
    }

    static PlayerCompiler.Compilation compiled(String source) {
        PlayerCompiler.Compilation compilation = Gates.files(new SourceFile(Wrapper.STRATEGY_FILE, source));
        Gates.passes(compilation);
        return compilation;
    }

    static void register(TestKit kit) {
        kit.test("case loader: a player's static int n; n++ sees 1 in each of 3 cases, each on a fresh loader", () -> {
            CaseLoader cases = new CaseLoader(compiled(COUNTER).classes());
            for (int i = 0; i < 3; i++) {
                PlayerMethod count = PlayerMethod.find(cases.newLoader(), "count", List.of(), int.class).orElseThrow();
                equal(1, count.invoke(), "case " + i + " starts from n = 0");
            }
        });

        kit.test("case loader: without a fresh loader the static carries over (the control for the test above)", () -> {
            PlayerClassLoader shared = new CaseLoader(compiled(COUNTER).classes()).newLoader();
            equal(1, PlayerMethod.find(shared, "count", List.of(), int.class).orElseThrow().invoke(), "first call");
            equal(2, PlayerMethod.find(shared, "count", List.of(), int.class).orElseThrow().invoke(), "second call on the same loader");
        });

        kit.test("case loader: each loader defines the player's classes from the compiled bytes; engine and JDK classes are shared", () -> {
            CaseLoader cases = new CaseLoader(compiled(COUNTER).classes());
            PlayerClassLoader first = cases.newLoader();
            PlayerClassLoader second = cases.newLoader();
            Class<?> a = first.loadClass("Strategy");
            Class<?> b = second.loadClass("Strategy");
            check(a != b, "a new Class object per loader");
            check(a.getClassLoader() == first && b.getClassLoader() == second, "each defined by its own loader");
            equal("player", first.getName(), "loader name");
            check(first.loadClass("farmbots.api.Ledger") == Ledger.class, "the API comes from the engine's loader");
            check(first.loadClass("java.lang.String") == String.class, "the JDK comes from the parent");
            equal(List.of("Strategy"), List.copyOf(cases.classNames()), "class names");
        });

        kit.test("case loader: the compiled bytes are copied in, so later changes to the caller's map change nothing", () -> {
            Map<String, byte[]> classes = new HashMap<>(compiled(COUNTER).classes());
            CaseLoader cases = new CaseLoader(classes);
            classes.clear();
            equal(1, PlayerMethod.find(cases.newLoader(), "count", List.of(), int.class).orElseThrow().invoke(), "still loads");
            thrown(NullPointerException.class, () -> new CaseLoader(null));
        });

        kit.test("player method: finds Strategy's method by name, parameter types and return type, whatever its access", () -> {
            String source = "public class Strategy {\n    private int twice(int x) {\n        return 2 * x;\n    }\n\n"
                    + "    static int sum(Ledger ledger) {\n        return ledger.size();\n    }\n}\n";
            CaseLoader cases = new CaseLoader(compiled(source).classes());
            equal(14, PlayerMethod.find(cases.newLoader(), "twice", List.of(int.class), int.class).orElseThrow().invoke(7), "private instance method");
            check(PlayerMethod.find(cases.newLoader(), "twice", List.of(int.class), long.class).isEmpty(), "wrong return type");
            check(PlayerMethod.find(cases.newLoader(), "twice", List.of(long.class), int.class).isEmpty(), "wrong parameter type");
            check(PlayerMethod.find(cases.newLoader(), "thrice", List.of(int.class), int.class).isEmpty(), "no such method");
            check(PlayerMethod.find(cases.newLoader(), "sum", List.of(Ledger.class), int.class).isPresent(), "a static method");
        });

        kit.test("player method: an instance method needs a public no-argument constructor; a static method does not", () -> {
            String source = "public class Strategy {\n    public Strategy(int start) {\n    }\n\n    public int one() {\n        return 1;\n    }\n\n"
                    + "    public static int two() {\n        return 2;\n    }\n}\n";
            CaseLoader cases = new CaseLoader(compiled(source).classes());
            check(PlayerMethod.find(cases.newLoader(), "one", List.of(), int.class).isEmpty(), "no no-argument constructor");
            equal(2, PlayerMethod.find(cases.newLoader(), "two", List.of(), int.class).orElseThrow().invoke(), "static needs no instance");
            String helperOnly = "public class Helper {\n    public int one() {\n        return 1;\n    }\n}\n";
            PlayerCompiler.Compilation noStrategy = Gates.files(new SourceFile("Helper.java", helperOnly));
            equal(Status.OK, noStrategy.status(), "compiles");
            check(PlayerMethod.find(new CaseLoader(noStrategy.classes()).newLoader(), "one", List.of(), int.class).isEmpty(), "no Strategy class");
        });

        kit.test("player method: the player's own exception comes out unwrapped, from the method and from a static initializer", () -> {
            String source = "public class Strategy {\n    static int[] table = new int[Integer.parseInt(\"-1\")];\n\n    public int fail() {\n"
                    + "        throw new IllegalStateException(\"nope\");\n    }\n}\n";
            CaseLoader cases = new CaseLoader(compiled(source).classes());
            Throwable initializer = thrown(NegativeArraySizeException.class, () -> PlayerMethod.find(cases.newLoader(), "fail", List.of(), int.class)
                    .orElseThrow().invoke());
            equal("-1", initializer.getMessage(), "the static initializer's own exception");
            String plain = "public class Strategy {\n    public int fail() {\n        throw new IllegalStateException(\"nope\");\n    }\n}\n";
            Throwable thrownByMethod = thrown(IllegalStateException.class, () -> PlayerMethod.find(new CaseLoader(compiled(plain).classes()).newLoader(),
                    "fail", List.of(), int.class).orElseThrow().invoke());
            equal("nope", thrownByMethod.getMessage(), "the method's own exception");
        });

        kit.test("player method: missing() names what Strategy.java needs, as a compile_error diagnostic", () -> {
            farmbots.core.Diagnostic missing = PlayerMethod.missing("int find(Ledger ledger, int target)");
            equal("entry-point", missing.code(), "code");
            equal("null 0:0-0:0", missing.file() + " " + missing.line() + ":" + missing.col() + "-" + missing.endLine() + ":" + missing.endCol(),
                    "no place: the method is looked up by reflection, not found at a line");
            check(missing.message().contains("int find(Ledger ledger, int target)"), "names the method: " + missing.message());
        });
    }
}
