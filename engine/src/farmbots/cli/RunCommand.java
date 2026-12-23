package farmbots.cli;

import farmbots.core.Budget;
import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.Envelope;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.core.Limits;
import farmbots.core.RunSession;
import farmbots.core.TraceRecorder;
import farmbots.core.Status;
import farmbots.content.ContentIndex;
import farmbots.harness.CaseState;
import farmbots.harness.Harness;
import farmbots.harness.Hashes;
import farmbots.harness.ObjectiveSpec;
import farmbots.harness.SpecError;
import farmbots.verify.AllowList;
import farmbots.verify.EntryPoint;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.Repairer;
import farmbots.verify.SourceMap;
import java.io.PrintStream;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;

/**
 * {@code Main run <request.json>}: read the request, compile, run, and write exactly one envelope (blueprint D2,
 * A4; the shared parts are in {@link EngineCommand}). Player output is captured in the envelope and never reaches
 * fd 1. Two kinds of run:
 *
 * <ul>
 *   <li><b>Objective run</b> (M1 step 6): the registry knows the request's objectiveId. The files compile through
 *       the objective's Gate (Harness.gate: its structure rules and unlocked features, as in drill mode). The
 *       harness's visible case (a typical case one past the hidden ones, from the objective's fixed visible seed) runs first, exactly as a hidden case
 *       runs (Strategy.run for a strategy body; the case's call for a method the harness calls, so wrapper-none
 *       objectives need no run()), recording frames: its replay, start keyframe and output become the envelope's
 *       run part. Then the hidden cases, seeded by the run id, give the verdict. The status is the visible run's
 *       when it did not end ok (so a runtime error in the run part always comes with runtime_error), else the
 *       harness's.</li>
 *   <li><b>Free-plot run</b>: any other objectiveId. The program's Strategy.run runs on the empty 12 x 8 free
 *       plot through the request's Gate, with no verdict.</li>
 * </ul>
 *
 * The deadline counts from the JVM's start but never strikes before the marker: from the marker the player has until
 * the later of the 6 s deadline and 4 s after the marker (EngineCommand). At the deadline the running program stops at
 * its next engine call (time_limit); at the deadline plus the grace period the watchdog writes the time_limit envelope from what has run so far (an objective run adds the
 * harness's partial verdict) and halts.
 */
public final class RunCommand extends EngineCommand {
    static final String MODE = "run";
    public static final String DEBUG_MODE = "debug";
    /**
     * A Gate with the standard allowlist, no structure rules, and an empty feature registry with nothing
     * unlocked, so feature-gated Java (ArrayList, HashMap, HashSet) is locked. Main runs requests through
     * Content.runGate instead (M1 step 5, deferred item (c)): the request's objective unlocks its features.
     */
    public static final Gate RUN_GATE = new Gate(AllowList.STANDARD, FeatureSet.of(Map.of(), Set.of()), List.of());
    /** The message of a runtime error whose getMessage() failed; it names no engine class. */
    private static final String UNREADABLE_MESSAGE = "(its message could not be read)";

    /** How the visible run of an objective run ended, and its run part: published together for the watchdog. */
    private record Visible(Status status, Envelope.RunPart part) {
    }

    private final boolean debug;
    private final Function<String, Gate> gates;
    private final Map<String, ObjectiveSpec> registry;
    private final Map<String, FeatureSet.Unlock> features;
    private final Budget budget = new Budget(Limits.RUN_TICK_LIMIT, Limits.RUN_STEP_LIMIT);
    private volatile RunSession session;
    /** Set by the watchdog at the deadline, which comes only after the marker. */
    private volatile boolean expired;
    private volatile Harness harness;
    private volatile Visible visible;
    /** The step debugger's recorder and whether the probed program is the one running (debug mode). */
    private volatile boolean tracing;

