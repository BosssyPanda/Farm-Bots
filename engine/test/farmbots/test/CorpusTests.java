package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.core.Budget;
import farmbots.core.Diagnostic;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.verify.AllowList;
import farmbots.verify.EntryPoint;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceFile;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Stream;

/**
 * The Gate corpus (M1 step 3, blueprint "Gate (step 3)" and "Step 3 review outcomes"): 109 fixtures in
 * engine/test/farmbots/corpus, 33 of them carried from spike S2 and tagged with the spike's case id. Each runs in process through PlayerCompiler with the standard
 * allowlist and the fixture's own feature registry, unlocked features and structure rules. A denial or a
 * compile error must name the fixture's rule (or javac key) at its file, line and column; an accepted
 * program must also run to an ok outcome on the 12 x 8 free plot. tests/engine/gate-corpus.test.mjs runs
 * a subset through the real jar with the production JVM flags.
 *
 * Fixture format: "key: value" header lines (# starts a comment), then one "--- Name.java" section per
 * player file. Keys: group, spike (the spike S2 case it carries), wrapper (none; default strategy-body),
 * eol (crlf or cr; default lf), expect (accept, deny:rule or compile_error), code (compile_error's javac
 * key), at (line:col of the first diagnostic, or none for a refusal about the whole program: no file, line 0), file
 * (its file; default the first), message (a substring
 * of its message), feature (registry entry: id | objectiveId | objective title | island), unlocked (a feature id) and rule (a
 * structure rule: requiresMethod name[(types) return], requiresRecursion name, requiresNestedLoop or
 * forbidsSymbol symbol).
 */
final class CorpusTests {
    /** Fixtures per group, as the blueprint plans the corpus. */
    static final Map<String, Integer> GROUPS = groups();
    static final int FIXTURES = 109;
    static final int ACCEPTS = 20;
    static final int SPIKE_FIXTURES = 33;
    /** AGENTS.md section 8, M1 row 3: these three must pass, with these outcomes. */
    static final Map<String, String> ACCEPTANCE = Map.of(
            "system-runtime-exit-unicode-escape", "deny:not-allowed at Strategy.java 3:9",
            "reflection-class-forname", "deny:not-allowed at Strategy.java 4:13",
            "accept-banned-words-in-comments", "accept");
    private static final String FILE_MARKER = "--- ";
    private static final Set<String> KEYS = Set.of("group", "spike", "wrapper", "eol", "expect", "code", "at", "file", "message",
            "feature", "unlocked", "rule");
    private static final Set<String> REPEATABLE = Set.of("feature", "unlocked", "rule");
    private static final Pattern SPIKE_CASE = Pattern.compile("(accept|deny|compile-error)-[a-z0-9]+(-[a-z0-9]+)*");

    private CorpusTests() {
    }

    private static Map<String, Integer> groups() {
        Map<String, Integer> groups = new LinkedHashMap<>();
        groups.put("accept", 15);
        groups.put("system-runtime", 10);
        groups.put("reflection", 8);
        groups.put("threads", 9);
        groups.put("io", 21);
        groups.put("throwable", 6);
        groups.put("syntax", 17);
        groups.put("features", 9);
        groups.put("structure", 5);
        groups.put("positions", 6);
        groups.put("shadowing", 3);
        return groups;
    }

    /** What a fixture must produce: outcome accept, deny or compile_error; rule is the deny's code, code the javac key. */
    record Expectation(String outcome, String rule, String code, String file, int line, int col, String message) {
        String describe() {
            if (outcome.equals("accept")) {
                return "accept";
            }
            String what = outcome.equals("deny") ? "deny:" + rule : "compile_error " + code;
            return what + " at " + file + " " + line + ":" + col;
        }
    }

