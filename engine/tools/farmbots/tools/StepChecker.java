package farmbots.tools;

import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Rehearsal;
import farmbots.core.Status;
import farmbots.core.Watchdog;
import farmbots.harness.Harness;
import farmbots.harness.Hashes;
import farmbots.harness.SpecError;
import farmbots.harness.Verdict;
import farmbots.step.Splice;
import farmbots.step.StepDef;
import farmbots.step.StepError;
import farmbots.step.StepSpec;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerCompiler;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.function.Function;

/**
 * The lesson-step half of a content tool run (backend item U2; docs/design/u2-step-runs.md section 5.3). For each step
 * in the plan the engine's own copy of the step (StepIndex.json, the author's reference included) is judged the way the
 * step command judges a player:
 * <ul>
 *   <li>lint compiles the reference and every program through the step's Gate (IB-style Java only) and runs nothing.
 *       The given program (what the player first sees) may fail to compile, since a Write's placeholder is allowed to;
 *       a variant or a fake may not.</li>
 *   <li>verify records the reference's fingerprints on each seed (the reference passes every seed, twice, with
 *       byte-identical verdicts, and its cases take at most 1 s), then runs every other program against them: a variant
 *       passes, a fake fails, the given program fails on every seed (R1; for a Tweak or Write it fails the visible case
 *       too, so the replay shows the problem), and a variant, fake or given program obeys the edit rules (Splice).</li>
 *   <li>verdicts runs every compiled program on the first jvmSeeds seeds and prints their verdicts, for the second JVM.</li>
 * </ul>
 */
final class StepChecker {
    /** The words a verdict's message has for a hidden case once the visible case was judged ({@code Harness.lead}). */
    private static final String ON_ANOTHER = " on another hidden test.";
    private static final String REFERENCE = "reference";
    private static final long NANOS_PER_MILLI = 1_000_000L;
    private static final long MILLIS_PER_SECOND = 1_000L;

    private final String mode;
    private final Plan plan;
    private final Function<String, String> steps;
    private final Map<String, FeatureSet.Unlock> features;
    private final ToolReport report;
    private final PlayerCompiler compiler = new PlayerCompiler();
    private int programs;
    private int runs;

    StepChecker(String mode, Plan plan, Function<String, String> steps, Map<String, FeatureSet.Unlock> features, ToolReport report) {
        this.mode = mode;
        this.plan = plan;
        this.steps = steps;
        this.features = Map.copyOf(features);
        this.report = report;
    }

    int programs() {
        return programs;
    }

    int runs() {
        return runs;
    }

    void run() {
        for (Plan.Step step : plan.steps()) {
            check(step);
        }
    }

    private record Run(Harness.Result result, long millis) {
        String bytes() {
            return result.status().wire() + " " + (result.verdict() == null ? null : result.verdict().toJson());
        }
    }

    private void check(Plan.Step step) {
        String id = step.id();
        String json = steps.apply(id);
        if (json == null) {
            report.problem(id, null, "is not in the engine's step registry (StepIndex); run npm run engine:build");
            return;
        }
        StepDef def;
        StepSpec recording;
        Gate gate;
        try {
            def = StepDef.parse(json);
            recording = StepSpec.recording(def);
            gate = Harness.gate(recording, FeatureSet.of(features, recording.featuresUnlocked()));
        } catch (RuntimeException e) {
            report.problem(id, null, "cannot be set up: " + e);
            return;
        }
        PlayerCompiler.Compilation reference = compile(id, REFERENCE, def, def.reference(), gate);
        if (reference == null || !reference.ok()) {
            if (reference != null) {
                report.problem(id, REFERENCE, "does not compile through the step's Gate: " + first(reference));
            }
            return;
        }
        List<Compiled> compiled = new ArrayList<>();
        for (Plan.StepProgram program : step.programs()) {
            programs++;
            if (!Splice.sameFiles(def, program.files())) {
                report.problem(id, program.name(), "has other files than the step's scaffold");
                continue;
            }
            Optional<Diagnostic> refused = Splice.check(def, program.files());
            String fails = program.fails();
            if (fails != null && !fails.equals("matches-goal")) {
                checkRefusedFake(id, program, def, gate, refused);
                continue;
            }
            if (refused.isPresent() && program.role() != Plan.StepRole.GIVEN) {
                report.problem(id, program.name(), "breaks the step's edit rules (" + refused.get().code() + "): " + refused.get().message());
                continue;
            }
            PlayerCompiler.Compilation compilation = compile(id, program.name(), def, program.files(), gate);
            if (compilation == null) {
                continue;
            }
            if (!compilation.ok()) {
                // A Write's placeholder may not compile: the given program then fails, which is what it must do.
                if (program.role() != Plan.StepRole.GIVEN) {
                    report.problem(id, program.name(), (compilation.status() == Status.GATE_ERROR ? "the Gate refuses it: " : "does not compile: ") + first(compilation));
                }
                continue;
            }
            compiled.add(new Compiled(program, compilation));
        }
        if (mode.equals(ContentTool.LINT)) {
            return;
        }
        verify(id, def, recording, reference, compiled);
    }

