package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;

/**
 * The engine test runner itself (M1 step 5a fix round 1): AllTests runs every test class, or with
 * {@code --only A,B} (npm run engine:test -- --only A,B) just the named ones, so a session can iterate
 * without the timing-bound classes. Class names come from the classes, never from a hand-typed list.
 */
final class RunnerTests {
    private RunnerTests() {
    }

    private static List<String> names(List<Class<?>> suites) {
        List<String> names = new ArrayList<>();
        for (Class<?> suite : suites) {
            names.add(suite.getSimpleName());
        }
        return names;
    }

    static void register(TestKit kit) {
        kit.test("runner: with no arguments AllTests runs every test class once; --only A,B runs those, in run order", () -> {
            List<String> all = names(AllTests.select(new String[0]));
            equal(all.size(), new HashSet<>(all).size(), "each class once: " + all);
            check(all.contains("BudgetTests") && all.contains("RunnerTests") && all.contains("EngineRulesTests"), "the classes: " + all);
            equal(List.of("BudgetTests", "GateTests"), names(AllTests.select(new String[] {AllTests.ONLY, "GateTests,BudgetTests"})), "run order");
        });

        kit.test("runner: --only refuses an unknown class and lists the classes; an empty name or other arguments are usage errors", () -> {
            String unknown = thrown(IllegalArgumentException.class, () -> AllTests.select(new String[] {AllTests.ONLY, "BudgetTests,NoSuchTests"}))
                    .getMessage();
            check(unknown.startsWith("no test class NoSuchTests; the classes are BudgetTests, "), unknown);
            thrown(IllegalArgumentException.class, () -> AllTests.select(new String[] {AllTests.ONLY, "BudgetTests,"}));
            thrown(IllegalArgumentException.class, () -> AllTests.select(new String[] {AllTests.ONLY}));
            thrown(IllegalArgumentException.class, () -> AllTests.select(new String[] {"--fast"}));
        });
    }
}
