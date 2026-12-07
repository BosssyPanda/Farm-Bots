package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.api.Drone;
import farmbots.core.Diagnostic;
import farmbots.core.PlayerProgram;
import farmbots.verify.EntryPoint;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import farmbots.verify.SourceMap;
import farmbots.verify.Wrapper;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

/** PlayerCompiler (port of spike S2, no Gate yet), SourceMap, PlayerClassLoader and EntryPoint. */
final class PlayerCompilerTests {
    private PlayerCompilerTests() {
    }

    static PlayerCompiler.Compilation body(PlayerCompiler compiler, String body) {
        return compiler.compile(Wrapper.STRATEGY_BODY, List.of(new SourceFile("Strategy.java", body)));
    }

    static PlayerCompiler.Compilation files(PlayerCompiler compiler, SourceFile... files) {
        return compiler.compile(Wrapper.NONE, List.of(files));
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

        kit.test("compiler: pathological nesting gives a result instead of an exception", () -> {
            String deep = "int x = " + "(".repeat(20_000) + "1" + ")".repeat(20_000) + ";\n";
            PlayerCompiler.Compilation compilation = body(compiler, deep);
            check(compilation.ok() || !compilation.diagnostics().isEmpty(), "a compilation or diagnostics");
            System.out.println("  deep nesting: " + (compilation.ok() ? "compiled" : compilation.diagnostics().get(0).code() + ": "
                    + compilation.diagnostics().get(0).message()));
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
            equal("Strategy.java", missing.file(), "file");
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

        kit.test("class loader: player classes come from a loader named player, engine classes from its parent", () -> {
            PlayerClassLoader loader = new PlayerClassLoader(body(compiler, "drone.scan();\n").classes());
            equal("player", loader.loadClass("Strategy").getClassLoader().getName(), "player loader");
            check(loader.loadClass(Drone.class.getName()) == Drone.class, "engine API from the parent");
            equal(java.util.Set.of("Strategy"), loader.classNames(), "class names");
        });
    }
}