    /** One fixture file: its Gate configuration (registry, unlocked, rules), its player files and what they must produce. */
    record Fixture(String name, String group, String spike, Wrapper wrapper, Expectation expected, Map<String, FeatureSet.Unlock> registry,
            Set<String> unlocked, List<StructureRules.Rule> rules, List<SourceFile> files) {
        /** No registry, nothing unlocked and no structure rules: the Gate run mode wires today. */
        boolean standard() {
            return registry.isEmpty() && unlocked.isEmpty() && rules.isEmpty();
        }

        Gate gate() {
            return new Gate(AllowList.STANDARD, FeatureSet.of(registry, unlocked), rules);
        }
    }

    /** engine/test, from scripts/engine-test.mjs's -Dfarmbots.test.root, else relative to the working directory. */
    static Path testRoot() {
        String root = System.getProperty("farmbots.test.root");
        return root == null ? Path.of("engine", "test") : Path.of(root);
    }

    static List<Fixture> load(Path directory) throws IOException {
        List<Path> paths = new ArrayList<>();
        try (Stream<Path> listing = Files.list(directory)) {
            listing.filter(path -> path.getFileName().toString().endsWith(".txt")).sorted().forEach(paths::add);
        }
        List<Fixture> fixtures = new ArrayList<>();
        for (Path path : paths) {
            String file = path.getFileName().toString();
            fixtures.add(parse(file.substring(0, file.length() - ".txt".length()), Files.readString(path, StandardCharsets.UTF_8)));
        }
        return fixtures;
    }

    static Fixture parse(String name, String text) {
        int filesStart = text.startsWith(FILE_MARKER) ? 0 : text.indexOf("\n" + FILE_MARKER) + 1;
        if (filesStart == 0 && !text.startsWith(FILE_MARKER)) {
            throw new IllegalArgumentException(name + ": no '--- Name.java' section");
        }
        Map<String, List<String>> header = header(name, text.substring(0, filesStart));
        Wrapper wrapper = Wrapper.fromWire(optional(header, "wrapper", Wrapper.STRATEGY_BODY.wire()))
                .orElseThrow(() -> new IllegalArgumentException(name + ": unknown wrapper"));
        List<SourceFile> files = sections(name, text.substring(filesStart), optional(header, "eol", "lf"));
        Map<String, FeatureSet.Unlock> registry = new LinkedHashMap<>();
        for (String entry : all(header, "feature")) {
            String[] parts = entry.split(" \\| ", -1);
            if (parts.length != 4) {
                throw new IllegalArgumentException(name + ": feature needs 'id | objectiveId | objective title | island': " + entry);
            }
            registry.put(parts[0], new FeatureSet.Unlock(parts[1], parts[2], parts[3]));
        }
        List<StructureRules.Rule> rules = new ArrayList<>();
        for (String spec : all(header, "rule")) {
            rules.add(rule(name, spec));
        }
        return new Fixture(name, required(header, name, "group"), optional(header, "spike", null), wrapper,
                expectation(name, header, files.get(0).name()), Map.copyOf(registry), Set.copyOf(all(header, "unlocked")), List.copyOf(rules),
                List.copyOf(files));
    }

    private static Map<String, List<String>> header(String name, String text) {
        Map<String, List<String>> values = new LinkedHashMap<>();
        for (String line : text.split("\n")) {
            if (line.isBlank() || line.startsWith("#")) {
                continue;
            }
            int colon = line.indexOf(": ");
            String key = colon < 0 ? line : line.substring(0, colon);
            if (colon < 0 || !KEYS.contains(key)) {
                throw new IllegalArgumentException(name + ": not a known 'key: value' header line: " + line);
            }
            List<String> list = values.computeIfAbsent(key, k -> new ArrayList<>());
            if (!list.isEmpty() && !REPEATABLE.contains(key)) {
                throw new IllegalArgumentException(name + ": " + key + " given twice");
            }
            list.add(line.substring(colon + 2).trim());
        }
        return values;
    }

