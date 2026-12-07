package farmbots.cli;

import farmbots.core.Budget;
import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.Envelope;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.PlayerProgram;
import farmbots.core.RunSession;
import farmbots.core.Status;
import farmbots.core.Watchdog;
import farmbots.verify.EntryPoint;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.SourceMap;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;

/**
 * {@code Main run <request.json>}: read the request, compile, run the program on the free plot, and
 * write exactly one envelope (blueprint D2, A4). The watchdog starts first, so the deadline counts from
 * the engine's start: at the deadline the budget expires (the next engine call ends the run as
 * time_limit); at the deadline plus the grace period the watchdog writes the time_limit envelope from
 * the frames recorded so far and halts. Player output is captured in the envelope and never reaches
 * fd 1. Request and engine failures are infra_error: one stderr line and exit code 2.
 */
public final class RunCommand {
    static final String MODE = "run";
    private static final String REQUEST_CODE = "infra-request";
    private static final String ENGINE_CODE = "infra-engine";
    /** The message of a runtime error whose getMessage() failed; it names no engine class. */
    private static final String UNREADABLE_MESSAGE = "(its message could not be read)";
    private static final long NANOS_PER_MILLI = 1_000_000L;

    private static final long START_UNKNOWN = Long.MIN_VALUE;

    private final Clock clock;
    private final JvmStart jvmStart;
    private final EnvelopeSink sink;
    private final PrintStream errors;
    private final Halter halter;
    private final long deadlineMillis;
    private final long graceMillis;
    private final Budget budget = new Budget(Limits.RUN_TICK_LIMIT, Limits.RUN_STEP_LIMIT);
    private final OutputCap output = new OutputCap(Limits.MAX_STDOUT_BYTES);
    private volatile long startNanos = START_UNKNOWN;
    private volatile String engineHash;
    private volatile RunRequest request;
    private volatile RunSession session;