    /**
     * jvmStart anchors the deadline (Main: the JVM's own uptime); sink holds the real stdout; errors is
     * the real stderr; halter ends the JVM when the watchdog writes the envelope; gate checks the player's
     * code after javac's analysis, whatever the request's objective. No registry: every run is a free-plot run.
     */
    public RunCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Gate gate) {
        this(clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis, fixed(gate));
    }

    /** As above, but gates gives the free-plot Gate for the request's objective id. No registry. */
    public RunCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Function<String, Gate> gates) {
        this(clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis, gates, Map.of(), Map.of());
    }

    /**
     * As above, with the objectives a run can be checked against (Main: Content.registry()) and the feature
     * registry their Gates name unlocking objectives from (Content.features()).
     */
    public RunCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Function<String, Gate> gates, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features) {
        this(MODE, clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis, gates, registry, features);
    }

    /** As above for the given mode: "run", or "debug" (the step debugger: a run whose visible case also records a trace). */
    public RunCommand(String mode, Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Function<String, Gate> gates, Map<String, ObjectiveSpec> registry, Map<String, FeatureSet.Unlock> features) {
        super(mode, clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis);
        this.debug = DEBUG_MODE.equals(mode);
        this.gates = Objects.requireNonNull(gates, "gates");
        this.registry = Map.copyOf(registry);
        this.features = Map.copyOf(features);
    }

    /** The code the objective gives the player is never touched by autocorrect; a free-plot run has none. */
    @Override
    Repairer.Context repairContext(RunRequest parsed) {
        String[] starter = ContentIndex.starter(parsed.objectiveId());
        if (starter == null) {
            return Repairer.Context.NONE;
        }
        Map<String, String> given = new java.util.HashMap<>();
        for (int i = 0; i + 1 < starter.length; i += 2) {
            given.put(starter[i], starter[i + 1]);
        }
        return new Repairer.Context(given, files -> true, Set.of());
    }

    private static Function<String, Gate> fixed(Gate gate) {
        Objects.requireNonNull(gate, "gate");
        return objectiveId -> gate;
    }

    @Override
    Envelope run(RunRequest parsed) {
        ObjectiveSpec spec = registry.get(parsed.objectiveId());
        return spec == null ? freePlot(parsed) : objective(parsed, spec);
    }

    private static final String TRACE_KEY = "farmbots.trace";

    private Envelope freePlot(RunRequest parsed) {
        Gate gate = gates.apply(parsed.objectiveId());
        PlayerCompiler.Compilation compilation = compile(parsed, gate);
        if (!compilation.ok()) {
            // gate_error or compile_error, with its diagnostics; no run.
            return finished(compilation.status(), compilation.diagnostics(), null, null);
        }
        boolean tracing = false;
        if (debug) {
            PlayerCompiler.Compilation probed = new PlayerCompiler().instrumented(parsed.wrapper(), files(parsed), gate, compilation);
            tracing = probed != null;
            compilation = probed != null ? probed : compilation;
        }
        Optional<EntryPoint> entry = EntryPoint.find(new PlayerClassLoader(compilation.classes()));
        if (entry.isEmpty()) {
            return finished(Status.COMPILE_ERROR, List.of(EntryPoint.missing()), null, null);
        }
        RunSession run = new RunSession(budget, output(), Limits.FREE_PLOT_WIDTH, Limits.FREE_PLOT_HEIGHT);
        session = run;
        TraceRecorder trace = tracing ? new TraceRecorder(run::frameCount) : null;
        RunSession.Outcome outcome = captured(() -> {
            if (trace != null) {
                System.getProperties().put(TRACE_KEY, trace);
            }
            try {
                return run.run(entry.get());
            } finally {
                System.getProperties().remove(TRACE_KEY);
            }
        });
        run.seal();
        Envelope.RuntimeError error = outcome.thrown() == null ? null : runtimeError(outcome.thrown(), compilation);
        finishTrace(trace, error, outOfMoves(run));
        return finished(outcome.status(), List.of(), run.runPart(error), null);
    }

    private Envelope objective(RunRequest parsed, ObjectiveSpec spec) {
        Gate gate = Harness.gate(spec, FeatureSet.of(features, spec.featuresUnlocked()));
        PlayerCompiler.Compilation compilation = compile(parsed, gate);
        if (!compilation.ok()) {
            // gate_error or compile_error, with its diagnostics; nothing runs.
            return finished(compilation.status(), compilation.diagnostics(), null, null);
        }
        if (debug) {
            PlayerCompiler.Compilation probed = new PlayerCompiler().instrumented(parsed.wrapper(), files(parsed), gate, compilation);
            tracing = probed != null;
            compilation = probed != null ? probed : compilation;
        }
        Harness created;
        try {
            created = new Harness(spec, compilation, output(), clock(), Hashes.seedFor(parsed.runId()), Hashes.codeHash(parsed.wrapper(), files(parsed)),
                    Limits.CASE_DEADLINE_MILLIS);
        } catch (SpecError e) {
            return infra(ENGINE_CODE, "the objective cannot be run: " + e.getMessage());
        }
        Optional<Diagnostic> missing = created.missingMethod();
        if (missing.isPresent()) {
            // Strategy lacks run() or a method the cases call: nothing runs.
            return finished(Status.COMPILE_ERROR, List.of(missing.get()), null, null);
        }
        harness = created;
        if (expired) {
            // Not reachable today (the deadline comes only after the marker, which captured() writes); kept as a guard.
            created.expire();
        }
        try {
            return captured(() -> objectiveRun(created));
        } catch (SpecError e) {
            return infra(ENGINE_CODE, "the objective cannot judge the program: " + e.getMessage());
        }
    }

    /** The end of the trace: a "stop" step with the plain error line when the program stopped on an error or on the tick limit, else "end". */
    private void finishTrace(TraceRecorder trace, Envelope.RuntimeError error, boolean outOfTicks) {
        if (trace == null) {
            return;
        }
        String line = null;
        if (error != null) {
            line = error.message() == null || error.message().isBlank() ? error.type() : error.type() + ": " + error.message();
        } else if (outOfTicks) {
            line = "The program ran out of moves: it used all its ticks.";
        }
        trace.finish(line, error == null ? null : fileIndex(error.file()), error == null ? null : error.line());
        addMembers("\"trace\":" + trace.json());
    }

    private static boolean outOfMoves(RunSession session) {
        return session.limitReached().filter(reason -> reason == farmbots.core.BudgetStop.Reason.TICKS || reason == farmbots.core.BudgetStop.Reason.STEPS).isPresent();
    }

    private static Integer fileIndex(String name) {
        return name == null ? null : Integer.valueOf(0);
    }

    /** The visible run, then the hidden cases; on the main thread, after the rehearsal and the marker. */
    private Envelope objectiveRun(Harness running) {
        RunSession shown = running.visibleSession();
        session = shown;
        TraceRecorder trace = tracing ? new TraceRecorder(shown::frameCount) : null;
        if (trace != null) {
            System.getProperties().put(TRACE_KEY, trace);
        }
        Harness.VisibleOutcome outcome;
        try {
            outcome = running.runVisible();
        } finally {
            System.getProperties().remove(TRACE_KEY);
        }
        if (trace != null) {
            Envelope.RuntimeError thrown = outcome.thrown() == null ? null : runtimeError(outcome.thrown());
            finishTrace(trace, thrown, outOfMoves(shown));
        }
        Envelope.RunPart part = shown.runPart(outcome.thrown() == null ? null : runtimeError(outcome.thrown())).withCall(running.visibleCall()).withWrongTiles(running.visibleTiles());
        visible = new Visible(outcome.status(), part);
        Harness.Result result = running.run();
        if (result.status() == Status.COMPILE_ERROR) {
            return finished(Status.COMPILE_ERROR, result.diagnostics(), null, null);
        }
        Status status = outcome.status() != Status.OK ? outcome.status() : result.status();
        return finished(status, List.of(), part, result.verdict() == null ? null : result.verdict().toJson());
    }

    @Override
    void expire() {
        expired = true;
        budget.expire();
        Harness running = harness;
        if (running != null) {
            running.expire();
        }
    }

    /**
     * The time_limit envelope from what has run so far. A free-plot run: its frames. An objective run: the visible
     * run's part (its frames so far while it runs) and the harness's partial verdict; when the visible run ended
     * other than ok (a runtime error, say), its status stands, as it would on the main thread.
     */
    @Override
    Envelope timeLimit() {
        Harness running = harness;
        if (running != null) {
            String verdict = running.timeLimitVerdict().toJson();
            Visible done = visible;
            if (done != null && done.status() != Status.OK) {
                // The visible run's own ending stands, as on the main thread, so a runtime error in the run part
                // comes with runtime_error. The request was read before the harness existed.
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
        RunSession run = session;
        if (run == null) {
            return timedOut(List.of(Diagnostic.engine("time-limit", NOT_STARTED)), null, null);
        }
        return timedOut(List.of(), run.snapshotPart(), null);
    }

    /** The visible run's exception, as the harness described it without running player code. */
    private static Envelope.RuntimeError runtimeError(CaseState.Thrown thrown) {
        return new Envelope.RuntimeError(thrown.type(), thrown.message() == null ? "" : thrown.message(), thrown.file(), thrown.line());
    }

    /**
     * The runtime error of a sealed run. getMessage() and getStackTrace() can be player code (an overridden
     * method): whatever they throw (StackOverflowError, BudgetStop, any Error) leaves a neutral message or
     * an unknown location, and the run stays a runtime_error. Class.getSimpleName() is final: no player code.
     * A JDK message that names the player's loader loses the loader's identity hash (no identity hash in
     * player output).
     */
    private static Envelope.RuntimeError runtimeError(Throwable thrown, PlayerCompiler.Compilation compilation) {
        String type = thrown.getClass().getSimpleName();
        String message;
        try {
            message = PlayerClassLoader.withoutIdentity(thrown.getMessage());
        } catch (Throwable t) {
            message = UNREADABLE_MESSAGE;
        }
        try {
            Optional<StackTraceElement> frame = EntryPoint.playerFrame(thrown, compilation.classes().keySet());
            SourceMap map = frame.isEmpty() ? null : compilation.sourceMaps().get(frame.get().getFileName());
            if (map != null) {
                return new Envelope.RuntimeError(type, message, frame.get().getFileName(), map.editorLine(frame.get().getLineNumber()));
            }
        } catch (Throwable t) {
            // An overridden getStackTrace() failed: the error's location stays unknown (file and line null).
        }
        return new Envelope.RuntimeError(type, message, null, null);
    }
}
