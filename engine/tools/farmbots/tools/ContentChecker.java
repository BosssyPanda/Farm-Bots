package farmbots.tools;

import farmbots.content.StepIndex;
import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Rehearsal;
import farmbots.core.Status;
import farmbots.core.Watchdog;
import farmbots.harness.Case;
import farmbots.harness.Check;
import farmbots.harness.Harness;
import farmbots.harness.Hashes;
import farmbots.harness.ObjectiveSpec;
import farmbots.harness.SpecError;
import farmbots.harness.Verdict;
import farmbots.verify.AllowList;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerCompiler;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.SortedSet;
import java.util.TreeSet;
import java.util.function.Function;

/** One content tool run over a plan (see {@link ContentTool}): compiles, runs and judges each objective's programs in plan order. */
final class ContentChecker {
    /** S4-Q5: a reference's cases take at most 1 s on each seed on this machine (fix round 1, Q6: the slowest seed decides). */
    static final long REFERENCE_LIMIT_MILLIS = 1_000;
    /**
     * Each case's wall-time safety net here, 8 times production's Limits.CASE_DEADLINE_MILLIS (250 ms). The tool
     * judges correctness and determinism, and a wall-clock limit that fires under machine load would flip a verdict:
     * on 2026-12-08, at load 10-21 on the shared Mac, sweep-the-field's snake variant timed out on one 8 by 3 case
     * and passed on 2 reruns. Speed is judged by REFERENCE_LIMIT_MILLIS instead.
     */
    static final long CASE_DEADLINE_MILLIS = 2_000;
    /** A program still running this long into one seed's cases is stopped at its next engine call... */
    static final long RUN_DEADLINE_MILLIS = 60_000;
    /** ...and one still running after the grace ends the tool (exit 3): content:verify never hangs. */
    static final long RUN_GRACE_MILLIS = 10_000;
    /** The seeds are Hashes.seedFor of these run ids plus the seed's index, the same in every JVM. */
    static final String SEED_RUN_ID = "content-verify-";
    private static final long NANOS_PER_MILLI = 1_000_000L;
    private static final long MILLIS_PER_SECOND = 1_000L;

    private final String mode;
    private final Plan plan;
    private final Map<String, ObjectiveSpec> registry;
    private final Map<String, FeatureSet.Unlock> features;
    private final Function<String, String> steps;
    private final ToolReport report;
    private final PlayerCompiler compiler = new PlayerCompiler();
    /** Challenges whose start code may pass the visible case: ripeness-check always shows Bossy at work, on a crop that is ready (founder ruling 2026-12-13). */
    private static final Set<String> START_MAY_PASS = Set.of("ripeness-check");
    private int programs;
    private int runs;

    ContentChecker(String mode, Plan plan, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features, ToolReport report) {
        this(mode, plan, registry, features, StepIndex::json, report);
    }

    /** steps maps a step id to the engine's JSON for it (StepIndex::json), null for an id it lacks. */
    ContentChecker(String mode, Plan plan, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features, Function<String, String> steps,
            ToolReport report) {
        this.steps = steps;
        this.mode = mode;
        this.plan = plan;
        this.registry = Map.copyOf(registry);
        this.features = Map.copyOf(features);
        this.report = report;
    }

    /** A harness run of one program on one seed, and how long its cases took. */
    private record Run(Harness.Result result, long millis) {
        String status() {
            return result.status().wire();
        }

        String verdict() {
            return result.verdict() == null ? null : result.verdict().toJson();
        }

        /** What two runs of the same program and seed must share byte for byte. */
        String bytes() {
            return status() + " " + verdict();
        }
    }

    /** How long one seed's cases took on the reference's first run of it. */
    private record SeedMillis(long seed, long millis) {
    }

    static long seed(int index) {
        return Hashes.seedFor(SEED_RUN_ID + index);
    }

    void run() {
        long started = System.nanoTime();
        if (!unknownUnlocks()) {
            for (Plan.Objective objective : plan.objectives()) {
                checkObjective(objective);
            }
        }
        if (!plan.steps().isEmpty()) {
            StepChecker stepChecker = new StepChecker(mode, plan, steps, features, report);
            stepChecker.run();
            programs += stepChecker.programs();
            runs += stepChecker.runs();
        }
        report.done(mode, plan.objectives().size(), programs, runs, (System.nanoTime() - started) / NANOS_PER_MILLI);
    }

