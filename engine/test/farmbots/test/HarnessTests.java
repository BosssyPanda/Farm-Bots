package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;

import farmbots.core.Budget;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Plot;
import farmbots.core.Rehearsal;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.CaseRng;
import farmbots.harness.Check;
import farmbots.harness.Harness;
import farmbots.harness.Verdict;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.lang.management.ManagementFactory;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.atomic.AtomicLong;
import java.util.concurrent.atomic.AtomicReference;

/**
 * The hidden-test harness (M1 step 4; AGENTS.md §5.3; blueprint A6, D10): caseCount cases from
 * CaseRng.forCase, each on a fresh loader with the 200k-step cap first and 250 ms as a safety net; the
 * first failing case per check in plain words (R5); ops summed into the verdict; a run that runs out of
 * time ends as time_limit with the partial verdict.
 */
final class HarnessTests {
    private static final Check PASS = new Check("always", "Always", (state, result) -> result.pass());

    private HarnessTests() {
    }

    static String loadNote(long millis) {
        return "wall " + millis + " ms; 1-min load " + String.format(java.util.Locale.ROOT, "%.1f",
                ManagementFactory.getOperatingSystemMXBean().getSystemLoadAverage()) + " on " + Runtime.getRuntime().availableProcessors() + " cores";
    }

    /** Ten cases whose plot is width (index == slow ? 3 : 4) by 2: program code can single out one case by farm.width(). */
    static AdHocSpec singling(int slow, Check... checks) {
        return AdHocSpec.of(checks).withCases(10, (rng, index) -> new Case("case " + index, Plot.of(index == slow ? 3 : 4, 2), Call.run()));
    }

