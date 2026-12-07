package farmbots.verify;

import farmbots.core.Diagnostic;
import farmbots.core.JsonOut;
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
import java.util.regex.Pattern;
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
 * Compiles the player's files in-process (port of spike S2; the Gate arrives in M1 step 3). Player
 * code is compiled in the unnamed module against the engine module, so it sees the JDK plus exactly
 * what {@code farmbots} exports; the class path is empty and annotation processing is off. Every file
 * gets {@code import farmbots.api.*; } on line 1 without a newline, and a strategy body is wrapped on
 * line 1 too, so javac's line numbers are the editor's. Diagnostics are in editor coordinates, errors
 * only, sorted by file (request order) and then position.
 */
public final class PlayerCompiler {
    /** Prepended to line 1 of every player file, without a newline. */
    public static final String IMPORT_PREFIX = "import farmbots.api.*; ";
    /** A strategy body sits between these two (blueprint "SourceMap"). */
    public static final String BODY_PREFIX = IMPORT_PREFIX + "public class Strategy { public void run(Drone drone, Farm farm) { ";
    public static final String BODY_SUFFIX = "\n} }";

    private static final String ENGINE_MODULE = "farmbots";
    // -g: line and local-variable tables, so runtime errors name the player's lines and variables.
    // -proc:none: no annotation-processor discovery, which costs time and would run foreign code.
    private static final List<String> OPTIONS = List.of("-g", "-proc:none", "--add-modules", ENGINE_MODULE);
    private static final String CRASH_CODE = "compiler.crash";
    private static final int MAX_CRASH_DETAIL_CHARS = 200;
    private static final Pattern CRASH_CAUSE = Pattern.compile("[A-Za-z_$][\\w.$]*(Error|Exception)(: .*)?");

    /**
     * Bytecode by binary class name when there are no diagnostics, otherwise the diagnostics; and each
     * player file's SourceMap by file name, to place runtime errors in editor coordinates.
     */
    public record Compilation(List<Diagnostic> diagnostics, Map<String, byte[]> classes, Map<String, SourceMap> sourceMaps) {
        public Compilation {
            diagnostics = List.copyOf(diagnostics);
            classes = Collections.unmodifiableMap(new LinkedHashMap<>(classes));
            sourceMaps = Map.copyOf(sourceMaps);
        }

        public boolean ok() {
            return diagnostics.isEmpty();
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

    public Compilation compile(Wrapper wrapper, List<SourceFile> files) {
        List<PlayerSource> sources = new ArrayList<>();
        for (int i = 0; i < files.size(); i++) {
            SourceFile file = files.get(i);
            boolean body = wrapper == Wrapper.STRATEGY_BODY;
            String prefix = body ? BODY_PREFIX : IMPORT_PREFIX;
            String text = prefix + file.content() + (body ? BODY_SUFFIX : "");
            sources.add(new PlayerSource(i, file.name(), text, new SourceMap(file.content(), prefix.length())));
        }
        return javac(sources);
    }

    private Compilation javac(List<PlayerSource> sources) {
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
            boolean success;
            try {
                success = compiler.getTask(notes, memory, collector, OPTIONS, null, sources).call();
            } catch (RuntimeException | StackOverflowError e) {
                // javac can fail on pathological input: deep nesting overflows its recursive parser and attributor.
                return crashed(sources, e.toString());
            }
            List<Diagnostic> errors = errors(collector, sources);
            if (!success && errors.isEmpty()) {
                // javac reported an internal failure (for example a StackOverflowError on very deep nesting)
                // to its output instead of as a diagnostic.
                return crashed(sources, crashCause(notes.toString()));
            }
            return errors.isEmpty() ? new Compilation(List.of(), memory.classes(), maps(sources)) : new Compilation(errors, Map.of(), maps(sources));
        } catch (IOException e) {
            throw new UncheckedIOException("could not set up the player compiler", e);
        }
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

    private static Compilation crashed(List<PlayerSource> sources, String detail) {
        return new Compilation(List.of(new Diagnostic(CRASH_CODE, sources.get(0).fileName(), 1, 1, 1, 1,
                "The compiler could not handle this code; simplify deeply nested code. (" + detail + ")", null, null)), Map.of(), maps(sources));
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

        @Override
        public CharSequence getCharContent(boolean ignoreEncodingErrors) {
            return text;
        }
    }
}