    private record Compiled(Plan.StepProgram program, PlayerCompiler.Compilation compilation) {
    }

    /**
     * A fake that says how it fails before it runs (fails: too-long, compile or gate) must fail exactly that way: the
     * step's own edit rule, javac, or the Gate. Anything else, and passing all three, is a problem: a fake meant to
     * fail by end state must not "pass" by a compile error.
     */
    private void checkRefusedFake(String id, Plan.StepProgram program, StepDef def, Gate gate, Optional<Diagnostic> refused) {
        String fails = program.fails();
        String name = program.name();
        if (fails.equals("too-long")) {
            if (refused.isEmpty()) {
                report.problem(id, name, "should be refused as too long (step-too-long), but the step's edit rules let it through");
            } else if (!refused.get().code().equals(Splice.TOO_LONG)) {
                report.problem(id, name, "should be refused as too long (step-too-long), but the edit rules refuse it with " + refused.get().code());
            }
            return;
        }
        if (refused.isPresent()) {
            report.problem(id, name, "should fail by " + fails + ", but the step's edit rules refuse it first (" + refused.get().code() + "): " + refused.get().message());
            return;
        }
        PlayerCompiler.Compilation compilation = compile(id, name, def, program.files(), gate);
        if (compilation == null) {
            return;
        }
        Status wanted = fails.equals("gate") ? Status.GATE_ERROR : Status.COMPILE_ERROR;
        if (compilation.ok()) {
            report.problem(id, name, "should fail by " + fails + ", but it compiles and the Gate lets it through");
        } else if (compilation.status() != wanted) {
            report.problem(id, name, "should fail by " + fails + ", but it ends as " + compilation.status().wire() + ": " + first(compilation));
        }
    }

    private PlayerCompiler.Compilation compile(String id, String name, StepDef def, List<farmbots.verify.SourceFile> files, Gate gate) {
        try {
            PlayerCompiler.Compilation compilation = compiler.compile(def.wrapper(), files, gate);
            if (compilation.crashDetail() != null) {
                report.problem(id, name, "the compiler or the Gate crashed: " + compilation.crashDetail());
                return null;
            }
            return compilation;
        } catch (RuntimeException e) {
            report.problem(id, name, "the Gate threw " + e);
            return null;
        }
    }

    /** The first diagnostic as "code at file:line: message", or the status when there is none (KeyMaker shares it). */
    static String first(PlayerCompiler.Compilation compilation) {
        if (compilation.diagnostics().isEmpty()) {
            return compilation.status().wire();
        }
        Diagnostic diagnostic = compilation.diagnostics().get(0);
        return diagnostic.code() + " at " + diagnostic.file() + ":" + diagnostic.line() + ": " + diagnostic.message();
    }

