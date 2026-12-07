package farmbots.test;

/**
 * Runs every engine test suite (scripts/engine-test.mjs). Prints one PASS or FAIL line per test and a
 * summary; exits 1 when any test fails.
 */
public final class AllTests {
    private AllTests() {
    }

    public static void main(String[] args) {
        TestKit kit = new TestKit();
        BudgetTests.register(kit);
        WorldTests.register(kit);
        FrameRecorderTests.register(kit);
        OutputTests.register(kit);
        EnvelopeTests.register(kit);
        MiniJsonTests.register(kit);
        RunRequestTests.register(kit);
        WatchdogTests.register(kit);
        RunSessionTests.register(kit);
        PlayerCompilerTests.register(kit);
        AllowListTests.register(kit);
        GateTests.register(kit);
        StructureRulesTests.register(kit);
        CorpusTests.register(kit);
        RunCommandTests.register(kit);
        CaseRngTests.register(kit);
        CaseLoaderTests.register(kit);
        ShelfLedgerTests.register(kit);
        CheckDslTests.register(kit);
        ObjectiveSpecTests.register(kit);
        HarnessTests.register(kit);
        DrillCommandTests.register(kit);
        DeterminismTests.register(kit);
        EngineRulesTests.register(kit);
        System.out.println("AllTests: " + kit.passed() + " passed, " + kit.failed() + " failed");
        System.exit(kit.failed() == 0 ? 0 : 1);
    }
}
