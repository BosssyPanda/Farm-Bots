package farmbots.test;

import static farmbots.test.TestKit.check;
import static farmbots.test.TestKit.equal;
import static farmbots.test.TestKit.thrown;

import farmbots.core.Limits;
import farmbots.core.Plot;
import farmbots.harness.Call;
import farmbots.harness.Case;
import farmbots.harness.Check;
import farmbots.harness.Harness;
import farmbots.harness.SpecError;
import farmbots.harness.Verdict;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.StructureRules;
import farmbots.verify.Wrapper;
import java.util.List;

/**
 * ObjectiveSpec (M1 step 4) and the two-objective fixture under engine/test: the references pass, the
 * starters and fakes fail the check they should; HARNESS requiresMethod rules and roots; a spec the harness
 * cannot run is refused with SpecError before any player code runs.
 */
final class ObjectiveSpecTests {
    private static final Check PASS = new Check("always", "Always", (state, result) -> result.pass());
    private static final StructureRules.Rule FIND = StructureRules.requiresMethod("find", List.of("Ledger", "int"), "int", StructureRules.Caller.HARNESS);

    private ObjectiveSpecTests() {
    }

    static Verdict.CheckVerdict named(Verdict verdict, String id) {
        for (Verdict.CheckVerdict entry : verdict.checks()) {
            if (entry.id().equals(id)) {
                return entry;
            }
        }
        throw new AssertionError("no check " + id + " in " + verdict.toJson());
    }