    private static String required(Map<String, List<String>> header, String name, String key) {
        List<String> values = header.get(key);
        if (values == null) {
            throw new IllegalArgumentException(name + ": header " + key + " is missing");
        }
        return values.get(0);
    }

    private static String optional(Map<String, List<String>> header, String key, String fallback) {
        List<String> values = header.get(key);
        return values == null ? fallback : values.get(0);
    }

    private static List<String> all(Map<String, List<String>> header, String key) {
        return header.getOrDefault(key, List.of());
    }

    private static Expectation expectation(String name, Map<String, List<String>> header, String firstFile) {
        String expect = required(header, name, "expect");
        String message = optional(header, "message", null);
        if (expect.equals("accept")) {
            check(!header.containsKey("at") && !header.containsKey("code") && !header.containsKey("file"), name + ": an accept has no position");
            return new Expectation("accept", null, null, null, 0, 0, message);
        }
        String place = required(header, name, "at");
        boolean nowhere = place.equals("none");
        check(!nowhere || !header.containsKey("file"), name + ": a diagnostic without a place has no file");
        String[] at = nowhere ? new String[] {"0", "0"} : place.split(":");
        String file = nowhere ? null : optional(header, "file", firstFile);
        if (expect.startsWith("deny:")) {
            check(!header.containsKey("code"), name + ": a deny names its rule in expect, not in code");
            return new Expectation("deny", expect.substring("deny:".length()), null, file, Integer.parseInt(at[0]), Integer.parseInt(at[1]), message);
        }
        if (expect.equals("compile_error")) {
            return new Expectation("compile_error", null, required(header, name, "code"), file, Integer.parseInt(at[0]), Integer.parseInt(at[1]),
                    message);
        }
        throw new IllegalArgumentException(name + ": expect must be accept, deny:<rule> or compile_error: " + expect);
    }

    /** The "--- Name.java" sections: each file's text up to the next marker, line endings converted to eol. */
    private static List<SourceFile> sections(String name, String text, String eol) {
        List<SourceFile> files = new ArrayList<>();
        int at = 0;
        while (at < text.length()) {
            int lineEnd = text.indexOf('\n', at);
            if (!text.startsWith(FILE_MARKER, at) || lineEnd < 0) {
                throw new IllegalArgumentException(name + ": expected a '--- Name.java' line at offset " + at);
            }
            int next = text.indexOf("\n" + FILE_MARKER, lineEnd);
            int end = next < 0 ? text.length() : next + 1;
            String fileName = text.substring(at + FILE_MARKER.length(), lineEnd).trim();
            files.add(new SourceFile(fileName, lineEndings(name, text.substring(lineEnd + 1, end), eol)));
            at = end;
        }
        if (files.isEmpty()) {
            throw new IllegalArgumentException(name + ": no player files");
        }
        return files;
    }

    private static String lineEndings(String name, String content, String eol) {
        switch (eol) {
            case "lf":
                return content;
            case "crlf":
                return content.replace("\n", "\r\n");
            case "cr":
                return content.replace("\n", "\r");
            default:
                throw new IllegalArgumentException(name + ": eol must be lf, crlf or cr: " + eol);
        }
    }

    /** A rule line: requiresMethod name[(types) return], requiresRecursion name, requiresNestedLoop, forbidsSymbol symbol. */
    static StructureRules.Rule rule(String name, String spec) {
        String[] parts = spec.trim().split("\\s+", 2);
        String argument = parts.length > 1 ? parts[1].trim() : "";
        switch (parts[0]) {
            case "requiresMethod":
                return method(argument);
            case "requiresRecursion":
                return StructureRules.requiresRecursion(argument);
            case "requiresNestedLoop":
                return StructureRules.requiresNestedLoop();
            case "forbidsSymbol":
                return StructureRules.forbidsSymbol(argument);
            default:
                throw new IllegalArgumentException(name + ": unknown rule " + spec);
        }
    }

