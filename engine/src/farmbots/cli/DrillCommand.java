package farmbots.cli;

import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.Envelope;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.harness.CaseState;
import farmbots.harness.Harness;
import farmbots.harness.Hashes;
import farmbots.harness.SpecError;
import farmbots.step.Fingerprint;
import farmbots.step.Splice;
import farmbots.step.StepDef;
import farmbots.step.StepError;
import farmbots.step.StepSpec;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.Repairer;
import farmbots.verify.SourceFile;
import java.io.PrintStream;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.function.Supplier;

/**
 * {@code Main drill <request.json>}: a lesson step's run (backend item U2; docs/design/u2-step-runs.md section 3.2;
 * AGENTS.md section 5.2 drill budget 3 s / 6 s). The request's objectiveId is a step id, looked up through the step
 * registry (Main: StepIndex::json). In order: an unknown step, another wrapper or other file names than the step's
 * scaffold are request errors (infra_error); the edit is checked on the text ({@link Splice}: only the marked part,
 * one token, the line cap), a refusal being gate_error; the player's files compile through the step's Gate; the
 * author's reference program compiles through the same Gate (a failure is the content's, infra_error); the harness
 * runs the reference on the step's 3 mini-cases to record a fingerprint per case, then runs the player's program
 * with the visible case first, as an objective run does, so the reply carries the case 0 replay as its run part,
 * and judges it against the recording. Everything else is as in run mode (EngineCommand): the pins, the watchdog,
 * the rehearsal and marker line, infra_error.
 *
 * <p>The seed comes from the run id (Hashes.seedFor): cases 1 and 2 are fresh with each new run id, case 0 is fixed
 * per step, and the same run id gives the same reply bytes. The deadline (3 s from the JVM's start, or 2 s after the
 * marker if that is later) never strikes before the marker. At the deadline the running harness stops at its next
 * engine call and the run is time_limit with the cases done so far; at the deadline plus the grace the watchdog
 * writes the partial reply itself and halts (D10). During the reference phase (after the marker, so inside the
 * player's window) there is nothing to show yet: the reply is time_limit with no run and no verdict, which is the
 * engine's or the content's trouble, not the player's.
 */
public final class DrillCommand extends EngineCommand {
    static final String MODE = "drill";
    /** The code hash the reference run's harness carries; it is never shown. */
    private static final String REFERENCE_HASH = "reference";
    /** The reference's output cap: a reference program writes nothing, and whatever it wrote is dropped. */
    private static final int REFERENCE_STDOUT_BYTES = 1024;
    /** The longest the given program of a Fix may run on one case when the engine asks what it still does: 3 cases cost under half a second. */
    private static final long GIVEN_CASE_DEADLINE_MILLIS = 100;

    /** How the visible run of a step ended, and its run part: published together for the watchdog. */
    private record Visible(Status status, Envelope.RunPart part) {
    }

    private final Function<String, String> steps;
    private final Map<String, FeatureSet.Unlock> features;
    private volatile RunSession session;
    /** Set by the watchdog at the deadline, which comes only after the marker. */
    private volatile boolean expired;
    /** The running harness: the reference's, then the player's. */
    private volatile Harness harness;
    /** Whether the running harness is the reference's. */
    private volatile boolean referencing;
    /** The harness running a Fix's given program, once a wrong repair makes the engine ask what the given program does. */
    private volatile Harness givenHarness;
    private volatile Visible visible;
    /** The step being run: autocorrect's given code and edit rule come from it. */
    private volatile StepDef stepDef;