    static void register(TestKit kit) {
        kit.test("harness: every case runs on a fresh loader: a static counter in Strategy is 1 in each of 12 cases", () -> {
            Check one = new Check("fresh", "Not fresh", (state, result) -> {
                if (state.returnedInt() == 1) {
                    result.pass();
                } else {
                    result.fail("count() returned " + state.returnedInt());
                }
            });
            AdHocSpec spec = AdHocSpec.of(one).withCases(12, (rng, index) -> new Case("case " + index, Plot.of(1, 1), Call.method("count")))
                    .withRules(StructureRules.requiresMethod("count", List.of(), "int", StructureRules.Caller.HARNESS));
            Verdict verdict = HarnessRuns.file(spec, "public class Strategy {\n    static int n;\n\n    public int count() {\n        n++;\n        return n;\n"
                    + "    }\n}\n").verdict();
            check(verdict.passed(), "statics start over in every case: " + verdict.toJson());
        });

        kit.test("harness: case i is built from CaseRng.forCase(seed, objective, i), in order, and runs after the cases before it", () -> {
            List<String> labels = new ArrayList<>();
            Check record = new Check("record", "Record", (state, result) -> {
                labels.add(state.label());
                result.pass();
            });
            FixtureSpecs.ShelfSort fixture = new FixtureSpecs.ShelfSort();
            AdHocSpec spec = AdHocSpec.of(record).withCases(fixture.caseCount(), (rng, index) -> fixture.makeCase(rng, index));
            HarnessRuns.body(spec, "Shelf shelf = farm.shelf();\n");
            List<String> expected = new ArrayList<>();
            for (int i = 0; i < fixture.caseCount(); i++) {
                expected.add(fixture.makeCase(CaseRng.forCase(HarnessRuns.SEED, "ad-hoc", i), i).label());
            }
            equal(expected, labels, "labels");
        });

        kit.test("harness: the first failing case per check is reported in plain words: the category and one counterexample (R5)", () -> {
            FixtureSpecs.ShelfSort spec = new FixtureSpecs.ShelfSort();
            Verdict verdict = HarnessRuns.body(spec, "Shelf shelf = farm.shelf();\nfor (int i = 0; i < 0; i++) {\n    for (int j = 0; j < 0; j++) {\n    }\n}\n")
                    .verdict();
            String first = null;
            for (int i = 0; i < spec.caseCount() && first == null; i++) {
                Case kase = spec.makeCase(CaseRng.forCase(HarnessRuns.SEED, spec.id(), i), i);
                int[] items = kase.plot().shelf();
                for (int k = 1; k < items.length; k++) {
                    if (items[k - 1] > items[k]) {
                        first = "Not sorted. For " + kase.label() + " the shelf ended as " + farmbots.harness.Values.list(items) + ".";
                        break;
                    }
                }
            }
            equal(first, ObjectiveSpecTests.named(verdict, "sorted").message(), "the first unsorted case");
            check(ObjectiveSpecTests.named(verdict, "swap-budget").passed(), "no swaps at all is within budget");
            equal(null, ObjectiveSpecTests.named(verdict, "swap-budget").message(), "a passed check has no message");
        });

        kit.test("harness: verdict.ops sums the compares, swaps and probes of every case", () -> {
            AtomicLong compares = new AtomicLong();
            AtomicLong swaps = new AtomicLong();
            Check sum = new Check("sum", "Sum", (state, result) -> {
                compares.addAndGet(state.compares());
                swaps.addAndGet(state.swaps());
                result.pass();
            });
            FixtureSpecs.ShelfSort fixture = new FixtureSpecs.ShelfSort();
            AdHocSpec spec = AdHocSpec.of(sum).withCases(fixture.caseCount(), (rng, index) -> fixture.makeCase(rng, index));
            Verdict verdict = HarnessRuns.body(spec, FixtureSpecs.SORT_REFERENCE).verdict();
            check(compares.get() > 0 && swaps.get() > 0, "the reference compares and swaps");
            equal(new Verdict.Ops(compares.get(), swaps.get(), 0), verdict.ops(), "ops");
        });

        kit.test("harness: verdict.cases counts the cases that passed every check, out of the objective's case count", () -> {
            Verdict all = HarnessRuns.body(singling(3, PASS), "drone.moveEast();\n").verdict();
            equal(new Verdict.Cases(10, 10), all.cases(), "every case passes");
            check(all.toJson().endsWith(",\"cases\":{\"passed\":10,\"total\":10}}"), "cases comes last in the JSON: " + all.toJson());

            Check wide = new Check("wide", "Too narrow", (state, result) -> {
                if (state.width() == 4) {
                    result.pass();
                } else {
                    result.fail("the field is " + state.width() + " wide");
                }
            });
            Verdict one = HarnessRuns.body(singling(3, PASS, wide), "drone.moveEast();\n").verdict();
            equal(new Verdict.Cases(9, 10), one.cases(), "case 3 fails one check");

            Verdict crashed = HarnessRuns.body(singling(5, PASS), "int zero = farm.width() - 3;\nint q = 6 / zero;\n").verdict();
            equal(new Verdict.Cases(9, 10), crashed.cases(), "a case that did not complete did not pass");
            check(!crashed.passed(), "the verdict fails");
        });

        kit.test("harness: a runtime error fails completes with its type, message and line; the other cases still run", () -> {
            AtomicLong evaluated = new AtomicLong();
            Check count = new Check("count", "Count", (state, result) -> {
                evaluated.incrementAndGet();
                result.pass();
            });
            Harness.Result result = HarnessRuns.body(singling(4, count), "int zero = farm.width() - 3;\nint q = 6 / zero;\n");
            equal(Status.OK, result.status(), "a case's runtime error is part of the verdict, not the run's status");
            Verdict.CheckVerdict completes = ObjectiveSpecTests.named(result.verdict(), Harness.COMPLETES);
            check(!completes.passed(), "completes fails");
            equal("Runtime error. For case 4 your code threw ArithmeticException (/ by zero) at line 2 of Strategy.java.", completes.message(), "message");
            equal(9L, evaluated.get(), "the checks judged the other nine cases");
            check(!result.verdict().passed(), "the verdict fails");
        });

        kit.test("harness: the 200,000-engine-call cap ends a case as Too slow, the same way every time", () -> {
            Harness.Result result = HarnessRuns.body(singling(0, PASS), "if (farm.width() == 3) {\n    while (true) {\n        farm.height();\n    }\n}\n");
            equal(Status.OK, result.status(), "status");
            equal("Too slow. For case 0 your code made more than 200,000 engine calls. A loop may never end.", ObjectiveSpecTests.named(result.verdict(), Harness.COMPLETES)
                    .message(), "message");
        });

        kit.test("harness: 250 ms is the safety net for a case that keeps calling the engine but too slowly to reach the step cap", () -> {
            long started = System.nanoTime();
            Harness.Result result = HarnessRuns.body(singling(2, PASS), "if (farm.width() == 3) {\n    while (true) {\n"
                    + "        for (int i = 0; i < 2000000; i++) {\n        }\n        drone.x();\n    }\n}\n");
            long millis = (System.nanoTime() - started) / 1_000_000;
            equal("Too slow. For case 2 your code ran longer than 0.25 seconds. A loop may never end.", ObjectiveSpecTests.named(result.verdict(), Harness.COMPLETES).message(),
                    "message (" + loadNote(millis) + ")");
            check(millis < 5_000, "the case stopped near 250 ms: " + loadNote(millis));
        });

        kit.test("harness: a busy computer that lets the player's program wait never fails a case: only the program's own computing time counts", () -> {
            // Every look at this clock finds 0.4 s gone, as when other programs hold the processor: the 250 ms are over at the watchdog's first look.
            AtomicLong looks = new AtomicLong();
            Harness harness = HarnessRuns.harness(singling(0, PASS), Wrapper.STRATEGY_BODY,
                    HarnessRuns.files("for (int i = 0; i < 2000; i++) {\n    drone.x();\n}\ndrone.moveEast();\n"), HarnessRuns.SEED, Limits.CASE_DEADLINE_MILLIS,
                    () -> System.nanoTime() + looks.incrementAndGet() * 400_000_000L);
            Rehearsal.run();
            Harness.Result result = harness.run();
            equal(null, ObjectiveSpecTests.named(result.verdict(), Harness.COMPLETES).message(), "no case was called too slow");
            equal(new Verdict.Cases(10, 10), result.verdict().cases(), "every case passed");
        });

        kit.test("harness: an out-of-memory case ends the run as memory_limit with the cases done so far", () -> {
            // A 60 s case deadline: under load the allocations can take longer than the 250 ms safety net,
            // which then classifies the case as Too slow first (a race, and only in tests: production
            // runs with -XX:+ExitOnOutOfMemoryError, so an out-of-memory run exits with code 3).
            Harness harness = HarnessRuns.harness(singling(1, PASS), Wrapper.STRATEGY_BODY, "if (farm.width() == 3) {\n    int[][] hog = new int[100000][];\n"
                    + "    for (int i = 0; i < hog.length; i++) {\n        hog[i] = new int[1000000];\n    }\n}\n", HarnessRuns.SEED, 60_000);
            Rehearsal.run();
            Harness.Result result = harness.run();
            equal(Status.MEMORY_LIMIT, result.status(), "status");
            equal("Out of memory. For case 1 your code used more memory than a run may.", ObjectiveSpecTests.named(result.verdict(), Harness.COMPLETES)
                    .message(), "message");
            check(!result.verdict().passed(), "the verdict fails");
        });

        kit.test("harness: D10: when the run's time runs out during a tick-free case, the run is time_limit with the partial verdict", () -> {
            AtomicLong evaluated = new AtomicLong();
            Check count = new Check("count", "Count", (state, result) -> {
                evaluated.incrementAndGet();
                result.pass();
            });
            Harness harness = HarnessRuns.harness(singling(1, count), Wrapper.STRATEGY_BODY, "if (farm.width() == 3) {\n    long n = 0;\n"
                    + "    for (long i = 0; i < 2000000000L; i++) {\n        n += i ^ (n >>> 3);\n    }\n    if (n == 42) {\n        drone.moveEast();\n"
                    + "    }\n}\n", HarnessRuns.SEED, Limits.CASE_DEADLINE_MILLIS);
            Rehearsal.run();
            AtomicReference<Harness.Result> outcome = new AtomicReference<>();
            Thread runner = new Thread(() -> outcome.set(harness.run()), "harness-test");
            long started = System.nanoTime();
            runner.start();
            Thread.sleep(300);
            harness.expire();
            Verdict hanging = harness.timeLimitVerdict();
            runner.join(60_000);
            long millis = (System.nanoTime() - started) / 1_000_000;
            check(!runner.isAlive(), "the case's loop ended: " + loadNote(millis));
            String tooSlow = "Too slow. For case 1 your code was still running when time ran out. A loop may never end.";
            equal(tooSlow, ObjectiveSpecTests.named(hanging, Harness.COMPLETES).message(), "the watchdog's partial verdict (" + loadNote(millis) + ")");
            check(!hanging.passed(), "partial verdicts fail");
            Harness.Result result = outcome.get();
            equal(Status.TIME_LIMIT, result.status(), "status (" + loadNote(millis) + ")");
            equal(tooSlow, ObjectiveSpecTests.named(result.verdict(), Harness.COMPLETES).message(), "the main thread's verdict");
            equal(1L, evaluated.get(), "only case 0 was judged: the rest never ran");
            equal(new Verdict.Cases(1, 10), hanging.cases(), "the watchdog's verdict: case 1 was cut off and 2-9 never ran");
            equal(new Verdict.Cases(1, 10), result.verdict().cases(), "the main thread's verdict counts the same");
        });

        kit.test("harness: R3 runtime evidence: deepest() counts a method's frames at sampled engine calls; a dead recursive branch shows 1", () -> {
            AtomicLong deepest = new AtomicLong();
            Check depth = new Check("depth", "Depth", (state, result) -> {
                deepest.accumulateAndGet(state.deepest("search"), Math::max);
                result.pass();
            });
            StructureRules.Rule find = StructureRules.requiresMethod("find", List.of("Ledger", "int"), "int", StructureRules.Caller.HARNESS);
            FixtureSpecs.LedgerSearch fixture = new FixtureSpecs.LedgerSearch();
            AdHocSpec spec = AdHocSpec.of(depth).withCases(fixture.caseCount(), (rng, index) -> fixture.makeCase(rng, index))
                    .withRules(find, StructureRules.requiresRecursion("search"));
            String recursive = "public class Strategy {\n    public int find(Ledger ledger, int target) {\n        return search(ledger, target, 0, ledger.size() - 1);\n"
                    + "    }\n\n    int search(Ledger ledger, int target, int lo, int hi) {\n        if (lo > hi) {\n            return -1;\n        }\n"
                    + "        int mid = (lo + hi) / 2;\n        int value = ledger.probe(mid);\n        if (value == target) {\n            return mid;\n        }\n"
                    + "        if (value < target) {\n            return search(ledger, target, mid + 1, hi);\n        }\n"
                    + "        return search(ledger, target, lo, mid - 1);\n    }\n}\n";
            HarnessRuns.file(spec, recursive);
            check(deepest.get() >= 4, "a recursive search goes several frames deep: " + deepest.get());
            deepest.set(0);
            String deadBranch = "public class Strategy {\n    public int find(Ledger ledger, int target) {\n        return search(ledger, target, 0, ledger.size() - 1);\n"
                    + "    }\n\n    int search(Ledger ledger, int target, int lo, int hi) {\n        if (lo < 0) {\n            return search(ledger, target, lo, hi);\n"
                    + "        }\n        while (lo <= hi) {\n            int mid = (lo + hi) / 2;\n            int value = ledger.probe(mid);\n"
                    + "            if (value == target) {\n                return mid;\n            }\n            if (value < target) {\n"
                    + "                lo = mid + 1;\n            } else {\n                hi = mid - 1;\n            }\n        }\n        return -1;\n    }\n}\n";
            HarnessRuns.file(spec, deadBranch);
            equal(1L, deepest.get(), "the dead branch passes the static rule, but search never calls itself at run time");
        });

        kit.test("session: a write torn before the session started does not count for it (a later harness case)", () -> {
            OutputCap cap = new OutputCap(64);
            RunSessionTests.record(cap, "torn", new StackOverflowError());
            RunSession later = new RunSession(new Budget(5_000, 1_000), cap, Plot.of(2, 2), false);
            equal(Status.OK, later.run((drone, farm) -> drone.moveEast()).status(), "an earlier case's tear is not this case's");
            StackOverflowError fresh = new StackOverflowError();
            RunSession tearing = new RunSession(new Budget(5_000, 1_000), cap, Plot.of(2, 2), false);
            RunSession.Outcome torn = tearing.run((drone, farm) -> RunSessionTests.record(cap, "torn", fresh));
            equal(Status.RUNTIME_ERROR, torn.status(), "a new tear during the session counts");
            check(torn.thrown() == fresh, "the new tear is the runtime error");
        });
    }
}
