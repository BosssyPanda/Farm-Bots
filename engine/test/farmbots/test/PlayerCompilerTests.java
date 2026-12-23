package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Drone;
import farmbots.core.Diagnostic;
import farmbots.core.PlayerProgram;
import farmbots.core.Status;
import farmbots.verify.EntryPoint;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import farmbots.verify.SourceMap;
import farmbots.verify.Wrapper;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.util.JavacTask;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.net.URI;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Set;
import java.util.List;
import java.util.Optional;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.ToolProvider;

/** PlayerCompiler (port of spike S2, with the Gate since M1 step 3), SourceMap, PlayerClassLoader and EntryPoint. */
final class PlayerCompilerTests {
    /** What a player sees when javac or the Gate cannot handle the code: no Java class names (review outcome). */
    static final String CRASH_MESSAGE = "The compiler could not handle this code; simplify deeply nested code.";

    private PlayerCompilerTests() {
    }

    static PlayerCompiler.Compilation body(PlayerCompiler compiler, String body) {
        return compiler.compile(Wrapper.STRATEGY_BODY, List.of(new SourceFile("Strategy.java", body)), Gates.STANDARD);
    }

    static PlayerCompiler.Compilation files(PlayerCompiler compiler, SourceFile... files) {
        return compiler.compile(Wrapper.NONE, List.of(files), Gates.STANDARD);
    }

    static Diagnostic first(PlayerCompiler.Compilation compilation) {
        check(!compilation.ok(), "expected a compile error");
        return compilation.diagnostics().get(0);
    }

    static Optional<EntryPoint> entry(PlayerCompiler.Compilation compilation) {
        check(compilation.ok(), "compiles: " + compilation.diagnostics());
        return EntryPoint.find(new PlayerClassLoader(compilation.classes()));
    }

