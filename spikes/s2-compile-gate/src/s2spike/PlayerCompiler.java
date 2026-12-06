package s2spike;

import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.util.JavacTask;
import com.sun.source.util.Trees;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.FileObject;
import javax.tools.ForwardingJavaFileManager;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.StandardLocation;
import javax.tools.ToolProvider;

/**
 * Compiles one player {@code Strategy} in-process: parse, attribute, Gate, then generate bytecode
 * into memory. Player code is compiled in the unnamed module against the engine module, so it sees
 * the JDK plus exactly what {@code farmbots} exports.
 */
final class PlayerCompiler {
    /** Prepended to line 1 without a newline, so the player's line numbers never shift. */
    static final String IMPORT_PREFIX = "import farmbots.api.*; ";
    static final String CLASS_NAME = "Strategy";

    // -proc:none skips annotation-processor discovery: it costs startup time and would run foreign code.
    private static final List<String> OPTIONS = List.of("--add-modules", "farmbots", "-proc:none");

    enum Verdict { ACCEPTED, DENIED, COMPILE_ERROR }

    /**
     * A problem in the player's editor coordinates: 1-based line and column of the text the player
     * typed. Columns count characters, so a tab is one column. Line 0 means javac gave no position.
     */
    record PlayerDiagnostic(String code, int line, int column, String message) {
    }

    /** One compile: bytecode by binary class name when accepted, otherwise the diagnostics. */
    record Compilation(Verdict verdict, List<PlayerDiagnostic> diagnostics, Map<String, byte[]> classes) {
        static Compilation accepted(Map<String, byte[]> classes) {
            return new Compilation(Verdict.ACCEPTED, List.of(), classes);
        }

        static Compilation rejected(Verdict verdict, List<PlayerDiagnostic> diagnostics) {
            return new Compilation(verdict, diagnostics, Map.of());
        }
    }

    /** Told when each compile phase ends; the spike times the phases with it. */
    @FunctionalInterface
    interface PhaseListener {
        PhaseListener NONE = phase -> { };

        void phaseDone(String phase);
    }

    private final JavaCompiler compiler;
    private final Path engineJar;

    PlayerCompiler(Path engineJar) {
        this.compiler = ToolProvider.getSystemJavaCompiler();
        this.engineJar = engineJar;
    }

    Compilation compile(String playerSource, PhaseListener phases) throws IOException {
        SourceMap sourceMap = new SourceMap(playerSource);
        DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
        Map<String, byte[]> classes;
        try (StandardJavaFileManager standard = compiler.getStandardFileManager(diagnostics, Locale.ENGLISH, StandardCharsets.UTF_8)) {
            standard.setLocationFromPaths(StandardLocation.MODULE_PATH, List.of(engineJar));
            // Left unset, the class path defaults to the working directory, and any stray .java or
            // .class file there would silently join the player's compile.
            standard.setLocationFromPaths(StandardLocation.CLASS_PATH, List.of());
            MemoryFileManager files = new MemoryFileManager(standard);
            JavacTask task = (JavacTask) compiler.getTask(null, files, diagnostics, OPTIONS, null,
                    List.of(new PlayerSource(IMPORT_PREFIX.concat(playerSource))));
            phases.phaseDone("setup");
            Iterable<? extends CompilationUnitTree> units = task.parse();
            phases.phaseDone("parse");
            task.analyze();
            phases.phaseDone("analyze");
            List<PlayerDiagnostic> errors = errors(diagnostics, sourceMap);
            if (!errors.isEmpty()) {
                return Compilation.rejected(Verdict.COMPILE_ERROR, errors);
            }
            List<PlayerDiagnostic> violations = gate(Trees.instance(task), units, sourceMap);
            phases.phaseDone("gate");
            if (!violations.isEmpty()) {
                return Compilation.rejected(Verdict.DENIED, violations);
            }
            task.generate();
            classes = files.classes();
        }
        phases.phaseDone("generate");
        return Compilation.accepted(classes);
    }

    private static List<PlayerDiagnostic> errors(DiagnosticCollector<JavaFileObject> diagnostics, SourceMap sourceMap) {
        List<PlayerDiagnostic> errors = new ArrayList<>();
        for (Diagnostic<? extends JavaFileObject> diagnostic : diagnostics.getDiagnostics()) {
            if (diagnostic.getKind() == Diagnostic.Kind.ERROR) {
                errors.add(sourceMap.diagnostic(diagnostic.getCode(), diagnostic.getPosition(), diagnostic.getMessage(Locale.ENGLISH)));
            }
        }
        return List.copyOf(errors);
    }

