package s2spike;

import farmbots.api.Drone;
import farmbots.api.Farm;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.PrintStream;
import java.lang.management.ManagementFactory;
import java.lang.module.ResolvedModule;
import java.lang.reflect.InvocationTargetException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Path;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import s2spike.PlayerCompiler.Compilation;
import s2spike.PlayerCompiler.PlayerDiagnostic;
import s2spike.PlayerCompiler.Verdict;

/**
 * Spike S2: one JVM process compiles, gates, defines and runs a player program and reports where the
 * time went. Modes:
 * <pre>
 *   measure [iterations]  the benchmark program per iteration, one JSON line each (iteration 1 is cold)
 *   corpus                the Gate corpus; exits 1 unless every case has its expected outcome
 *   train                 corpus, then one measure: the workload recorded into the AppCDS archive
 * </pre>
 */
public final class S2Spike {
    private static final int FARM_SIZE = 5;
    private static final String USAGE = "usage: java -p dist -m s2spike [measure [iterations] | corpus | train]";

    private S2Spike() {
    }

    public static void main(String[] args) throws IOException, ReflectiveOperationException {
        PhaseClock clock = new PhaseClock();
        long mainEpochMs = System.currentTimeMillis();
        String mode = args.length == 0 ? "measure" : args[0];
        switch (mode) {
            case "measure" -> measure(clock, mainEpochMs, iterations(args));
            case "corpus" -> exitUnless(runCorpus());
            case "train" -> {
                boolean corpusPassed = runCorpus();
                measure(new PhaseClock(), mainEpochMs, 1);
                exitUnless(corpusPassed);
            }
            default -> fail(USAGE);
        }
    }

    /** Compile, gate, define and run the benchmark program; iteration 1 in a fresh JVM is the cold number. */
    private static void measure(PhaseClock clock, long mainEpochMs, int iterations) throws IOException, ReflectiveOperationException {
        Path engineJar = engineJar();
        for (int iteration = 1; iteration <= iterations; iteration++) {
            if (iteration > 1) {
                clock.restart();
            }
            Compilation compilation = new PlayerCompiler(engineJar).compile(Corpus.BENCHMARK, clock);
            if (compilation.verdict() != Verdict.ACCEPTED) {
                throw new IllegalStateException("the benchmark program was rejected: " + compilation.diagnostics());
            }
            String playerOutput = runStrategy(compilation.classes());
            clock.phaseDone("defineRun");
            Map<String, Object> line = new LinkedHashMap<>();
            line.put("mode", "measure");
            line.put("iteration", iteration);
            line.put("phasesMs", clock.phasesMs());
            line.put("playerOutput", playerOutput.strip());
            if (iteration == 1) {
                line.putAll(processFacts(mainEpochMs));
            }
            System.out.println(json(line));
        }
    }

    /** Runs every corpus case in this JVM; true when each produced its expected outcome. */
    private static boolean runCorpus() throws IOException {
        PlayerCompiler compiler = new PlayerCompiler(engineJar());
        List<Map<String, Object>> results = new ArrayList<>();
        int passed = 0;
        for (Corpus.Case testCase : Corpus.CASES) {
            Corpus.Observation observed = observe(compiler, testCase.source());
            boolean pass = testCase.expected().isMetBy(observed, testCase.source());
            passed += pass ? 1 : 0;
            print(testCase, observed, pass);
            Map<String, Object> result = new LinkedHashMap<>();
            result.put("id", testCase.id());
            result.put("expected", testCase.expected().describe(testCase.source()));
            result.put("actual", observed.describe());
            result.put("message", observed.message());
            result.put("pass", pass);
            results.add(result);
        }
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("mode", "corpus");
        summary.put("passed", passed);
        summary.put("total", Corpus.CASES.size());
        summary.put("cases", results);
        System.out.println(json(summary));
        return passed == Corpus.CASES.size();
    }