    private void verify(String id, StepDef def, StepSpec recording, PlayerCompiler.Compilation reference, List<Compiled> compiled) {
        boolean verifying = mode.equals(ContentTool.VERIFY);
        int referenceSeeds = verifying ? plan.seeds() : plan.jvmSeeds();
        List<Long> millis = new ArrayList<>();
        long slowest = -1;
        long slowestSeed = 0;
        boolean wavered = false;
        boolean referenceFailed = false;
        // The reference's recording per seed is reused by the programs on that seed.
        List<StepSpec> recordings = new ArrayList<>();
        for (int index = 0; index < referenceSeeds; index++) {
            long seed = ContentChecker.seed(index);
            StepSpec spec = StepSpec.recording(def);
            Run recorded = harness(id, REFERENCE, spec, reference, seed, REFERENCE);
            if (recorded == null) {
                return;
            }
            recordings.add(spec);
            millis.add(recorded.millis());
            if (recorded.millis() > slowest) {
                slowest = recorded.millis();
                slowestSeed = seed;
            }
            StepSpec comparing = StepSpec.comparing(spec);
            Run first = harness(id, REFERENCE, comparing, reference, seed, REFERENCE);
            if (first == null) {
                return;
            }
            if (!referenceFailed && !passed(first.result())) {
                report.problem(id, REFERENCE, "should pass, but on seed " + seed + " it " + why(first.result()));
                referenceFailed = true;
            }
            if (verifying && !wavered) {
                Run second = harness(id, REFERENCE, StepSpec.comparing(spec), reference, seed, REFERENCE);
                if (second == null) {
                    return;
                }
                if (!first.bytes().equals(second.bytes())) {
                    report.problem(id, REFERENCE, "gives two different verdicts for seed " + seed + " in one JVM: " + first.bytes() + " then " + second.bytes());
                    wavered = true;
                }
            }
            if (index < plan.jvmSeeds()) {
                report.verdict(id, REFERENCE, seed, first.result().status().wire(), first.result().verdict() == null ? null : first.result().verdict().toJson());
            }
        }
        if (verifying && !millis.isEmpty()) {
            List<Long> sorted = new ArrayList<>(millis);
            Collections.sort(sorted);
            String over = report.timing(id, sorted.size(), sorted.get(sorted.size() / 2), slowest, slowestSeed).overLimit();
            if (over != null) {
                report.problem(id, REFERENCE, over);
            }
        }
        for (Compiled item : compiled) {
            runProgram(id, def, item, recordings, verifying);
        }
    }

    private void runProgram(String id, StepDef def, Compiled item, List<StepSpec> recordings, boolean verifying) {
        Plan.StepProgram program = item.program();
        int count = !verifying ? plan.jvmSeeds() : plan.otherSeeds();
        String codeHash = Hashes.codeHash(def.wrapper(), program.files());
        boolean failed = false;
        for (int index = 0; index < count && index < recordings.size(); index++) {
            long seed = ContentChecker.seed(index);
            Run run = harness(id, program.name(), StepSpec.comparing(recordings.get(index)), item.compilation(), seed, codeHash);
            if (run == null) {
                return;
            }
            if (!failed) {
                String problem = judge(program, run.result(), seed);
                if (problem == null && program.role() == Plan.StepRole.GIVEN && def.kind() != StepDef.Kind.FIX && !visibleFails(id, program, def, item, recordings.get(index), seed, codeHash)) {
                    problem = "should fail the visible case (case 0) too, so the replay shows the problem, but on seed " + seed + " it passes it";
                }
                if (problem != null) {
                    report.problem(id, program.name(), problem);
                    failed = true;
                }
            }
            if (index < plan.jvmSeeds()) {
                report.verdict(id, program.name(), seed, run.result().status().wire(), run.result().verdict() == null ? null : run.result().verdict().toJson());
            }
        }
    }

    /** Why the run breaks the program's role, or null: a variant passes, the given program and a fake fail. */
    private static String judge(Plan.StepProgram program, Harness.Result result, long seed) {
        boolean passes = passed(result);
        if (program.role().mustPass() && !passes) {
            return "should pass, but on seed " + seed + " it " + why(result);
        }
        if (!program.role().mustPass() && passes) {
            return "should fail, but on seed " + seed + " it passes every case" + (program.role() == Plan.StepRole.GIVEN ? ": the program the player first sees already solves the step" : "");
        }
        if ("matches-goal".equals(program.fails()) && !failsByEndState(result)) {
            return "should fail by end state (matches-goal), but on seed " + seed + " it " + why(result);
        }
        return null;
    }

    /** Whether every case finished and the end state, not a crash or a limit, is what failed: completes passed, matches-goal did not. */
    private static boolean failsByEndState(Harness.Result result) {
        Verdict verdict = result.verdict();
        if (result.status() != Status.OK || verdict == null) {
            return false;
        }
        boolean completed = false;
        boolean wrong = false;
        for (Verdict.CheckVerdict check : verdict.checks()) {
            if (check.id().equals(Harness.COMPLETES)) {
                completed = check.passed();
            } else if (check.id().equals(StepSpec.CHECK_ID)) {
                wrong = !check.passed();
            }
        }
        return completed && wrong;
    }

    private static boolean passed(Harness.Result result) {
        return result.status() == Status.OK && result.verdict() != null && result.verdict().passed();
    }