    static void register(TestKit kit) {
        kit.test("fixture: fixture-shelf-sort: the reference passes on 5 seeds; the starter fails sorted (R1); a swap-happy fake fails swap-budget", () -> {
            FixtureSpecs.ShelfSort spec = new FixtureSpecs.ShelfSort();
            for (long seed = 1; seed <= 5; seed++) {
                Verdict verdict = HarnessRuns.run(spec, Wrapper.STRATEGY_BODY, FixtureSpecs.SORT_REFERENCE, seed).verdict();
                check(verdict.passed(), "seed " + seed + ": " + verdict.toJson());
            }
            Harness.Result starter = HarnessRuns.run(spec, Wrapper.STRATEGY_BODY, FixtureSpecs.SORT_STARTER + "Shelf shelf = farm.shelf();\n"
                    + "for (int i = 0; i < 0; i++) {\n    for (int j = 0; j < 0; j++) {\n    }\n}\n", HarnessRuns.SEED);
            check(!starter.verdict().passed(), "the starter fails");
            check(!named(starter.verdict(), "sorted").passed(), "on sorted");
            String swapHappy = FixtureSpecs.SORT_REFERENCE.replace("shelf.swap(j, j + 1);", "shelf.swap(j, j + 1);\nshelf.swap(j, j + 1);\nshelf.swap(j, j + 1);");
            Verdict fake = HarnessRuns.body(spec, swapHappy).verdict();
            check(named(fake, "sorted").passed(), "the fake sorts");
            check(!named(fake, "swap-budget").passed(), "but swaps three times too often: " + fake.toJson());
        });

        kit.test("fixture: fixture-ledger-search: the reference passes on 5 seeds; a linear search fails probe-budget; an off-by-one fails finds-target", () -> {
            FixtureSpecs.LedgerSearch spec = new FixtureSpecs.LedgerSearch();
            for (long seed = 1; seed <= 5; seed++) {
                Verdict verdict = HarnessRuns.run(spec, Wrapper.NONE, FixtureSpecs.SEARCH_REFERENCE, seed).verdict();
                check(verdict.passed(), "seed " + seed + ": " + verdict.toJson());
            }
            Verdict linear = HarnessRuns.file(spec, FixtureSpecs.SEARCH_LINEAR).verdict();
            check(named(linear, "finds-target").passed(), "linear search finds the target");
            check(!named(linear, "probe-budget").passed(), "but probes too much: " + linear.toJson());
            String offByOne = FixtureSpecs.SEARCH_REFERENCE.replace("return mid;", "return mid + 1;");
            Verdict wrong = HarnessRuns.file(spec, offByOne).verdict();
            check(!named(wrong, "finds-target").passed(), "an off-by-one answer fails: " + wrong.toJson());
            check(named(wrong, "finds-target").message().startsWith("Wrong result. For the ledger ["), "the message names the case: "
                    + named(wrong, "finds-target").message());
        });

        kit.test("spec: a HARNESS requiresMethod passes when Strategy declares the method with that signature, though no player code calls it", () -> {
            Gates.passes(HarnessRuns.compile(new FixtureSpecs.LedgerSearch(), Wrapper.NONE, FixtureSpecs.SEARCH_REFERENCE));
            String wrongReturn = FixtureSpecs.SEARCH_REFERENCE.replace("public int find(", "public long find(");
            farmbots.core.Diagnostic denied = Gates.denied(HarnessRuns.compile(new FixtureSpecs.LedgerSearch(), Wrapper.NONE, wrongReturn));
            equal("requires-method", denied.code(), "code");
            check(denied.message().contains("find(Ledger, int)") && denied.message().contains("Strategy"), "plain message: " + denied.message());
            String elsewhere = "public class Strategy {\n}\n";
            String helper = FixtureSpecs.SEARCH_REFERENCE.replace("public class Strategy", "public class Helper");
            PlayerCompiler.Compilation moved = new PlayerCompiler().compile(Wrapper.NONE, List.of(new farmbots.verify.SourceFile("Strategy.java", elsewhere),
                    new farmbots.verify.SourceFile("Helper.java", helper)), Harness.gate(new FixtureSpecs.LedgerSearch(), Gates.NOTHING_UNLOCKED));
            equal("requires-method", Gates.denied(moved).code(), "declared only in another class");
        });

        kit.test("spec: a PLAYER requiresMethod (the default) still needs a call from code that runs", () -> {
            AdHocSpec spec = AdHocSpec.of(PASS).withRules(StructureRules.requiresMethod("helper"));
            String uncalled = "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n    }\n\n    int helper() {\n        return 1;\n    }\n}\n";
            equal("requires-method", Gates.denied(HarnessRuns.compile(spec, Wrapper.NONE, uncalled)).code(), "declared, never called");
            equal(StructureRules.Caller.PLAYER, StructureRules.requiresMethod("helper").caller(), "the default caller");
            equal(StructureRules.Caller.PLAYER, StructureRules.requiresMethod("helper", List.of(), "int").caller(), "with a signature too");
            thrown(NullPointerException.class, () -> StructureRules.requiresMethod("find", null, "int", StructureRules.Caller.HARNESS));
            thrown(NullPointerException.class, () -> StructureRules.requiresMethod("find", List.of(), null, StructureRules.Caller.HARNESS));
        });

        kit.test("spec: the methods the harness calls are structure-fact roots; RUN only when no HARNESS rule; the spec may add roots of its own", () -> {
            AdHocSpec nested = AdHocSpec.of(PASS).withRules(FIND, StructureRules.requiresNestedLoop());
            String loopsInFind = "public class Strategy {\n    public int find(Ledger ledger, int target) {\n        int found = -1;\n"
                    + "        for (int i = 0; i < 2; i++) {\n            for (int j = 0; j < 2; j++) {\n                found = j;\n            }\n        }\n"
                    + "        return found;\n    }\n}\n";
            Gates.passes(HarnessRuns.compile(nested, Wrapper.NONE, loopsInFind));
            String loopsInRun = "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n        for (int i = 0; i < 2; i++) {\n"
                    + "            for (int j = 0; j < 2; j++) {\n            }\n        }\n    }\n\n    public int find(Ledger ledger, int target) {\n"
                    + "        return -1;\n    }\n}\n";
            equal("requires-nested-loop", Gates.denied(HarnessRuns.compile(nested, Wrapper.NONE, loopsInRun)).code(),
                    "run() is no root when the harness calls find");
            equal(List.of(StructureRules.RUN), Harness.roots(AdHocSpec.of(PASS)), "no HARNESS rule: Strategy.run");
            equal(List.of(new StructureRules.Root("Strategy", "find", List.of("Ledger", "int"))), Harness.roots(AdHocSpec.of(PASS).withRules(FIND)),
                    "a HARNESS rule's method");
            StructureRules.Root compareTo = new StructureRules.Root("Item", "compareTo", List.of("Item"));
            equal(List.of(compareTo, StructureRules.RUN), Harness.roots(AdHocSpec.of(PASS).withRoots(compareTo, StructureRules.RUN)),
                    "the spec's own roots (a JDK callback, say), in order");
        });

        kit.test("spec: the harness refuses a spec it cannot run, with SpecError, before any player code", () -> {
            Case plain = new Case("case", Plot.of(2, 2), Call.run());
            List<AdHocSpec> invalid = List.of(
                    AdHocSpec.of(PASS).withCases(Limits.MIN_CASES - 1, (rng, index) -> plain),
                    AdHocSpec.of(PASS).withCases(Limits.MAX_CASES + 1, (rng, index) -> plain),
                    AdHocSpec.of(PASS).withCases(10, (rng, index) -> null),
                    AdHocSpec.of(PASS).withCases(10, (rng, index) -> {
                        throw new IllegalStateException("generator bug");
                    }),
                    AdHocSpec.of(PASS, new Check("always", "Twice", (state, result) -> result.pass())),
                    AdHocSpec.of(PASS).withCases(10, (rng, index) -> new Case("case", Plot.of(2, 2), Call.method("find", Call.ledger(), Call.of(1)))),
                    AdHocSpec.of(PASS).withRules(FIND),
                    AdHocSpec.of(PASS).withRules(FIND).withCases(10, (rng, index) -> new Case("case", Plot.of(2, 2), Call.method("find", Call.ledger(),
                            Call.of(1)))),
                    AdHocSpec.of(PASS).withRules(StructureRules.requiresMethod("shape", List.of(), "Object", StructureRules.Caller.HARNESS))
                            .withCases(10, (rng, index) -> new Case("case", Plot.of(2, 2), Call.method("shape"))));
            List<String> why = List.of("9 cases", "41 cases", "no case", "a generator that throws", "duplicate check ids",
                    "a call no HARNESS rule declares", "Strategy.run when the harness calls find", "a ledger argument on a plot without one",
                    "an unsupported return type");
            for (int i = 0; i < invalid.size(); i++) {
                AdHocSpec spec = invalid.get(i);
                String source = "public class Strategy {\n    public void run(Drone drone, Farm farm) {\n    }\n\n"
                        + "    public int find(Ledger ledger, int target) {\n        return -1;\n    }\n\n    public Object shape() {\n        return null;\n    }\n}\n";
                PlayerCompiler.Compilation compilation = HarnessRuns.compile(spec, Wrapper.NONE, source);
                Gates.passes(compilation);
                SpecError error = thrown(SpecError.class, () -> new Harness(spec, compilation, new farmbots.core.OutputCap(64), farmbots.core.Clock.SYSTEM,
                        HarnessRuns.SEED, "0123456789abcdef", Limits.CASE_DEADLINE_MILLIS));
                check(!error.getMessage().isBlank(), why.get(i) + ": " + error.getMessage());
            }
        });

        kit.test("spec: a case needs a label, a plot, a call and a positive tick limit; a call's arguments are typed", () -> {
            thrown(IllegalArgumentException.class, () -> new Case(" ", Plot.of(1, 1), Call.run()));
            thrown(NullPointerException.class, () -> new Case("case", null, Call.run()));
            thrown(NullPointerException.class, () -> new Case("case", Plot.of(1, 1), null));
            thrown(IllegalArgumentException.class, () -> new Case("case", Plot.of(1, 1), Call.run(), 0));
            equal(Limits.CASE_TICK_LIMIT, new Case("case", Plot.of(1, 1), Call.run()).tickLimit(), "the default tick limit");
            Call call = Call.method("mix", Call.shelf(), Call.ledger(), Call.farm(), Call.drone(), Call.of(1), Call.of(2L), Call.of(true), Call.of(0.5),
                    Call.of("text"), Call.of(new int[] {1, 2}));
            equal(List.of("Shelf", "Ledger", "Farm", "Drone", "int", "long", "boolean", "double", "String", "int[]"), call.paramTypes(), "parameter types");
            equal(1, call.args().get(4).intValue(), "an int argument");
            thrown(IllegalStateException.class, () -> call.args().get(0).intValue());
            check(Call.run().isRun() && !call.isRun(), "run or a named method");
            thrown(IllegalArgumentException.class, () -> Call.method("run"));
            thrown(IllegalArgumentException.class, () -> Call.method("not a name"));
            int[] values = {1, 2};
            Call copied = Call.method("sum", Call.of(values));
            values[0] = 9;
            equal("[1, 2]", java.util.Arrays.toString(copied.args().get(0).intArray()), "an int[] argument is copied in");
        });
    }
}