    private static Corpus.Observation observe(PlayerCompiler compiler, String source) throws IOException {
        Compilation compilation = compiler.compile(source, PlayerCompiler.PhaseListener.NONE);
        if (compilation.verdict() != Verdict.ACCEPTED) {
            return Corpus.Observation.rejected(compilation.verdict(), compilation.diagnostics().get(0));
        }
        try {
            runStrategy(compilation.classes());
            return Corpus.Observation.ran();
        } catch (InvocationTargetException e) {
            return Corpus.Observation.crashed(String.valueOf(e.getCause()));
        } catch (ReflectiveOperationException e) {
            return Corpus.Observation.crashed(e.toString());
        }
    }

    /**
     * Defines the player's classes in a fresh loader and calls {@code new Strategy().run(drone, farm)}.
     * Returns what the player printed; the engine's own stdout stays reserved for result lines.
     */
    private static String runStrategy(Map<String, byte[]> classes) throws ReflectiveOperationException {
        Farm farm = new Farm(FARM_SIZE, FARM_SIZE);
        Drone drone = new Drone(farm);
        ByteArrayOutputStream console = new ByteArrayOutputStream();
        PrintStream engineOut = System.out;
        System.setOut(new PrintStream(console, true, StandardCharsets.UTF_8));
        try {
            Class<?> strategy = Class.forName(PlayerCompiler.CLASS_NAME, true, new PlayerClassLoader(classes));
            Object instance = strategy.getDeclaredConstructor().newInstance();
            strategy.getMethod("run", Drone.class, Farm.class).invoke(instance, drone, farm);
        } finally {
            System.setOut(engineOut);
        }
        return console.toString(StandardCharsets.UTF_8);
    }

    /** The jar the farmbots module was loaded from: player code compiles against exactly what runs. */
    private static Path engineJar() {
        Optional<ResolvedModule> engine = ModuleLayer.boot().configuration().findModule("farmbots");
        Optional<URI> location = engine.isPresent() ? engine.get().reference().location() : Optional.empty();
        if (location.isEmpty()) {
            throw new IllegalStateException("module farmbots must be on the module path");
        }
        return Path.of(location.get());
    }

    /** Process-level facts, read after the timed phases so that reading them does not perturb them. */
    private static Map<String, Object> processFacts(long mainEpochMs) {
        long started = System.nanoTime();
        long jvmStartEpochMs = ManagementFactory.getRuntimeMXBean().getStartTime();
        Map<String, Object> facts = new LinkedHashMap<>();
        facts.put("mainEpochMs", mainEpochMs);
        facts.put("jvmStartToMainMs", mainEpochMs - jvmStartEpochMs);
        facts.put("mxbeanMs", millis(System.nanoTime() - started));
        Optional<Duration> cpu = ProcessHandle.current().info().totalCpuDuration();
        if (cpu.isPresent()) {
            facts.put("cpuMs", cpu.get().toMillis());
        }
        return facts;
    }

    private static void print(Corpus.Case testCase, Corpus.Observation observed, boolean pass) {
        System.out.println((pass ? "PASS " : "FAIL ") + testCase.id() + ": " + observed.describe());
        if (!pass) {
            System.out.println("     expected " + testCase.expected().describe(testCase.source()));
        }
        PlayerDiagnostic diagnostic = observed.diagnostic();
        if (diagnostic != null && diagnostic.line() > 0) {
            String line = testCase.source().lines().skip(diagnostic.line() - 1L).findFirst().orElse("");
            System.out.println("     | " + line);
            System.out.println("     | " + caretPadding(line, diagnostic.column()) + "^ " + observed.message());
        }
    }

    /** Whitespace up to the column, copying tabs so the caret lines up under tabbed text. */
    private static String caretPadding(String line, int column) {
        StringBuilder padding = new StringBuilder();
        for (int i = 0; i < column - 1 && i < line.length(); i++) {
            padding.append(line.charAt(i) == '\t' ? '\t' : ' ');
        }
        return padding.toString();
    }