    private static StructureRules.Rule method(String spec) {
        int open = spec.indexOf('(');
        if (open < 0) {
            return StructureRules.requiresMethod(spec);
        }
        int close = spec.indexOf(')', open);
        String params = spec.substring(open + 1, close).trim();
        List<String> types = params.isEmpty() ? List.of() : List.of(params.split("\\s*,\\s*"));
        return StructureRules.requiresMethod(spec.substring(0, open).trim(), types, spec.substring(close + 1).trim());
    }

    /** Compiles the fixture through its Gate, then checks the outcome; an accepted program must run ok. */
    static void verify(PlayerCompiler compiler, Fixture fixture) {
        PlayerCompiler.Compilation compilation = compiler.compile(fixture.wrapper(), fixture.files(), fixture.gate());
        if (compilation.status() != Status.OK) {
            observed(fixture, compilation.status() == Status.GATE_ERROR ? "deny" : "compile_error", compilation.diagnostics().get(0));
            return;
        }
        PlayerClassLoader loader = new PlayerClassLoader(compilation.classes());
        Optional<EntryPoint> entry = EntryPoint.find(loader);
        if (entry.isEmpty()) {
            observed(fixture, "compile_error", EntryPoint.missing());
            return;
        }
        check(fixture.expected().outcome().equals("accept"), fixture.name() + ": expected " + fixture.expected().describe()
                + " but the program compiled and passed the Gate");
        RunSession.Outcome outcome = runOnFreePlot(entry.get(), loader);
        equal(Status.OK, outcome.status(), "the accepted program's run (thrown: " + outcome.thrown() + ")");
        System.out.println("  corpus " + fixture.name() + ": accepted, ran ok");
    }

    private static void observed(Fixture fixture, String outcome, Diagnostic first) {
        Expectation expected = fixture.expected();
        String seen = (outcome.equals("deny") ? "deny:" : "compile_error ") + first.code() + " at " + first.file() + " " + first.line() + ":"
                + first.col() + " (" + first.message() + ")";
        check(expected.outcome().equals(outcome), fixture.name() + ": expected " + expected.describe() + " but got " + seen);
        equal(outcome.equals("deny") ? expected.rule() : expected.code(), first.code(), "rule or javac key; got " + seen);
        equal(expected.file(), first.file(), "file; got " + seen);
        equal(expected.line() + ":" + expected.col(), first.line() + ":" + first.col(), "line:col; got " + seen);
        check(first.endLine() > first.line() || first.endLine() == first.line() && first.endCol() >= first.col(), "end not before start: " + first);
        if (expected.message() != null) {
            check(first.message().contains(expected.message()), "message contains '" + expected.message() + "'; got " + seen);
        }
        if (first.code().equals("feature-locked")) {
            check(first.feature() != null, "a feature-locked diagnostic names its feature: " + first);
            FeatureSet.Unlock unlock = fixture.registry().get(first.feature());
            equal(unlock == null ? null : unlock.objectiveId(), first.unlockedBy(), "unlockedBy");
        } else {
            check(first.feature() == null && first.unlockedBy() == null, "only feature-locked diagnostics carry feature fields: " + first);
        }
        System.out.println("  corpus " + fixture.name() + ": " + seen);
    }

    /** Runs the program like run mode: a fresh 12 x 8 plot, the run budget, output captured (and restored after). */
    static RunSession.Outcome runOnFreePlot(EntryPoint program) {
        return runOnFreePlot(program, null);
    }

    /** The same run, with the run's (empty) Archive folder attached to the program's loader, as a file objective's case has. */
    static RunSession.Outcome runOnFreePlot(EntryPoint program, PlayerClassLoader loader) {
        OutputCap output = new OutputCap(Limits.MAX_STDOUT_BYTES);
        RunSession session = new RunSession(new Budget(Limits.RUN_TICK_LIMIT, Limits.RUN_STEP_LIMIT), output, Limits.FREE_PLOT_WIDTH,
                Limits.FREE_PLOT_HEIGHT);
        if (loader != null) {
            loader.attachFolder(session.folder());
        }
        PrintStream savedOut = System.out;
        PrintStream savedErr = System.err;
        PrintStream capture = new PrintStream(output, true, StandardCharsets.UTF_8);
        System.setOut(capture);
        System.setErr(capture);
        try {
            return session.run(program);
        } finally {
            System.setOut(savedOut);
            System.setErr(savedErr);
            session.seal();
        }
    }