    /**
     * Fix round 1 item 1: every feature id the registry names (an objective's unlocks) must be one the allowlist
     * gates; one problem per unknown id, for the objective that unlocks it. True when any: every Gate would refuse
     * the registry, so nothing else is checked.
     */
    private boolean unknownUnlocks() {
        SortedSet<String> known = new TreeSet<>(AllowList.STANDARD.features());
        boolean any = false;
        for (String feature : new TreeSet<>(features.keySet())) {
            if (!known.contains(feature)) {
                report.problem(features.get(feature).objectiveId(), null, "unlocks " + feature + ", which the AllowList does not know (it knows "
                        + String.join(", ", known) + "); fix the id in spec.json's unlocks");
                any = true;
            }
        }
        return any;
    }

    private void checkObjective(Plan.Objective objective) {
        String id = objective.id();
        ObjectiveSpec spec = registry.get(id);
        if (spec == null) {
            report.problem(id, null, "is not in the engine's content registry (ContentIndex); run npm run engine:build");
            return;
        }
        Gate gate;
        try {
            gate = Harness.gate(spec, FeatureSet.of(features, spec.featuresUnlocked()));
        } catch (RuntimeException e) {
            report.problem(id, null, "cannot build its Gate: " + e);
            return;
        }
        if (mode.equals(ContentTool.LINT)) {
            for (String late : ContentTool.lateReturnTypes(AllowList.STANDARD, spec.featuresUnlocked(), features)) {
                report.problem(id, null, late);
            }
        }
        if (mode.equals(ContentTool.VERIFY)) {
            Case shown = Harness.visibleCase(spec);
            if (shown.call().isRun()) {
                report.startField(new ToolReport.StartField(id, shown.plot()));
            }
        }
        List<String> checkIds = checkIds(spec);
        for (Plan.Program program : objective.programs()) {
            programs++;
            String check = program.expect().check();
            if (check != null && !checkIds.contains(check)) {
                report.problem(id, program.name(), "expects the check " + check + ", which " + id + " does not have; its checks are "
                        + String.join(", ", checkIds));
                continue;
            }
            PlayerCompiler.Compilation compilation;
            try {
                compilation = compiler.compile(objective.wrapper(), program.files(), gate);
            } catch (RuntimeException e) {
                // The Gate throws on a content bug rather than pass it silently: a forbidsSymbol naming a type or
                // member JDK 17 lacks (deferred item (a)), say. Drill mode would answer infra_error.
                report.problem(id, program.name(), "the Gate threw " + e + "; fix the objective's structure rules");
                continue;
            }
            if (compiledAsExpected(id, program, compilation) && !mode.equals(ContentTool.LINT)) {
                runSeeds(objective, spec, program, compilation);
            }
        }
        // The coverage rule is a deep-pass rule (user ruling 2026-12-08): the first pass needs no fakes.
        if (mode.equals(ContentTool.LINT) && plan.pass() == Plan.Pass.DEEP) {
            uncoveredChecks(id, checkIds, objective);
        }
    }

    /**
     * Fix round 1 item 2: every check but the harness's own completes must be the expected failure of the starter or
     * a fake, or nothing shows that it catches a wrong program (R1). A gate:code expectation covers no check.
     * completes is exempt: it is the harness's own check, the same code for every objective, and HarnessTests prove
     * that it catches throws, timeouts and runaway loops.
     */
    private void uncoveredChecks(String id, List<String> checkIds, Plan.Objective objective) {
        Set<String> expected = new HashSet<>();
        for (Plan.Program program : objective.programs()) {
            String check = program.expect().check();
            if (check != null && (program.role() == Plan.Role.STARTER || program.role() == Plan.Role.FAKE)) {
                expected.add(check);
            }
        }
        for (String check : checkIds) {
            if (!check.equals(Harness.COMPLETES) && !expected.contains(check)) {
                report.problem(id, null, "no starter or fake is expected to fail the check " + check + ", so nothing shows that it catches a wrong "
                        + "program; add a fake that fails it");
            }
        }
    }

