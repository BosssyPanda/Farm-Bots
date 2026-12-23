package farmbots.test;

import java.lang.reflect.InvocationTargetException;
import java.util.ArrayList;
import java.util.List;

/**
 * Runs the engine test classes (scripts/engine-test.mjs). Prints one PASS or FAIL line per test and a
 * summary; exits 1 when any test fails. {@code --only A,B} (npm run engine:test -- --only A,B) runs just
 * the named classes, in run order, so a session can iterate without the timing-bound ones; an unknown name
 * or another argument exits 2 with the classes listed. Each class registers its tests through its static
 * {@code register(TestKit)} method, and its name is its class's simple name.
 */
public final class AllTests {
    static final String ONLY = "--only";
    private static final int EXIT_USAGE = 2;

    /** Every test class, in run order. */
    private static final List<Class<?>> SUITES = List.of(BudgetTests.class, WorldTests.class, FrameRecorderTests.class, OutputTests.class,
            EnvelopeTests.class, MiniJsonTests.class, RunRequestTests.class, WatchdogTests.class, RunSessionTests.class, PlayerCompilerTests.class,
            AllowListTests.class, GateTests.class, StructureRulesTests.class, CorpusTests.class, RunCommandTests.class, CaseRngTests.class,
            CaseLoaderTests.class, ShelfLedgerTests.class, ReplayFrameTests.class, CheckDslTests.class, ObjectiveSpecTests.class, HarnessTests.class,
            LoopEvidenceTests.class, PlotDataTests.class, ContentTests.class, ContentToolTests.class, StepToolTests.class, KeyToolTests.class, DrillCommandTests.class, StepTests.class, ObjectiveRunTests.class,
<<<<<<< HEAD
            DeterminismTests.class, RunnerTests.class, VisibleCallTests.class, EngineRulesTests.class, FilesTests.class, WrongTilesTests.class, RepairerTests.class);
=======
            DeterminismTests.class, RunnerTests.class, VisibleCallTests.class, EngineRulesTests.class, FilesTests.class, WrongTilesTests.class, FarmTests.class,
            DesignSketchTests.class);
>>>>>>> sprint/farm-field

    private AllTests() {
    }

    /** The test classes the arguments select: every one, or with {@code --only A,B} the named ones, in run order. */
    static List<Class<?>> select(String[] args) {
        if (args.length == 0) {
            return SUITES;
        }
        if (args.length != 2 || !ONLY.equals(args[0])) {
            throw new IllegalArgumentException("usage: AllTests [" + ONLY + " TestClass[,TestClass...]]");
        }
        List<String> known = new ArrayList<>();
        for (Class<?> suite : SUITES) {
            known.add(suite.getSimpleName());
        }
        List<String> wanted = List.of(args[1].split(",", -1));
        List<String> unknown = new ArrayList<>();
        for (String name : wanted) {
            if (!known.contains(name)) {
                unknown.add(name.isEmpty() ? "(an empty name)" : name);
            }
        }
        if (!unknown.isEmpty()) {
            throw new IllegalArgumentException("no test class " + String.join(", ", unknown) + "; the classes are " + String.join(", ", known));
        }
        List<Class<?>> selected = new ArrayList<>();
        for (Class<?> suite : SUITES) {
            if (wanted.contains(suite.getSimpleName())) {
                selected.add(suite);
            }
        }
        return List.copyOf(selected);
    }

    public static void main(String[] args) throws ReflectiveOperationException {
        List<Class<?>> suites;
        try {
            suites = select(args);
        } catch (IllegalArgumentException e) {
            System.out.println("AllTests: " + e.getMessage());
            System.exit(EXIT_USAGE);
            return;
        }
        TestKit kit = new TestKit();
        for (Class<?> suite : suites) {
            try {
                suite.getDeclaredMethod("register", TestKit.class).invoke(null, kit);
            } catch (InvocationTargetException e) {
                // register only adds tests, and each test catches its own failures: this is a broken class.
                throw new IllegalStateException(suite.getSimpleName() + ".register failed", e.getCause());
            }
        }
        String subset = suites.size() < SUITES.size() ? " (only " + String.join(", ", names(suites)) + ")" : "";
        System.out.println("AllTests: " + kit.passed() + " passed, " + kit.failed() + " failed" + subset);
        System.exit(kit.failed() == 0 ? 0 : 1);
    }

    private static List<String> names(List<Class<?>> suites) {
        List<String> names = new ArrayList<>();
        for (Class<?> suite : suites) {
            names.add(suite.getSimpleName());
        }
        return names;
    }
}