    static void register(TestKit kit) {
        PlayerCompiler compiler = new PlayerCompiler();
        String strategy = "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n        drone.moveEast();\n    }\n}\n";

        kit.test("compiler: a strategy body compiles to class Strategy with no diagnostics", () -> {
            PlayerCompiler.Compilation compilation = body(compiler, "drone.moveEast();\n");
            check(compilation.ok(), "ok: " + compilation.diagnostics());
            check(compilation.classes().containsKey("Strategy"), "classes: " + compilation.classes().keySet());
        });

        kit.test("compiler: farm.setSignal(...) does not resolve, at the editor's line 2, column 5", () -> {
            Diagnostic d = first(body(compiler, "int[] tokens = {1, 2, 3};\nfarm.setSignal(tokens);\n"));
            check(d.code().startsWith("compiler.err.cant.resolve"), "code: " + d.code());
            equal("Strategy.java", d.file(), "file");
            equal(2, d.line(), "line");
            equal(5, d.col(), "col");
            check(d.message().contains("setSignal"), "message: " + d.message());
        });

        kit.test("compiler: line-1 columns ignore the wrapper, and a tab is one column", () -> {
            Diagnostic d = first(body(compiler, "\tdrone.fly();\n"));
            equal(1, d.line(), "line");
            equal(7, d.col(), "col");
            check(d.endLine() >= d.line() && d.endCol() >= 1, "end position: " + d);
        });

        kit.test("compiler: CRLF and a lone CR each end one line", () -> {
            Diagnostic d = first(body(compiler, "int a = 1;\r\nint b = 2;\rdrone.fly();\n"));
            equal(3, d.line(), "line");
            equal(6, d.col(), "col");
        });

        kit.test("compiler: an error in the wrapper's closing text maps to the end of the body", () -> {
            Diagnostic d = first(body(compiler, "while (true) {\n"));
            equal("compiler.err.premature.eof", d.code(), "code");
            equal(2, d.line(), "line");
            equal(1, d.col(), "col");
        });

        kit.test("compiler: a missing ';' on editor line 3 after two blank lines is reported on line 3 (C12)", () -> {
            Diagnostic d = first(body(compiler, "\n\nint a = 1\ndrone.moveEast();\n"));
            equal("compiler.err.expected", d.code(), "code");
            equal("3:10", d.line() + ":" + d.col(), "position");
        });

        kit.test("compiler: javac's errors come first: a type error hides the Gate's findings, all reported in offset order", () -> {
            PlayerCompiler.Compilation compilation = body(compiler, "System.exit(0);\nint x = \"s\";\nint y = \"t\";\n");
            equal(Status.COMPILE_ERROR, compilation.status(), "status");
            equal(2, compilation.diagnostics().size(), "diagnostics: " + compilation.diagnostics());
            for (Diagnostic d : compilation.diagnostics()) {
                check(d.code().startsWith("compiler.err."), "javac's code: " + d.code());
            }
            equal(List.of(2, 3), List.of(compilation.diagnostics().get(0).line(), compilation.diagnostics().get(1).line()), "lines in offset order");
        });

        kit.test("compiler: a gate_error carries no classes; an ok compilation carries classes and the Gate's time", () -> {
            PlayerCompiler.Compilation denied = body(compiler, "System.exit(0);\n");
            equal(Status.GATE_ERROR, denied.status(), "status");
            check(!denied.ok() && denied.classes().isEmpty(), "no classes");
            equal(java.util.Set.of("Strategy.java"), denied.sourceMaps().keySet(), "source maps");
            PlayerCompiler.Compilation passed = body(compiler, "drone.moveEast();\n");
            equal(Status.OK, passed.status(), "status");
            check(passed.ok() && passed.classes().containsKey("Strategy") && passed.gateNanos() > 0, "classes and the Gate's time");
        });

        kit.test("compiler: code too large for one method is a compile_error from code generation", () -> {
            PlayerCompiler.Compilation compilation = body(compiler, "int[] cells = {" + "1, ".repeat(12_000) + "};\n");
            equal(Status.COMPILE_ERROR, compilation.status(), "status");
            equal("compiler.err.limit.code", compilation.diagnostics().get(0).code(), "code");
            equal(1, compilation.diagnostics().get(0).line(), "line");
        });

        kit.test("compiler: a compilation's status must match its diagnostics", () -> {
            Diagnostic d = Diagnostic.engine("x", "y");
            thrown(IllegalArgumentException.class, () -> new PlayerCompiler.Compilation(Status.OK, List.of(d), java.util.Map.of(), java.util.Map.of(), 0));
            thrown(IllegalArgumentException.class, () -> new PlayerCompiler.Compilation(Status.GATE_ERROR, List.of(), java.util.Map.of(), java.util.Map.of(), 0));
            thrown(IllegalArgumentException.class, () -> new PlayerCompiler.Compilation(Status.RUNTIME_ERROR, List.of(d), java.util.Map.of(), java.util.Map.of(), 0));
        });

        kit.test("compiler: engine internals are not visible: importing farmbots.core fails", () -> {
            String source = "import farmbots.core.Budget;\n" + strategy;
            Diagnostic d = first(files(compiler, new SourceFile("Strategy.java", source)));
            equal("compiler.err.package.not.visible", d.code(), "code");
            equal("Strategy.java", d.file(), "file");
            equal(1, d.line(), "line");
            equal(16, d.col(), "col");
        });

        kit.test("compiler: several files compile together; errors name their file, sorted by file then position", () -> {
            PlayerCompiler.Compilation compilation = files(compiler,
                    new SourceFile("A.java", "public class A {\n    int x = y;\n}\n"),
                    new SourceFile("Strategy.java", strategy),
                    new SourceFile("B.java", "public class B {\n    int q = z;\n    int r = w;\n}\n"));
            List<Diagnostic> diagnostics = compilation.diagnostics();
            equal(3, diagnostics.size(), "diagnostics: " + diagnostics);
            equal(List.of("A.java", "B.java", "B.java"), List.of(diagnostics.get(0).file(), diagnostics.get(1).file(), diagnostics.get(2).file()), "files");
            equal(List.of(2, 2, 3), List.of(diagnostics.get(0).line(), diagnostics.get(1).line(), diagnostics.get(2).line()), "lines");
        });

        kit.test("compiler: every file imports farmbots.api implicitly", () -> {
            PlayerCompiler.Compilation compilation = files(compiler, new SourceFile("Strategy.java", strategy),
                    new SourceFile("Helper.java", "public class Helper {\n    Direction d = Direction.EAST;\n}\n"));
            check(compilation.ok(), "ok: " + compilation.diagnostics());
            check(compilation.classes().keySet().containsAll(List.of("Strategy", "Helper")), "classes");
            equal(java.util.Set.of("Strategy.java", "Helper.java"), compilation.sourceMaps().keySet(), "a source map per file");
        });

        kit.test("compiler: nesting deep enough to overflow javac or the Gate is a compile_error in a plain sentence, no Java class names", () -> {
            String deep = "int x = " + "(".repeat(20_000) + "1" + ")".repeat(20_000) + ";\n";
            PlayerCompiler.Compilation compilation = body(compiler, deep);
            equal(Status.COMPILE_ERROR, compilation.status(), "status");
            Diagnostic crash = compilation.diagnostics().get(0);
            equal("compiler.crash", crash.code(), "code");
            equal(CRASH_MESSAGE, crash.message(), "message");
            equal("null 0:0-0:0", crash.file() + " " + crash.line() + ":" + crash.col() + "-" + crash.endLine() + ":" + crash.endCol(),
                    "no place: javac stopped without saying where");
            String detail = compilation.crashDetail();
            check(detail != null && detail.contains("StackOverflowError") && detail.length() <= 200 && detail.indexOf('\n') < 0,
                    "the crash itself stays for developers, on one line: " + detail);
            equal(null, body(compiler, "drone.moveEast();\n").crashDetail(), "no crash, no detail");
            System.out.println("  deep nesting: " + crash.code() + ": " + crash.message() + " (detail: " + detail + ")");
        });

        kit.test("compiler: a catch without the } that closes its try, and a catch with no try, are compile errors at the catch's own line, never the nesting sentence", () -> {
            String[] programs = {
                "try {\n    drone.moveEast();\ncatch (Exception e) {\n    drone.moveWest();\n}\n",
                "drone.moveEast();\ncatch (Exception e) {\n    drone.moveWest();\n}\n",
                "try {\n    int n = Integer.parseInt(\"x\");\ncatch (NumberFormatException e) {\n    drone.moveWest();\n}\n",
                "try {\n    drone.moveEast();\n}\ncatch (Exception e) {\n    drone.moveWest();\n}\ncatch (Exception e) {\n}\n",
            };
            int[] lines = {3, 2, 3, -1};
            for (int i = 0; i < programs.length; i++) {
                PlayerCompiler.Compilation compilation = body(compiler, programs[i]);
                equal(Status.COMPILE_ERROR, compilation.status(), "status of program " + i);
                Diagnostic error = compilation.diagnostics().get(0);
                check(!error.code().equals("compiler.crash") && error.line() > 0, "program " + i + " gets a normal diagnostic: " + error.code() + " line " + error.line()
                        + " (" + compilation.crashDetail() + ")");
                if (lines[i] > 0) {
                    equal(lines[i], error.line(), "program " + i + ": the line of the catch");
                }
                equal(null, compilation.crashDetail(), "program " + i + ": nothing crashed");
            }
        });

        kit.test("compiler: a parsed tree that matches no player file is an engine bug, not a player error", () -> {
            JavaCompiler javac = ToolProvider.getSystemJavaCompiler();
            JavaFileObject stray = new SimpleJavaFileObject(URI.create("string:///Stray.java"), JavaFileObject.Kind.SOURCE) {
                @Override
                public CharSequence getCharContent(boolean ignoreEncodingErrors) {
                    return "class Stray {\n}\n";
                }
            };
            JavacTask task = (JavacTask) javac.getTask(null, null, null, List.of("-proc:none"), null, List.of(stray));
            List<CompilationUnitTree> trees = new ArrayList<>();
            task.parse().forEach(trees::add);
            Method units = PlayerCompiler.class.getDeclaredMethod("units", List.class, List.class);
            units.setAccessible(true);
            InvocationTargetException wrapped = thrown(InvocationTargetException.class, () -> units.invoke(null, trees, List.of()));
            check(wrapped.getCause() instanceof IllegalStateException && wrapped.getCause().getMessage().contains("Stray.java"),
                    "an IllegalStateException naming the file: " + wrapped.getCause());
        });

        kit.test("language rules: unicode escapes decode only after an even run of backslashes, as javac reads them (JLS 3.3)", () -> {
            Method decode = Class.forName("farmbots.verify.LanguageRules").getDeclaredMethod("decodeUnicodeEscapes", String.class);
            decode.setAccessible(true);
            String bs = "\\";
            String[][] cases = {
                {bs + "u0041", "A"},
                {bs + bs + "u0041", bs + bs + "u0041"},
                {bs + bs + bs + "u0041", bs + bs + "A"},
                {bs + bs + bs + bs + "u0041", bs + bs + bs + bs + "u0041"},
                {bs + "uuu0041", "A"},
                {bs + "u004", bs + "u004"},
                {bs + "u00zz", bs + "u00zz"},
                {"x" + bs + "u0022" + bs + "u0022y", "x\"\"y"},
            };
            for (String[] row : cases) {
                equal(row[1], decode.invoke(null, row[0]), "decoding " + row[0]);
            }
        });

        kit.test("compiler: a missing engine jar is refused when the compiler is made", () -> {
            thrown(IllegalStateException.class, () -> new PlayerCompiler(Path.of("build", "no-such-engine.jar")));
        });

        kit.test("source map: offsets inside the wrapper clamp to 1:1; past the text to its end", () -> {
            SourceMap map = new SourceMap("ab\ncd", 10);
            equal(new SourceMap.Position(1, 1), map.position(3), "inside the prefix");
            equal(new SourceMap.Position(1, 2), map.position(11), "line 1");
            equal(new SourceMap.Position(2, 2), map.position(14), "line 2");
            equal(new SourceMap.Position(2, 3), map.position(99), "past the end");
            equal(new SourceMap.Position(0, 0), map.position(javax.tools.Diagnostic.NOPOS), "no position");
            equal(2, map.lineCount(), "line count");
            equal(1, map.editorLine(0), "line 0 clamps to 1");
            equal(2, map.editorLine(2), "line 2");
            equal(2, map.editorLine(3), "a line of the wrapper's closing text clamps to the last line");
        });

        kit.test("entry: runs Strategy.run(Drone, Farm) on the engine's drone", () -> {
            PlayerProgram program = entry(body(compiler, "drone.moveEast();\ndrone.moveEast();\n")).orElseThrow();
            Fixture fixture = Fixture.plot(4, 4);
            program.run(fixture.drone, fixture.world);
            equal(2, fixture.drone.x(), "x");
        });

        kit.test("entry: missing without a public class Strategy with a public instance run(Drone, Farm)", () -> {
            check(entry(files(compiler, new SourceFile("Helper.java", "public class Helper {\n}\n"))).isEmpty(), "no Strategy");
            check(entry(files(compiler, new SourceFile("Strategy.java", strategy.replace("public class", "class")))).isEmpty(), "not public");
            check(entry(files(compiler, new SourceFile("Strategy.java", strategy.replace("void run", "void go")))).isEmpty(), "no run");
            check(entry(files(compiler, new SourceFile("Strategy.java", strategy.replace("public void", "public static void")))).isEmpty(), "static run");
            check(entry(files(compiler, new SourceFile("Strategy.java", strategy.replace("public class", "public abstract class")))).isEmpty(), "abstract");
            check(entry(files(compiler, new SourceFile("Strategy.java",
                    strategy.replace("public class Strategy {", "public class Strategy {\n    public Strategy(int n) {\n    }\n")))).isEmpty(), "no public no-arg constructor");
            Diagnostic missing = EntryPoint.missing();
            equal("entry-point", missing.code(), "code");
            equal("null 0:0-0:0", missing.file() + " " + missing.line() + ":" + missing.col() + "-" + missing.endLine() + ":" + missing.endCol(),
                    "no place: the entry point is looked up by reflection, not found at a line");
        });

        kit.test("entry: a static initializer's exception surfaces as itself, at the player's line", () -> {
            String source = "public class Strategy {\n    static int zero = 0;\n    static int bad = 5 / zero;\n"
                    + "    public void run(Drone drone, Farm farm) {\n    }\n}\n";
            PlayerCompiler.Compilation compilation = files(compiler, new SourceFile("Strategy.java", source));
            PlayerProgram program = entry(compilation).orElseThrow();
            Fixture fixture = Fixture.plot(4, 4);
            ArithmeticException error = thrown(ArithmeticException.class, () -> program.run(fixture.drone, fixture.world));
            equal(3, EntryPoint.playerFrame(error, compilation.classes().keySet()).orElseThrow().getLineNumber(), "line");
            equal("Strategy.java", EntryPoint.playerFrame(error, compilation.classes().keySet()).orElseThrow().getFileName(), "file");
        });

        kit.test("entry: an exception thrown by the engine reports the first player frame's line", () -> {
            PlayerCompiler.Compilation compilation = body(compiler, "drone.moveEast();\ndrone.moveNorth();\n");
            PlayerProgram program = entry(compilation).orElseThrow();
            Fixture fixture = Fixture.plot(4, 4);
            IllegalStateException error = thrown(IllegalStateException.class, () -> program.run(fixture.drone, fixture.world));
            equal(2, EntryPoint.playerFrame(error, compilation.classes().keySet()).orElseThrow().getLineNumber(), "line");
            check(EntryPoint.playerFrame(new IllegalStateException("engine only"), compilation.classes().keySet()).isEmpty(), "no player frame");
        });

        kit.test("entry: a StackOverflowError names the oldest player frame, so the same program gives the same line wherever it struck", () -> {
            Set<String> player = Set.of("Strategy");
            StackOverflowError top3 = new StackOverflowError();
            top3.setStackTrace(new StackTraceElement[] {new StackTraceElement("Strategy", "cuts", "Strategy.java", 3),
                new StackTraceElement("Strategy", "cuts", "Strategy.java", 6), new StackTraceElement("Strategy", "cuts", "Strategy.java", 6)});
            StackOverflowError top6 = new StackOverflowError();
            top6.setStackTrace(new StackTraceElement[] {new StackTraceElement("Strategy", "cuts", "Strategy.java", 6),
                new StackTraceElement("Strategy", "cuts", "Strategy.java", 6), new StackTraceElement("Strategy", "cuts", "Strategy.java", 6)});
            equal(6, EntryPoint.playerFrame(top3, player).orElseThrow().getLineNumber(), "line when it struck on line 3");
            equal(6, EntryPoint.playerFrame(top6, player).orElseThrow().getLineNumber(), "line when it struck on line 6");
        });

        kit.test("class loader: player classes come from a loader named player, engine classes from its parent", () -> {
            PlayerClassLoader loader = new PlayerClassLoader(body(compiler, "drone.scan();\n").classes());
            equal("player", loader.loadClass("Strategy").getClassLoader().getName(), "player loader");
            check(loader.loadClass(Drone.class.getName()) == Drone.class, "engine API from the parent");
            equal(java.util.Set.of("Strategy"), loader.classNames(), "class names");
        });
    }
}