    private static List<String> checkIds(ObjectiveSpec spec) {
        List<String> ids = new ArrayList<>(List.of(Harness.COMPLETES));
        for (Check check : spec.checks()) {
            ids.add(check.id());
        }
        return ids;
    }

    /** Whether the compilation is what the program expects; problems go to the report. True when the program should run. */
    private boolean compiledAsExpected(String id, Plan.Program program, PlayerCompiler.Compilation compilation) {
        String name = program.name();
        if (compilation.crashDetail() != null) {
            report.problem(id, name, "the compiler or the Gate crashed: " + compilation.crashDetail());
            return false;
        }
        String code = program.expect().gateCode();
        if (code != null) {
            List<String> codes = new ArrayList<>();
            for (Diagnostic diagnostic : compilation.diagnostics()) {
                codes.add(diagnostic.code());
            }
            if (compilation.ok()) {
                report.problem(id, name, "should be refused by the Gate with " + code + ", but the Gate lets it through");
            } else if (compilation.status() != Status.GATE_ERROR || !codes.contains(code)) {
                report.problem(id, name, "should be refused by the Gate with " + code + ", but it ends as " + compilation.status().wire() + " with "
                        + String.join(", ", codes));
            }
            return false;
        }
        if (compilation.ok()) {
            return true;
        }
        Diagnostic first = compilation.diagnostics().get(0);
        String where = first.file() + ":" + first.line() + ": " + first.message();
        report.problem(id, name, compilation.status() == Status.GATE_ERROR ? "the Gate refuses it: " + first.code() + " at " + where
                : "does not compile: " + where);
        return false;
    }

    /** Runs the program on its seeds; reports its first failing seed, any nondeterminism, the reference's timing and the JVM-check verdicts. */
    private void runSeeds(Plan.Objective objective, ObjectiveSpec spec, Plan.Program program, PlayerCompiler.Compilation compilation) {
        boolean reference = program.role() == Plan.Role.SOLUTION;
        boolean verify = mode.equals(ContentTool.VERIFY);
        int count = !verify ? plan.jvmSeeds() : reference ? plan.seeds() : plan.otherSeeds();
        String codeHash = Hashes.codeHash(objective.wrapper(), program.files());
        List<SeedMillis> times = new ArrayList<>();
        boolean failed = false;
        boolean wavered = false;
        for (int index = 0; index < count; index++) {
            long seed = seed(index);
            Run first = runOnce(objective.id(), program, spec, compilation, codeHash, seed);
            if (first == null) {
                return;
            }
            times.add(new SeedMillis(seed, first.millis()));
            if (reference && verify) {
                Run second = runOnce(objective.id(), program, spec, compilation, codeHash, seed);
                if (second == null) {
                    return;
                }
                if (!wavered && !first.bytes().equals(second.bytes())) {
                    // As with failures, the first seed that shows it is enough.
                    report.problem(objective.id(), program.name(), "gives two different verdicts for seed " + seed + " in one JVM: " + first.bytes()
                            + " then " + second.bytes());
                    wavered = true;
                }
            }
            String failure = failed ? null : judge(program.expect(), first.result(), seed);
            if (failure != null) {
                // The first failing seed is enough to fix the program; the remaining seeds still run for the JVM check.
                report.problem(objective.id(), program.name(), failure);
                failed = true;
            }
            if (index < plan.jvmSeeds()) {
                report.verdict(objective.id(), program.name(), seed, first.status(), first.verdict());
            }
        }
        if (reference && verify) {
            timing(objective.id(), times);
        }
        if (verify && program.role() == Plan.Role.STARTER && !START_MAY_PASS.contains(objective.id()) && !shownTestFails(objective.id(), program, spec, compilation, codeHash)) {
            report.problem(objective.id(), program.name(), "should fail the visible case too, so the board shows what is still to do, but it passes it; pick a "
                    + "telling one in makeVisibleCase");
        }
    }

    private boolean shownTestFails(String id, Plan.Program program, ObjectiveSpec spec, PlayerCompiler.Compilation compilation, String codeHash) {
        try {
            return ShownTest.fails(new Harness(spec, compilation, new OutputCap(Limits.MAX_STDOUT_BYTES), Clock.SYSTEM, seed(0), codeHash, CASE_DEADLINE_MILLIS));
        } catch (SpecError e) {
            report.problem(id, program.name(), "cannot be judged on the visible case: " + e.getMessage());
            return true;
        }
    }