    private static String why(Harness.Result result) {
        Verdict verdict = result.verdict();
        if (verdict != null) {
            for (Verdict.CheckVerdict check : verdict.checks()) {
                if (!check.passed()) {
                    return "fails " + check.id() + ": " + check.message();
                }
            }
        }
        return "ends as " + result.status().wire();
    }

    /**
     * Whether the given program fails the visible case: its run, with the visible case judged first, words the
     * failure as one of the visible case's (a hidden-only failure says "on another hidden test").
     */
    private boolean visibleFails(String id, Plan.StepProgram program, StepDef def, Compiled item, StepSpec recording, long seed, String codeHash) {
        Harness harness;
        try {
            harness = new Harness(StepSpec.comparing(recording), item.compilation(), new OutputCap(Limits.MAX_STDOUT_BYTES), Clock.SYSTEM, seed, codeHash,
                    ContentChecker.CASE_DEADLINE_MILLIS);
        } catch (SpecError | StepError e) {
            report.problem(id, program.name(), "cannot be run: " + e.getMessage());
            return true;
        }
        if (harness.missingMethod().isPresent()) {
            return true;
        }
        Rehearsal.run();
        OutputCap cap = new OutputCap(Limits.MAX_STDOUT_BYTES);
        PrintStream out = System.out;
        PrintStream err = System.err;
        PrintStream capture = new PrintStream(cap, true, StandardCharsets.UTF_8);
        try {
            System.setOut(capture);
            System.setErr(capture);
            harness.visibleSession();
            harness.runVisible();
            Harness.Result result = harness.run();
            if (result.verdict() == null) {
                return true;
            }
            for (Verdict.CheckVerdict check : result.verdict().checks()) {
                if (!check.passed() && check.message() != null && !check.message().contains(ON_ANOTHER) && !check.message().startsWith("Not checked")) {
                    return true;
                }
            }
            return false;
        } catch (SpecError | StepError e) {
            report.problem(id, program.name(), "cannot be judged: " + e.getMessage());
            return true;
        } finally {
            System.setOut(out);
            System.setErr(err);
        }
    }

    /** One harness run with the program's output in its own cap, as the step command runs it; null after a SpecError (reported). */
    private Run harness(String id, String name, StepSpec spec, PlayerCompiler.Compilation compilation, long seed, String codeHash) {
        OutputCap cap = new OutputCap(Limits.MAX_STDOUT_BYTES);
        Harness harness;
        try {
            harness = new Harness(spec, compilation, cap, Clock.SYSTEM, seed, codeHash, ContentChecker.CASE_DEADLINE_MILLIS);
        } catch (SpecError | StepError e) {
            report.problem(id, name, "cannot be run: " + e.getMessage());
            return null;
        }
        if (harness.missingMethod().isPresent()) {
            report.problem(id, name, "lacks what the step calls: " + harness.missingMethod().get().message());
            return null;
        }
        Rehearsal.run();
        PrintStream out = System.out;
        PrintStream err = System.err;
        PrintStream capture = new PrintStream(cap, true, StandardCharsets.UTF_8);
        long started = System.nanoTime();
        Watchdog watchdog = Watchdog.start(Clock.SYSTEM, started + ContentChecker.RUN_DEADLINE_MILLIS * NANOS_PER_MILLI,
                started + (ContentChecker.RUN_DEADLINE_MILLIS + ContentChecker.RUN_GRACE_MILLIS) * NANOS_PER_MILLI, harness::expire,
                () -> hung(id, name, seed));
        Harness.Result result;
        try {
            System.setOut(capture);
            System.setErr(capture);
            result = harness.run();
        } catch (SpecError | StepError e) {
            report.problem(id, name, "cannot be judged: " + e.getMessage());
            return null;
        } finally {
            System.setOut(out);
            System.setErr(err);
            watchdog.cancel();
        }
        runs++;
        return new Run(result, (System.nanoTime() - started) / NANOS_PER_MILLI);
    }

    private void hung(String id, String name, long seed) {
        report.problem(id, name, "was still running " + (ContentChecker.RUN_DEADLINE_MILLIS + ContentChecker.RUN_GRACE_MILLIS) / MILLIS_PER_SECOND + " s into seed "
                + seed + "; the content tool stopped");
        Runtime.getRuntime().halt(ContentTool.EXIT_HUNG);
    }
}