    private static List<PlayerDiagnostic> gate(Trees trees, Iterable<? extends CompilationUnitTree> units, SourceMap sourceMap) {
        Gate gate = new Gate(trees);
        List<PlayerDiagnostic> violations = new ArrayList<>();
        for (CompilationUnitTree unit : units) {
            for (Gate.Violation violation : gate.inspect(unit)) {
                violations.add(sourceMap.diagnostic(violation.rule().id(), violation.offset(), violation.message()));
            }
        }
        return List.copyOf(violations);
    }

    /** Maps character offsets in the compiled text (prefix + player source) to the player's line/column. */
    private static final class SourceMap {
        private final int[] lineStarts;

        SourceMap(String playerSource) {
            List<Integer> starts = new ArrayList<>();
            starts.add(0);
            for (int i = 0; i < playerSource.length(); i++) {
                char c = playerSource.charAt(i);
                boolean crBeforeLf = c == '\r' && i + 1 < playerSource.length() && playerSource.charAt(i + 1) == '\n';
                if ((c == '\n' || c == '\r') && !crBeforeLf) {
                    starts.add(i + 1);
                }
            }
            lineStarts = new int[starts.size()];
            for (int i = 0; i < lineStarts.length; i++) {
                lineStarts[i] = starts.get(i);
            }
        }

        /**
         * javac reports offsets into the compiled text. The prefix occupies only the start of line 1,
         * so subtracting it yields the offset in the player's text; offsets inside the prefix clamp to
         * 1:1. Columns are derived here, not from Diagnostic.getColumnNumber(), which expands tabs to
         * multiples of 8 and so disagrees with the editor on any line that holds a tab.
         */
        PlayerDiagnostic diagnostic(String code, long compiledOffset, String message) {
            if (compiledOffset == Diagnostic.NOPOS) {
                return new PlayerDiagnostic(code, 0, 0, message);
            }
            int offset = (int) Math.max(0, compiledOffset - IMPORT_PREFIX.length());
            int found = Arrays.binarySearch(lineStarts, offset);
            int line = found >= 0 ? found : -found - 2;
            return new PlayerDiagnostic(code, line + 1, offset - lineStarts[line] + 1, message);
        }
    }

    /** Collects generated class files in memory; everything else goes to the standard file manager. */
    private static final class MemoryFileManager extends ForwardingJavaFileManager<StandardJavaFileManager> {
        private final Map<String, ClassFile> outputs = new LinkedHashMap<>();

        MemoryFileManager(StandardJavaFileManager standard) {
            super(standard);
        }

        @Override
        public JavaFileObject getJavaFileForOutput(Location location, String className, JavaFileObject.Kind kind, FileObject sibling) {
            if (kind != JavaFileObject.Kind.CLASS) {
                throw new IllegalStateException("unexpected compiler output " + className + kind.extension);
            }
            ClassFile file = new ClassFile(className);
            outputs.put(className, file);
            return file;
        }

        Map<String, byte[]> classes() {
            Map<String, byte[]> classes = new LinkedHashMap<>();
            for (Map.Entry<String, ClassFile> output : outputs.entrySet()) {
                classes.put(output.getKey(), output.getValue().bytes());
            }
            return Collections.unmodifiableMap(classes);
        }
    }

    private static final class ClassFile extends SimpleJavaFileObject {
        private final ByteArrayOutputStream content = new ByteArrayOutputStream();

        ClassFile(String className) {
            super(URI.create("mem:///" + className.replace('.', '/') + Kind.CLASS.extension), Kind.CLASS);
        }

        @Override
        public OutputStream openOutputStream() {
            return content;
        }

        byte[] bytes() {
            return content.toByteArray();
        }
    }

    /** The source must be named Strategy.java: javac requires the public class to match its file name. */
    private static final class PlayerSource extends SimpleJavaFileObject {
        private final String text;

        PlayerSource(String text) {
            super(URI.create("string:///" + CLASS_NAME + Kind.SOURCE.extension), Kind.SOURCE);
            this.text = text;
        }

        @Override
        public CharSequence getCharContent(boolean ignoreEncodingErrors) {
            return text;
        }
    }
}