    /** steps maps a step id to its JSON (StepIndex.json), null for an unknown id; no feature registry. */
    public DrillCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Function<String, String> steps) {
        this(clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis, steps, Map.of());
    }

    /** As above, with the feature registry (Content.features()): a locked feature's Gate message names the objective and island that unlock it. */
    public DrillCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Function<String, String> steps, Map<String, FeatureSet.Unlock> features) {
        super(MODE, clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis);
        this.steps = Objects.requireNonNull(steps, "steps");
        this.features = Map.copyOf(features);
    }

    @Override
    Envelope run(RunRequest parsed) {
        String json = steps.apply(parsed.objectiveId());
        if (json == null) {
            return infra(REQUEST_CODE, "the request names a step this engine has no run for");
        }
        StepDef def;
        StepSpec recording;
        try {
            def = StepDef.parse(json);
            recording = StepSpec.recording(def);
        } catch (StepError e) {
            return infra(ENGINE_CODE, "the step cannot be run: " + e.getMessage());
        }
        stepDef = def;
        if (parsed.wrapper() != def.wrapper() || !Splice.sameFiles(def, parsed.files())) {
            return infra(REQUEST_CODE, "the request's wrapper or files are not this step's");
        }
        Optional<Diagnostic> refused = Splice.check(def, parsed.files());
        if (refused.isPresent()) {
            return finished(Status.GATE_ERROR, List.of(refused.get()), null, null);
        }
        Gate gate = Harness.gate(recording, FeatureSet.of(features, recording.featuresUnlocked()));
        PlayerCompiler.Compilation player = compile(parsed, gate);
        if (!player.ok()) {
            // gate_error or compile_error, with its diagnostics; nothing runs.
            return finished(player.status(), player.diagnostics(), null, null);
        }
        PlayerCompiler.Compilation reference = new PlayerCompiler().compile(def.wrapper(), def.reference(),
                Harness.gate(recording, FeatureSet.of(features, recording.featuresUnlocked())));
        if (!reference.ok()) {
            return infra(ENGINE_CODE, "the step's reference program does not compile: " + firstMessage(reference));
        }
        long seed = Hashes.seedFor(parsed.runId());
        Harness goal;
        Harness mine;
        try {
            goal = new Harness(recording, reference, new OutputCap(REFERENCE_STDOUT_BYTES), clock(), seed, REFERENCE_HASH, Limits.CASE_DEADLINE_MILLIS);
            mine = new Harness(def.kind() == StepDef.Kind.FIX ? StepSpec.comparing(recording, given(def, seed)) : StepSpec.comparing(recording), player, output(), clock(), seed, Hashes.codeHash(parsed.wrapper(), files(parsed)),
                    Limits.CASE_DEADLINE_MILLIS);
        } catch (SpecError | StepError e) {
            return infra(ENGINE_CODE, "the step cannot be run: " + e.getMessage());
        }
        if (goal.missingMethod().isPresent()) {
            return infra(ENGINE_CODE, "the step's reference program lacks what the step calls");
        }
        Optional<Diagnostic> missing = mine.missingMethod();
        if (missing.isPresent()) {
            // The player's Strategy lacks run() or the method the cases call: nothing runs.
            return finished(Status.COMPILE_ERROR, List.of(missing.get()), null, null);
        }
        try {
            return captured(() -> stepRun(goal, mine));
        } catch (SpecError | StepError e) {
            return infra(ENGINE_CODE, "the step cannot judge the program: " + e.getMessage());
        }
    }

    /**
     * What the Fix's given program does on the step's cases, run on first use (only a wrong repair asks) on a short deadline and
     * kept. A given program that does not compile, or does not finish a case, leaves that case without a fingerprint: no program
     * that finished it still does what the given one does.
     */
    private Supplier<Map<String, Fingerprint>> given(StepDef def, long seed) {
        return new Supplier<>() {
            private Map<String, Fingerprint> prints;

            @Override
            public Map<String, Fingerprint> get() {
                if (prints == null) {
                    prints = run();
                }
                return prints;
            }

            private Map<String, Fingerprint> run() {
                StepSpec recorded = StepSpec.recording(def);
                PlayerCompiler.Compilation start = new PlayerCompiler().compile(def.wrapper(), def.scaffold(),
                        Harness.gate(recorded, FeatureSet.of(features, recorded.featuresUnlocked())));
                if (!start.ok()) {
                    return Map.of();
                }
                Harness running = new Harness(recorded, start, new OutputCap(REFERENCE_STDOUT_BYTES), clock(), seed, REFERENCE_HASH, GIVEN_CASE_DEADLINE_MILLIS);
                givenHarness = running;
                if (expired) {
                    running.expire();
                }
                if (running.missingMethod().isEmpty()) {
                    running.run();
                }
                return recorded.fingerprints();
            }
        };
    }

    /**
     * The step's scaffold is the given code, never touched; after a repair the step's own edit rule runs again on the repaired
     * files (Splice), and a Tweak never asks between two words when one of them is the word that stood there before.
     */
    @Override
    Repairer.Context repairContext(RunRequest parsed) {
        StepDef def = stepDef;
        if (def == null) {
            return Repairer.Context.NONE;
        }
        Map<String, String> given = new java.util.HashMap<>();
        for (SourceFile file : def.scaffold()) {
            given.put(file.name(), file.content());
        }
        Set<String> avoid = new java.util.HashSet<>();
        if (def.region() != null && StepDef.Region.TOKEN.equals(def.region().kind())) {
            avoid.add(def.region().given().trim());
        }
        return new Repairer.Context(given, files -> Splice.check(def, files).isEmpty(), avoid);
    }

    /** The reference's recording, then the player's visible run and judged cases; on the main thread, after the rehearsal and the marker. */
    private Envelope stepRun(Harness goal, Harness mine) {
        referencing = true;
        harness = goal;
        if (expired) {
            goal.expire();
        }
        Harness.Result recorded = goal.run();
        if (recorded.status() == Status.TIME_LIMIT) {
            return timedOut(List.of(), null, null);
        }
        if (recorded.status() != Status.OK || recorded.verdict() == null || !recorded.verdict().passed()) {
            return infra(ENGINE_CODE, "the step's reference program does not complete on its own cases");
        }
        referencing = false;
        harness = mine;
        if (expired) {
            mine.expire();
        }
        RunSession shown = mine.visibleSession();
        session = shown;
        Harness.VisibleOutcome outcome = mine.runVisible();
        Envelope.RunPart part = shown.runPart(outcome.thrown() == null ? null : runtimeError(outcome.thrown())).withCall(mine.visibleCall()).withWrongTiles(mine.visibleTiles());
        visible = new Visible(outcome.status(), part);
        Harness.Result result = mine.run();
        Status status = outcome.status() != Status.OK ? outcome.status() : result.status();
        return finished(status, List.of(), part, result.verdict() == null ? null : result.verdict().toJson());
    }

    private static String firstMessage(PlayerCompiler.Compilation compilation) {
        return compilation.diagnostics().isEmpty() ? compilation.status().wire() : compilation.diagnostics().get(0).message();
    }

    private static Envelope.RuntimeError runtimeError(CaseState.Thrown thrown) {
        return new Envelope.RuntimeError(thrown.type(), thrown.message() == null ? "" : thrown.message(), thrown.file(), thrown.line());
    }

    @Override
    void expire() {
        expired = true;
        Harness running = harness;
        if (running != null) {
            running.expire();
        }
        Harness given = givenHarness;
        if (given != null) {
            given.expire();
        }
    }

    /**
     * The time_limit reply from what has run so far: the visible run's part and the harness's partial verdict, as in an
     * objective run; before the player's harness runs (the reference phase, or before any harness exists) there is
     * neither.
     */
    @Override
    Envelope timeLimit() {
        Harness running = harness;
        if (running == null || referencing) {
            return timedOut(List.of(Diagnostic.engine("time-limit", NOT_STARTED)), null, null);
        }
        String verdict = running.timeLimitVerdict().toJson();
        Visible done = visible;
        if (done != null && done.status() != Status.OK) {
            return finished(done.status(), List.of(), done.part(), verdict);
        }
        if (done != null) {
            return timedOut(List.of(), done.part(), verdict);
        }
        RunSession shown = session;
        if (shown == null) {
            return timedOut(List.of(Diagnostic.engine("time-limit", NOT_STARTED)), null, verdict);
        }
        return timedOut(List.of(), shown.snapshotPart().withCall(running.visibleCall()), verdict);
    }
}