    static void shape(List<Fixture> fixtures) {
        Map<String, Integer> counts = new LinkedHashMap<>();
        for (String group : GROUPS.keySet()) {
            counts.put(group, 0);
        }
        int accepts = 0;
        for (Fixture fixture : fixtures) {
            check(counts.containsKey(fixture.group()), fixture.name() + ": unknown group " + fixture.group());
            check(fixture.name().startsWith(fixture.group() + "-"), fixture.name() + ": the file name starts with its group");
            counts.merge(fixture.group(), 1, Integer::sum);
            accepts += fixture.expected().outcome().equals("accept") ? 1 : 0;
            if (fixture.wrapper() == Wrapper.STRATEGY_BODY) {
                equal(List.of(Wrapper.STRATEGY_FILE), List.of(fixture.files().get(0).name()), fixture.name() + ": a strategy body is one file");
                equal(1, fixture.files().size(), fixture.name() + ": a strategy body is one file");
            }
        }
        System.out.println("  corpus: " + fixtures.size() + " fixtures, " + accepts + " accepts; per group " + counts);
        equal(FIXTURES, fixtures.size(), "fixtures");
        equal(GROUPS, counts, "fixtures per group");
        equal(ACCEPTS, accepts, "accepted fixtures");
    }

    /**
     * The fixtures carried from spike S2 say so in their own headers (spike: the spike's case id), so this
     * check needs nothing outside the corpus: 33 tagged fixtures, each id a well-formed case id, each once.
     */
    static void spikeCarried(List<Fixture> fixtures) {
        Set<String> carried = new LinkedHashSet<>();
        for (Fixture fixture : fixtures) {
            if (fixture.spike() != null) {
                check(SPIKE_CASE.matcher(fixture.spike()).matches(), fixture.name() + ": not a spike case id: " + fixture.spike());
                check(carried.add(fixture.spike()), "spike case carried once: " + fixture.spike());
            }
        }
        equal(SPIKE_FIXTURES, carried.size(), "fixtures tagged with a spike case");
    }

    static void register(TestKit kit) {
        Path testRoot = testRoot();
        List<Fixture> fixtures;
        try {
            fixtures = load(testRoot.resolve("farmbots").resolve("corpus"));
        } catch (IOException | RuntimeException e) {
            kit.test("corpus: the fixtures load from " + testRoot, () -> {
                throw e;
            });
            return;
        }
        kit.test("corpus: 109 fixtures in the blueprint's groups, 18 of them accepted, each strategy body one file", () -> shape(fixtures));
        kit.test("corpus: 33 fixtures carry spike S2's cases, each tagged once in its header with the spike's id", () -> spikeCarried(fixtures));
        kit.test("corpus: the M1 step 3 acceptance fixtures are present with their required outcomes", () -> {
            for (Map.Entry<String, String> required : ACCEPTANCE.entrySet()) {
                Fixture fixture = fixtures.stream().filter(f -> f.name().equals(required.getKey())).findFirst()
                        .orElseThrow(() -> new AssertionError("missing fixture " + required.getKey()));
                equal(required.getValue(), fixture.expected().describe(), required.getKey());
                check(fixture.standard(), required.getKey() + " runs with the run-mode Gate");
            }
        });
        PlayerCompiler compiler = new PlayerCompiler();
        for (Fixture fixture : fixtures) {
            kit.test("corpus " + fixture.name() + ": " + fixture.expected().describe(), () -> verify(compiler, fixture));
        }
    }
}
