package farmbots.verify;

import farmbots.core.Diagnostic;
import farmbots.core.JsonOut;
import farmbots.core.Status;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.io.StringWriter;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.regex.Pattern;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.util.JavacTask;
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
 * Compiles the player's files in-process (port of spike S2) with the Gate between javac's analysis and
 * code generation (M1 step 3). Player code is compiled in the unnamed module against the engine module,
 * so it sees the JDK plus exactly what {@code farmbots} exports; the class path is empty and annotation
 * processing is off. Every file gets {@code import farmbots.api.*; } on line 1 without a newline, and a
 * strategy body is wrapped on line 1 too, so javac's line numbers are the editor's. A strategy body's
 * line 1 also imports, one by one, every java.util type the Gate's allowlist teaches, locked or not (user
 * ruling 2026-12-07): players write ArrayList without an import, and a locked type reaches the Gate's
 * feature lock instead of javac's "cannot find symbol". Complete files (wrapper none) import their own.
 *
 * <p>Order: javac parses and analyzes; any javac error makes a compile_error (all errors, sorted by file
 * in request order and then offset, so the first is the primary one, C12). Then the Gate checks the
 * symbol-resolved trees; any denial makes a gate_error with no classes. Only then does javac generate
 * bytecode (which can still fail, as with code too large: compile_error). Diagnostics are in editor
 * coordinates.
 */
public final class PlayerCompiler {
    /** Prepended to line 1 of every player file, without a newline. */
    public static final String IMPORT_PREFIX = "import farmbots.api.*; ";
    /** A strategy body sits between bodyPrefix(gate) and BODY_SUFFIX (blueprint "SourceMap"); this opens the wrapper. */
    private static final String BODY_OPEN = "public class Strategy { public void run(Drone drone, Farm farm) { ";
    public static final String BODY_SUFFIX = "\n} }";

    private static final String ENGINE_MODULE = "farmbots";
    // -g: line and local-variable tables, so runtime errors name the player's lines and variables.
    // -proc:none: no annotation-processor discovery, which costs time and would run foreign code.
    private static final List<String> OPTIONS = List.of("-g", "-proc:none", "--add-modules", ENGINE_MODULE);
    private static final String CRASH_CODE = "compiler.crash";
    /** What the player sees when javac or the Gate crashes: a plain sentence, never a Java class name (outcome B7). */
    private static final String CRASH_MESSAGE = "The compiler could not handle this code; simplify deeply nested code.";
    private static final int MAX_CRASH_DETAIL_CHARS = 200;
    private static final Pattern CRASH_CAUSE = Pattern.compile("[A-Za-z_$][\\w.$]*(Error|Exception)(: .*)?");

    /**
     * ok with bytecode by binary class name, or compile_error / gate_error with the diagnostics; each
     * player file's SourceMap by file name, to place runtime errors in editor coordinates; the time the
     * Gate took (0 when javac stopped before it); when javac or the Gate crashed, the crash for developers
     * (the throwable's line), else null (the player's diagnostic never shows that detail); and from a
     * summarizing Gate (the hidden harness's), the structure facts of an ok program, else null.
     */
    public record Compilation(Status status, List<Diagnostic> diagnostics, Map<String, byte[]> classes, Map<String, SourceMap> sourceMaps,
            long gateNanos, String crashDetail, StructureSummary structure) {
        /** A compilation in which neither javac nor the Gate crashed, without structure facts. */
        public Compilation(Status status, List<Diagnostic> diagnostics, Map<String, byte[]> classes, Map<String, SourceMap> sourceMaps,
                long gateNanos) {
            this(status, diagnostics, classes, sourceMaps, gateNanos, null, null);
        }

        /** A compilation without structure facts. */
        public Compilation(Status status, List<Diagnostic> diagnostics, Map<String, byte[]> classes, Map<String, SourceMap> sourceMaps,
                long gateNanos, String crashDetail) {
            this(status, diagnostics, classes, sourceMaps, gateNanos, crashDetail, null);
        }

        public Compilation {
            if (status != Status.OK && status != Status.COMPILE_ERROR && status != Status.GATE_ERROR) {
                throw new IllegalArgumentException("a compilation is ok, compile_error or gate_error, not " + status);
            }
            if ((status == Status.OK) != diagnostics.isEmpty()) {
                throw new IllegalArgumentException(status + " with " + diagnostics.size() + " diagnostics");
            }
            if (structure != null && status != Status.OK) {
                throw new IllegalArgumentException("only an ok compilation has structure facts, not " + status);
            }
            diagnostics = List.copyOf(diagnostics);
            classes = Collections.unmodifiableMap(new LinkedHashMap<>(classes));
            sourceMaps = Map.copyOf(sourceMaps);
        }

        public boolean ok() {
            return status == Status.OK;
        }
    }