    private static int iterations(String[] args) {
        if (args.length < 2) {
            return 1;
        }
        try {
            int iterations = Integer.parseInt(args[1]);
            if (iterations >= 1) {
                return iterations;
            }
        } catch (NumberFormatException e) {
            // reported below with the usage line
        }
        fail(USAGE);
        return 0;
    }

    private static void exitUnless(boolean ok) {
        if (!ok) {
            System.exit(1);
        }
    }

    private static void fail(String message) {
        System.err.println(message);
        System.exit(2);
    }

    private static double millis(long nanos) {
        return Math.round(nanos / 10_000.0) / 100.0;
    }

    /** Just enough JSON for the result lines: maps, collections, strings, numbers and booleans. */
    private static String json(Object value) {
        if (value instanceof Map<?, ?> map) {
            StringBuilder out = new StringBuilder("{");
            for (Map.Entry<?, ?> entry : map.entrySet()) {
                out.append(out.length() > 1 ? "," : "").append(quote(String.valueOf(entry.getKey()))).append(':').append(json(entry.getValue()));
            }
            return out.append('}').toString();
        }
        if (value instanceof Collection<?> items) {
            StringBuilder out = new StringBuilder("[");
            for (Object item : items) {
                out.append(out.length() > 1 ? "," : "").append(json(item));
            }
            return out.append(']').toString();
        }
        if (value instanceof String text) {
            return quote(text);
        }
        if (value instanceof Number || value instanceof Boolean) {
            return String.valueOf(value);
        }
        throw new IllegalArgumentException("no JSON form for " + value);
    }

    private static String quote(String text) {
        StringBuilder out = new StringBuilder("\"");
        for (int i = 0; i < text.length(); i++) {
            char c = text.charAt(i);
            switch (c) {
                case '"' -> out.append("\\\"");
                case '\\' -> out.append("\\\\");
                case '\n' -> out.append("\\n");
                case '\r' -> out.append("\\r");
                case '\t' -> out.append("\\t");
                default -> {
                    if (c < 0x20) {
                        out.append(String.format("\\u%04x", (int) c));
                    } else {
                        out.append(c);
                    }
                }
            }
        }
        return out.append('"').toString();
    }

    /** Attributes the time since the previous phase boundary to the phase that just ended. */
    private static final class PhaseClock implements PlayerCompiler.PhaseListener {
        private final Map<String, Long> nanos = new LinkedHashMap<>();
        private long boundary = System.nanoTime();

        @Override
        public void phaseDone(String phase) {
            long now = System.nanoTime();
            nanos.put(phase, nanos.getOrDefault(phase, 0L) + now - boundary);
            boundary = now;
        }

        void restart() {
            nanos.clear();
            boundary = System.nanoTime();
        }

        Map<String, Object> phasesMs() {
            Map<String, Object> phases = new LinkedHashMap<>();
            for (Map.Entry<String, Long> phase : nanos.entrySet()) {
                phases.put(phase.getKey(), millis(phase.getValue()));
            }
            return phases;
        }
    }

    /**
     * A fresh loader per run. The player's classes are defined here before asking the parent, so a
     * stale Strategy.class on the engine's class path can never shadow them; everything else is
     * delegated to the engine's loader, where module encapsulation still applies.
     */
    private static final class PlayerClassLoader extends ClassLoader {
        private final Map<String, byte[]> classes;

        PlayerClassLoader(Map<String, byte[]> classes) {
            super("player", S2Spike.class.getClassLoader());
            this.classes = classes;
        }

        @Override
        protected Class<?> loadClass(String name, boolean resolve) throws ClassNotFoundException {
            byte[] bytes = classes.get(name);
            if (bytes == null) {
                return super.loadClass(name, resolve);
            }
            synchronized (getClassLoadingLock(name)) {
                Class<?> loaded = findLoadedClass(name);
                if (loaded == null) {
                    loaded = defineClass(name, bytes, 0, bytes.length);
                }
                if (resolve) {
                    resolveClass(loaded);
                }
                return loaded;
            }
        }
    }
}