    /**
     * jvmStart anchors the deadline (Main: the JVM's own uptime); sink holds the real stdout; errors is
     * the real stderr; halter ends the JVM when the watchdog writes the envelope.
     */
    public RunCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis) {
        this.clock = clock;
        this.jvmStart = jvmStart;
        this.sink = sink;
        this.errors = errors;
        this.halter = halter;
        this.deadlineMillis = deadlineMillis;
        this.graceMillis = graceMillis;
    }

    /** Runs the request at requestPath; returns the exit code of the envelope that was written. */
    public int execute(String requestPath) {
        Watchdog watchdog = null;
        try {
            try {
                engineHash = Main.engineHashFull().substring(0, Main.ENGINE_HASH_LENGTH);
            } catch (IOException e) {
                return deliver(infra(ENGINE_CODE, e.getMessage()));
            }
            long upNanos = Math.max(0, jvmStart.uptimeMillis()) * NANOS_PER_MILLI;
            startNanos = clock.nanoTime() - upNanos;
            long deadline = startNanos + deadlineMillis * NANOS_PER_MILLI;
            watchdog = Watchdog.start(clock, deadline, deadline + graceMillis * NANOS_PER_MILLI, budget::expire, this::onGrace);
            return deliver(envelope(requestPath));
        } catch (RuntimeException | Error e) {
            // An engine failure, not the player's: report it as infra_error rather than crash without an envelope.
            return deliver(infra(ENGINE_CODE, "the engine failed: " + e));
        } finally {
            if (watchdog != null) {
                watchdog.cancel();
            }
        }
    }

    private Envelope envelope(String requestPath) {
        RunRequest parsed;
        try {
            parsed = RunRequest.read(requestPath, MODE);
        } catch (RequestException e) {
            return infra(REQUEST_CODE, e.getMessage());
        }
        request = parsed;
        PlayerCompiler.Compilation compilation = new PlayerCompiler().compile(parsed.wrapper(), parsed.files());
        if (!compilation.ok()) {
            return finished(Status.COMPILE_ERROR, compilation.diagnostics(), null);
        }
        Optional<EntryPoint> entry = EntryPoint.find(new PlayerClassLoader(compilation.classes()));
        if (entry.isEmpty()) {
            return finished(Status.COMPILE_ERROR, List.of(EntryPoint.missing()), null);
        }
        RunSession run = new RunSession(budget, output, Limits.FREE_PLOT_WIDTH, Limits.FREE_PLOT_HEIGHT);
        session = run;
        RunSession.Outcome outcome = captured(run, entry.get());
        run.seal();
        Envelope.RuntimeError error = outcome.thrown() == null ? null : runtimeError(outcome.thrown(), compilation);
        return finished(outcome.status(), List.of(), run.runPart(error));
    }

    /**
     * Runs the program with System.out and System.err on the output cap. They are never given back: player
     * code can still run after the program returns (an overridden getMessage(), a thread it started), and
     * its output must not reach fd 1. The PrintStream writes straight through to the cap, so nothing needs
     * flushing (a flush would wait on a lock player code can hold).
     */
    private RunSession.Outcome captured(RunSession run, PlayerProgram program) {
        PrintStream capture = new PrintStream(output, true, StandardCharsets.UTF_8);
        System.setOut(capture);
        System.setErr(capture);
        return run.run(program);
    }

    /**
     * The runtime error of a sealed run. getMessage() and getStackTrace() can be player code (an overridden
     * method): whatever they throw (StackOverflowError, BudgetStop, any Error) leaves a neutral message or
     * an unknown location, and the run stays a runtime_error. Class.getSimpleName() is final: no player code.
     */
    private static Envelope.RuntimeError runtimeError(Throwable thrown, PlayerCompiler.Compilation compilation) {
        String type = thrown.getClass().getSimpleName();
        String message;
        try {
            message = thrown.getMessage();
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

    /** The watchdog's grace action: the time_limit envelope from the run so far, then halt. */
    private void onGrace() {
        Envelope envelope;
        byte[] json;
        try {
            envelope = timeLimit();
            json = envelope.toJson();
        } catch (RuntimeException e) {
            envelope = infra(ENGINE_CODE, "the time-limit envelope failed: " + e);
            json = envelope.toJson();
        }
        if (sink.write(json, envelope.status().exitCode())) {
            reportInfra(envelope);
            halter.halt(sink.awaitExitCode());
        }
    }

    private Envelope timeLimit() {
        RunRequest parsed = request;
        RunSession run = session;
        List<Diagnostic> diagnostics = run == null
                ? List.of(Diagnostic.engine("time-limit", "The program did not start running before the time limit."))
                : List.of();
        return new Envelope(Status.TIME_LIMIT, parsed == null ? null : parsed.runId(), parsed == null ? null : parsed.objectiveId(),
                diagnostics, run == null ? null : run.snapshotPart(), engineHash, elapsedMillis());
    }

    private Envelope finished(Status status, List<Diagnostic> diagnostics, Envelope.RunPart run) {
        return new Envelope(status, request.runId(), request.objectiveId(), diagnostics, run, engineHash, elapsedMillis());
    }

    /** infra_error never echoes request values: runId and objectiveId are null. */
    private Envelope infra(String code, String message) {
        return new Envelope(Status.INFRA_ERROR, null, null, List.of(Diagnostic.engine(code, message)), null, engineHash, elapsedMillis());
    }

    /** Writes the envelope unless the watchdog already did; returns the exit code of the one written. */
    private int deliver(Envelope envelope) {
        if (!sink.write(envelope.toJson(), envelope.status().exitCode())) {
            // The watchdog won: wait for its exit code however long its write takes (no timeout).
            return sink.awaitExitCode();
        }
        reportInfra(envelope);
        return sink.awaitExitCode();
    }

    /** The one stderr line of an infra_error envelope; a failed write has printed its own line instead. */
    private void reportInfra(Envelope envelope) {
        if (envelope.status() == Status.INFRA_ERROR && !sink.writeFailed()) {
            errors.println("farmbots: " + envelope.diagnostics().get(0).message().replace('\n', ' ').replace('\r', ' '));
        }
    }



    /** Milliseconds since the JVM started; 0 when its start is unknown (that run is infra_error). */
    private long elapsedMillis() {
        long start = startNanos;
        return start == START_UNKNOWN ? 0 : (clock.nanoTime() - start) / NANOS_PER_MILLI;
    }
}
