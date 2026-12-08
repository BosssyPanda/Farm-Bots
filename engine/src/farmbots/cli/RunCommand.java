package farmbots.cli;

import farmbots.core.Budget;
import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.Envelope;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.core.Limits;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.verify.AllowList;
import farmbots.verify.EntryPoint;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceMap;
import java.io.PrintStream;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;

/**
 * {@code Main run <request.json>}: read the request, compile, run the program on the free plot, and
 * write exactly one envelope (blueprint D2, A4; the shared parts are in {@link EngineCommand}). At the
 * deadline the budget expires (the next engine call ends the run as time_limit); at the deadline plus
 * the grace period the watchdog writes the time_limit envelope from the frames recorded so far and
 * halts. Player output is captured in the envelope and never reaches fd 1.
 */
public final class RunCommand extends EngineCommand {
    static final String MODE = "run";
    /**
     * A Gate with the standard allowlist, no structure rules, and an empty feature registry with nothing
     * unlocked, so feature-gated Java (ArrayList, HashMap, HashSet) is locked. Main runs requests through
     * Content.runGate instead (M1 step 5, deferred item (c)): the request's objective unlocks its features.
     */
    public static final Gate RUN_GATE = new Gate(AllowList.STANDARD, FeatureSet.of(Map.of(), Set.of()), List.of());
    /** The message of a runtime error whose getMessage() failed; it names no engine class. */
    private static final String UNREADABLE_MESSAGE = "(its message could not be read)";

    private final Function<String, Gate> gates;
    private final Budget budget = new Budget(Limits.RUN_TICK_LIMIT, Limits.RUN_STEP_LIMIT);
    private volatile RunSession session;

    /**
     * jvmStart anchors the deadline (Main: the JVM's own uptime); sink holds the real stdout; errors is
     * the real stderr; halter ends the JVM when the watchdog writes the envelope; gate checks the player's
     * code after javac's analysis, whatever the request's objective.
     */
    public RunCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Gate gate) {
        this(clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis, fixed(gate));
    }

    /** As above, but gates gives the Gate for the request's objective id (Main passes Content::runGate). */
    public RunCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Function<String, Gate> gates) {
        super(MODE, clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis);
        this.gates = Objects.requireNonNull(gates, "gates");
    }

    private static Function<String, Gate> fixed(Gate gate) {
        Objects.requireNonNull(gate, "gate");
        return objectiveId -> gate;
    }

    @Override
    Envelope run(RunRequest parsed) {
        PlayerCompiler.Compilation compilation = compile(parsed, gates.apply(parsed.objectiveId()));
        if (!compilation.ok()) {
            // gate_error or compile_error, with its diagnostics; no run.
            return finished(compilation.status(), compilation.diagnostics(), null, null);
        }
        Optional<EntryPoint> entry = EntryPoint.find(new PlayerClassLoader(compilation.classes()));
        if (entry.isEmpty()) {
            return finished(Status.COMPILE_ERROR, List.of(EntryPoint.missing()), null, null);
        }
        RunSession run = new RunSession(budget, output(), Limits.FREE_PLOT_WIDTH, Limits.FREE_PLOT_HEIGHT);
        session = run;
        RunSession.Outcome outcome = captured(() -> run.run(entry.get()));
        run.seal();
        Envelope.RuntimeError error = outcome.thrown() == null ? null : runtimeError(outcome.thrown(), compilation);
        return finished(outcome.status(), List.of(), run.runPart(error), null);
    }

    @Override
    void expire() {
        budget.expire();
    }

    /** The time_limit envelope with the frames recorded so far. */
    @Override
    Envelope timeLimit() {
        RunSession run = session;
        if (run == null) {
            return timedOut(List.of(Diagnostic.engine("time-limit", NOT_STARTED)), null, null);
        }
        return timedOut(List.of(), run.snapshotPart(), null);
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