    private final JavaCompiler compiler;
    private final Path engineJar;

    /** Compiles against the engine module this JVM runs. */
    public PlayerCompiler() {
        this(engineLocation());
    }

    public PlayerCompiler(Path engineJar) {
        if (!Files.isRegularFile(engineJar)) {
            throw new IllegalStateException("the engine jar " + engineJar + " does not exist");
        }
        this.compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) {
            throw new IllegalStateException("this JVM has no system Java compiler (module jdk.compiler)");
        }
        this.engineJar = engineJar;
    }

    private static Path engineLocation() {
        URI location = ModuleLayer.boot().configuration().findModule(ENGINE_MODULE)
                .flatMap(module -> module.reference().location())
                .orElseThrow(() -> new IllegalStateException("the " + ENGINE_MODULE + " module is not on the module path"));
        return Path.of(location);
    }

    public Compilation compile(Wrapper wrapper, List<SourceFile> files, Gate gate) {
        Objects.requireNonNull(gate, "gate");
        boolean body = wrapper == Wrapper.STRATEGY_BODY;
        String prefix = body ? bodyPrefix(gate) : IMPORT_PREFIX;
        List<PlayerSource> sources = new ArrayList<>();
        for (int i = 0; i < files.size(); i++) {
            SourceFile file = files.get(i);
            String text = prefix + file.content() + (body ? BODY_SUFFIX : "");
            sources.add(new PlayerSource(i, file.name(), text, new SourceMap(file.content(), prefix.length())));
        }
        return javac(wrapper, sources, gate);
    }

    /**
     * A strategy body's line-1 prefix: the API import, a single-type import of each java.util type the
     * Gate's allowlist teaches (AllowList.javaUtilImports(): derived, never hand-kept), then the wrapper's
     * opening. Single-type imports would shadow a farmbots.api type of the same name; a test guards that.
     */
    static String bodyPrefix(Gate gate) {
        StringBuilder prefix = new StringBuilder(IMPORT_PREFIX);
        for (String type : gate.autoImports()) {
            prefix.append("import ").append(type).append("; ");
        }
        return prefix.append(BODY_OPEN).toString();
    }

    /**
     * The step debugger's compile (mode "debug"): the same files with probes put in by {@link Instrumenter} and the probe class
     * FbProbe beside them, compiled without the Gate (the original already passed it: the probes would not). The result keeps
     * the original's Gate time, source maps and structure facts, so everything built on it judges the player's program as before.
     * Null when the probed text does not compile (the caller runs the original without a trace).
     */
    public Compilation instrumented(Wrapper wrapper, List<SourceFile> files, Gate gate, Compilation original) {
        boolean body = wrapper == Wrapper.STRATEGY_BODY;
        String prefix = body ? bodyPrefix(gate) : IMPORT_PREFIX;
        List<PlayerSource> sources = new ArrayList<>();
        for (int i = 0; i < files.size(); i++) {
            SourceFile file = files.get(i);
            sources.add(new PlayerSource(i, file.name(), prefix + file.content() + (body ? BODY_SUFFIX : ""), new SourceMap(file.content(), prefix.length())));
        }
        try (StandardJavaFileManager standard = compiler.getStandardFileManager(null, Locale.ENGLISH, StandardCharsets.UTF_8)) {
            standard.setLocationFromPaths(StandardLocation.MODULE_PATH, List.of(engineJar));
            standard.setLocationFromPaths(StandardLocation.CLASS_PATH, List.of());
            DiagnosticCollector<JavaFileObject> collector = new DiagnosticCollector<>();
            JavacTask first = (JavacTask) compiler.getTask(new StringWriter(), new MemoryFileManager(standard), collector, OPTIONS, null, sources);
            List<CompilationUnitTree> trees = new ArrayList<>();
            first.parse().forEach(trees::add);
            first.analyze();
            com.sun.source.util.Trees api = com.sun.source.util.Trees.instance(first);
            Map<URI, PlayerSource> byUri = new HashMap<>();
            for (PlayerSource source : sources) {
                byUri.put(source.toUri(), source);
            }
            String[] probed = new String[files.size()];
            for (CompilationUnitTree unit : trees) {
                PlayerSource source = byUri.get(unit.getSourceFile().toUri());
                if (source != null) {
                    probed[source.index()] = Instrumenter.instrument(api, unit, files.get(source.index()).content(), prefix.length(), source.index(), body);
                }
            }
            List<PlayerSource> traced = new ArrayList<>();
            for (int i = 0; i < files.size(); i++) {
                if (probed[i] == null) {
                    return null;
                }
                String opened = body ? prefix + "FbProbe.enter(\"run\"); try { " : prefix;
                String closed = body ? "\n} finally { FbProbe.exit(); } } }" : "";
                traced.add(new PlayerSource(i, files.get(i).name(), opened + probed[i] + closed, new SourceMap(files.get(i).content(), prefix.length())));
            }
            traced.add(new PlayerSource(files.size(), "FbProbe.java", Instrumenter.PROBE_SOURCE, new SourceMap(Instrumenter.PROBE_SOURCE, 0)));
            DiagnosticCollector<JavaFileObject> second = new DiagnosticCollector<>();
            MemoryFileManager memory = new MemoryFileManager(standard);
            JavacTask task = (JavacTask) compiler.getTask(new StringWriter(), memory, second, OPTIONS, null, traced);
            task.parse();
            task.analyze();
            for (javax.tools.Diagnostic<? extends JavaFileObject> diagnostic : second.getDiagnostics()) {
                if (diagnostic.getKind() == javax.tools.Diagnostic.Kind.ERROR) {
                    return null;
                }
            }
            task.generate();
            return new Compilation(Status.OK, List.of(), ClassRemapper.remap(memory.classes()), original.sourceMaps(), original.gateNanos(), null,
                    original.structure());
        } catch (IOException | RuntimeException | StackOverflowError e) {
            return null;
        }
    }

    private Compilation javac(Wrapper wrapper, List<PlayerSource> sources, Gate gate) {
        DiagnosticCollector<JavaFileObject> collector = new DiagnosticCollector<>();
        try (StandardJavaFileManager standard = compiler.getStandardFileManager(collector, Locale.ENGLISH, StandardCharsets.UTF_8)) {
            standard.setLocationFromPaths(StandardLocation.MODULE_PATH, List.of(engineJar));
            // Left unset, the class path defaults to the working directory, and any stray .java or
            // .class file there would silently join the player's compile.
            standard.setLocationFromPaths(StandardLocation.CLASS_PATH, List.of());
            MemoryFileManager memory = new MemoryFileManager(standard);
            // javac's own output (notes such as "uses unchecked operations", or the report of an internal
            // crash) would otherwise go to System.err. Errors are reported through the collector; the
            // output is read only to explain a crash.
            StringWriter notes = new StringWriter();
            JavacTask task = (JavacTask) compiler.getTask(notes, memory, collector, OPTIONS, null, sources);
            Checked checked = analyzeAndGate(task, wrapper, sources, gate, collector, notes);
            if (checked.stopped() != null) {
                return checked.stopped();
            }
            try {
                task.generate();
            } catch (RuntimeException | StackOverflowError e) {
                return crashed(sources, e.toString());
            }
            Compilation failed = failure(collector, sources, notes, checked.gateNanos());
            return failed != null ? failed
                    : new Compilation(Status.OK, List.of(), ClassRemapper.remap(memory.classes()), maps(sources), checked.gateNanos(), null,
                            checked.structure());
        } catch (IOException e) {
            throw new UncheckedIOException("could not set up the player compiler", e);
        }
    }

    /**
     * What analyzeAndGate decided: the compile_error or gate_error that ends the compile (else null), the
     * Gate's time, and a passing program's structure facts from a summarizing Gate (else null).
     */
    private record Checked(Compilation stopped, long gateNanos, StructureSummary structure) {
    }

    /**
     * javac parses and analyzes the sources; any javac error, or a crash, ends the compile as
     * compile_error. Then the Gate checks the symbol-resolved trees; any denial ends it as gate_error, with
     * no classes. Otherwise code generation may go ahead.
     */
    private static Checked analyzeAndGate(JavacTask task, Wrapper wrapper, List<PlayerSource> sources, Gate gate,
            DiagnosticCollector<JavaFileObject> collector, StringWriter notes) throws IOException {
        List<CompilationUnitTree> trees = new ArrayList<>();
        try {
            task.parse().forEach(trees::add);
            task.analyze();
        } catch (RuntimeException | StackOverflowError e) {
            // javac can fail on pathological input: deep nesting overflows its recursive parser and attributor. It also asserts on a
            // catch it parsed outside any try (a } missing before it): the parser has said so already, and that is what the player gets.
            Compilation known = afterParseErrors(collector, sources);
            return new Checked(known != null ? known : crashed(sources, e.toString()), 0, null);
        }
        Compilation failed = failure(collector, sources, notes, 0);
        if (failed != null) {
            return new Checked(failed, 0, null);
        }
        long gateStart = System.nanoTime();
        Gate.Result checked;
        try {
            checked = gate.check(new Program(task, wrapper, units(trees, sources)));
        } catch (StackOverflowError e) {
            return new Checked(crashed(sources, e.toString()), 0, null);
        }
        long gateNanos = System.nanoTime() - gateStart;
        if (!checked.denied().isEmpty()) {
            return new Checked(new Compilation(Status.GATE_ERROR, checked.denied(), Map.of(), maps(sources), gateNanos), gateNanos, null);
        }
        return new Checked(null, gateNanos, checked.structure());
    }

    /** javac's own code for a catch that follows no try: it is the statement javac's analysis cannot attribute. */
    private static final String CATCH_WITHOUT_TRY = "compiler.err.catch.without.try";

    /**
     * The errors javac had already reported when its analysis crashed, as a compile_error, or null when it had reported none (then
     * the crash is the answer). A catch without its try comes first, since that statement is what the player has to look at: the line
     * of the catch, whatever came before it in the text.
     */
    private static Compilation afterParseErrors(DiagnosticCollector<JavaFileObject> collector, List<PlayerSource> sources) {
        List<Diagnostic> errors = errors(collector, sources);
        if (errors.isEmpty()) {
            return null;
        }
        List<Diagnostic> ordered = new ArrayList<>(errors);
        for (Diagnostic error : errors) {
            if (CATCH_WITHOUT_TRY.equals(error.code())) {
                ordered.remove(error);
                ordered.add(0, error);
                break;
            }
        }
        return new Compilation(Status.COMPILE_ERROR, ordered, Map.of(), maps(sources), 0);
    }

    /**
     * javac's errors as a compile_error; or, when javac reported an internal failure (such as a
     * StackOverflowError on very deep nesting) to its output instead of as a diagnostic, a crash; else null.
     */
    private static Compilation failure(DiagnosticCollector<JavaFileObject> collector, List<PlayerSource> sources, StringWriter notes, long gateNanos) {
        List<Diagnostic> errors = errors(collector, sources);
        if (!errors.isEmpty()) {
            return new Compilation(Status.COMPILE_ERROR, errors, Map.of(), maps(sources), gateNanos);
        }
        String report = notes.toString();
        return report.isBlank() ? null : crashed(sources, crashCause(report));
    }

    /** The parsed trees as the Gate's units, matched to their sources by URI (javac may wrap the file objects). */
    private static List<Program.Unit> units(List<CompilationUnitTree> trees, List<PlayerSource> sources) {
        Map<URI, PlayerSource> byUri = new HashMap<>();
        for (PlayerSource source : sources) {
            byUri.put(source.toUri(), source);
        }
        List<Program.Unit> units = new ArrayList<>();
        for (CompilationUnitTree tree : trees) {
            PlayerSource source = byUri.get(tree.getSourceFile().toUri());
            if (source == null) {
                throw new IllegalStateException("javac parsed a file the player did not send: " + tree.getSourceFile().toUri());
            }
            units.add(new Program.Unit(source.index(), source.fileName(), tree, source.text(), source.map()));
        }
        units.sort(Comparator.comparingInt(Program.Unit::index));
        return units;
    }

    private static List<Diagnostic> errors(DiagnosticCollector<JavaFileObject> collector, List<PlayerSource> sources) {
        // Keyed by URI: javac may hand the listener a wrapper around the file object it was given.
        Map<URI, PlayerSource> byUri = new HashMap<>();
        for (PlayerSource source : sources) {
            byUri.put(source.toUri(), source);
        }
        List<Located> located = new ArrayList<>();
        for (javax.tools.Diagnostic<? extends JavaFileObject> diagnostic : collector.getDiagnostics()) {
            if (diagnostic.getKind() != javax.tools.Diagnostic.Kind.ERROR) {
                continue;
            }
            PlayerSource source = diagnostic.getSource() == null ? null : byUri.get(diagnostic.getSource().toUri());
            String message = diagnostic.getMessage(Locale.ENGLISH);
            if (source == null) {
                located.add(new Located(Integer.MAX_VALUE, Long.MAX_VALUE, located.size(),
                        new Diagnostic(diagnostic.getCode(), null, 0, 0, 0, 0, message, null, null)));
                continue;
            }
            SourceMap.Position start = source.map().position(diagnostic.getPosition());
            long endOffset = diagnostic.getEndPosition() == javax.tools.Diagnostic.NOPOS ? diagnostic.getPosition() : diagnostic.getEndPosition();
            SourceMap.Position end = source.map().position(endOffset);
            located.add(new Located(source.index(), diagnostic.getPosition(), located.size(), new Diagnostic(diagnostic.getCode(),
                    source.fileName(), start.line(), start.col(), end.line(), end.col(), message, null, null)));
        }
        located.sort(Comparator.comparingInt(Located::file).thenComparingLong(Located::offset).thenComparingInt(Located::order));
        List<Diagnostic> errors = new ArrayList<>();
        for (Located entry : located) {
            errors.add(entry.diagnostic());
        }
        return errors;
    }

    /**
     * compile_error with the plain crash sentence for the player and no place (no file, line 0): javac stopped
     * without saying where. The detail stays in crashDetail for developers.
     */
    private static Compilation crashed(List<PlayerSource> sources, String detail) {
        return new Compilation(Status.COMPILE_ERROR, List.of(new Diagnostic(CRASH_CODE, null, 0, 0, 0, 0, CRASH_MESSAGE, null,
                null)), Map.of(), maps(sources), 0, JsonOut.cut(detail, MAX_CRASH_DETAIL_CHARS));
    }

    private static Map<String, SourceMap> maps(List<PlayerSource> sources) {
        Map<String, SourceMap> maps = new LinkedHashMap<>();
        for (PlayerSource source : sources) {
            maps.put(source.fileName(), source.map());
        }
        return maps;
    }

    /** The throwable's line in javac's crash report (such as "java.lang.StackOverflowError"), else its first line. */
    private static String crashCause(String report) {
        String[] lines = report.strip().split("\\R");
        for (String line : lines) {
            if (CRASH_CAUSE.matcher(line.strip()).matches()) {
                return JsonOut.cut(line.strip(), MAX_CRASH_DETAIL_CHARS);
            }
        }
        return JsonOut.cut(lines[0].strip(), MAX_CRASH_DETAIL_CHARS);
    }

    /** A diagnostic with its sort keys: file index, compiled offset, javac's order. */
    private record Located(int file, long offset, int order, Diagnostic diagnostic) {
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
            return classes;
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

    /** One compiled text; its URI ends in the player's file name, which javac matches to the public class. */
    private static final class PlayerSource extends SimpleJavaFileObject {
        private final int index;
        private final String fileName;
        private final String text;
        private final SourceMap map;

        PlayerSource(int index, String fileName, String text, SourceMap map) {
            super(URI.create("string:///" + fileName), Kind.SOURCE);
            this.index = index;
            this.fileName = fileName;
            this.text = text;
            this.map = map;
        }

        int index() {
            return index;
        }

        String fileName() {
            return fileName;
        }

        SourceMap map() {
            return map;
        }

        String text() {
            return text;
        }

        @Override
        public CharSequence getCharContent(boolean ignoreEncodingErrors) {
            return text;
        }
    }
}