    /** Reports the reference's median and slowest seed, and a problem when that seed is over the limit (Timing.overLimit). */
    private void timing(String id, List<SeedMillis> times) {
        List<Long> sorted = new ArrayList<>();
        SeedMillis slowest = times.get(0);
        for (SeedMillis time : times) {
            sorted.add(time.millis());
            if (time.millis() > slowest.millis()) {
                slowest = time;
            }
        }
        Collections.sort(sorted);
        String over = report.timing(id, sorted.size(), sorted.get(sorted.size() / 2), slowest.millis(), slowest.seed()).overLimit();
        if (over != null) {
            report.problem(id, "solution", over);
        }
    }

    /** Why the run breaks the program's expectation, or null when it meets it. */
    static String judge(Plan.Expect expect, Harness.Result result, long seed) {
        Verdict verdict = result.verdict();
        String onSeed = " on seed " + seed + " it ";
        if (expect.passes()) {
            if (result.status() == Status.OK && verdict != null && verdict.passed()) {
                return null;
            }
            if (verdict != null) {
                for (Verdict.CheckVerdict check : verdict.checks()) {
                    if (!check.passed()) {
                        return "should pass, but" + onSeed + "fails " + check.id() + ": " + check.message();
                    }
                }
            }
            return "should pass, but" + onSeed + "ends as " + result.status().wire();
        }
        String wanted = expect.check();
        if (verdict == null) {
            return "should fail " + wanted + ", but" + onSeed + "ends as " + result.status().wire() + " with no verdict";
        }
        List<String> failing = new ArrayList<>();
        for (Verdict.CheckVerdict check : verdict.checks()) {
            if (!check.passed()) {
                failing.add(check.id());
            }
        }
        if (failing.contains(wanted)) {
            return null;
        }
        return failing.isEmpty() ? "should fail " + wanted + ", but" + onSeed + "passes every check"
                : "should fail " + wanted + ", but" + onSeed + "fails only " + String.join(", ", failing);
    }

    /** One harness run with the program's output in its own cap, as drill mode runs it; null after a SpecError (reported). */
    private Run runOnce(String id, Plan.Program program, ObjectiveSpec spec, PlayerCompiler.Compilation compilation, String codeHash, long seed) {
        OutputCap cap = new OutputCap(Limits.MAX_STDOUT_BYTES);
        Harness harness;
        try {
            harness = new Harness(spec, compilation, cap, Clock.SYSTEM, seed, codeHash, CASE_DEADLINE_MILLIS);
        } catch (SpecError e) {
            report.problem(id, program.name(), "cannot be run: " + e.getMessage());
            return null;
        }
        Rehearsal.run();
        PrintStream out = System.out;
        PrintStream err = System.err;
        PrintStream capture = new PrintStream(cap, true, StandardCharsets.UTF_8);
        long started = System.nanoTime();
        Watchdog watchdog = Watchdog.start(Clock.SYSTEM, started + RUN_DEADLINE_MILLIS * NANOS_PER_MILLI,
                started + (RUN_DEADLINE_MILLIS + RUN_GRACE_MILLIS) * NANOS_PER_MILLI, harness::expire, () -> hung(id, program, seed));
        Harness.Result result;
        try {
            System.setOut(capture);
            System.setErr(capture);
            result = harness.run();
        } catch (SpecError e) {
            report.problem(id, program.name(), "cannot be judged: " + e.getMessage());
            return null;
        } finally {
            System.setOut(out);
            System.setErr(err);
            watchdog.cancel();
        }
        runs++;
        return new Run(result, (System.nanoTime() - started) / NANOS_PER_MILLI);
    }

    /** The watchdog's grace passed: a program never called the engine again. Report it and end the tool. */
    private void hung(String id, Plan.Program program, long seed) {
        report.problem(id, program.name(), "was still running " + (RUN_DEADLINE_MILLIS + RUN_GRACE_MILLIS) / MILLIS_PER_SECOND + " s into seed " + seed
                + "; the content tool stopped");
        Runtime.getRuntime().halt(ContentTool.EXIT_HUNG);
    }
}
