package farmbots.cli;

import farmbots.core.Clock;
import farmbots.core.Diagnostic;
import farmbots.core.Envelope;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.core.Limits;
import farmbots.core.OutputCap;
import farmbots.core.Rehearsal;
import farmbots.core.RunSession;
import farmbots.core.TraceRecorder;
import farmbots.core.Status;
import farmbots.core.Watchdog;
import farmbots.verify.Gate;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.Repairer;
import farmbots.verify.SourceFile;
import java.io.IOException;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import java.util.function.Supplier;

/**
 * What every engine mode shares (blueprint D2, A4): read the request, run it, and write exactly one
 * envelope. The watchdog starts first but stays idle until the player's code starts (the marker line, see
 * {@link #captured}): JVM boot, the request and the compiles never count against the player. From the marker the
 * deadline is the later of the mode's deadline counted from the JVM's start and the marker plus
 * {@link Limits#playerWindowMillis} (2 s in drill mode, 4 s in run mode); at the deadline the mode's
 * {@link #expire()} stops player code at its next engine call; at the deadline plus the grace period the watchdog
 * writes the mode's {@link #timeLimit()} envelope and halts. So a time_limit envelope always comes from after the
 * marker; a runner that has to stop a JVM that never reached the marker answers infra_error itself. Request and
 * engine failures are infra_error: one stderr line and exit code 2. RunCommand (run mode) and DrillCommand
 * (drill mode) supply the part between the validated request and the envelope.
 *
 * <p>Step 3 review outcomes, for every mode: the engine pins Locale.ROOT and UTC before it compiles
 * anything (C2), so javac's messages, player output and verdict text never follow the host. Just before
 * player code starts, the engine rehearses every path player code can reach (A2, see Rehearsal) and
 * writes {@link #PLAYER_CODE_MARKER} as one line to stderr (A4). With -XX:+ExitOnOutOfMemoryError the
 * JVM exits 3 on any heap exhaustion; the runner reads exit 3 without the marker as compile_error (javac
 * ran out of memory on the player's source) and exit 3 after it as memory_limit. When javac or the Gate
 * crashes, the player sees a plain sentence and stderr gets one "farmbots: the compiler crashed: ..."
 * line with the detail (B7).
 */
public abstract sealed class EngineCommand permits RunCommand, DrillCommand, FarmCommand {
    /** The line written to stderr just before player code starts running (review outcome A4). */
    public static final String PLAYER_CODE_MARKER = "farmbots-marker: player code starts";
    static final String REQUEST_CODE = "infra-request";
    static final String ENGINE_CODE = "infra-engine";
    /** The diagnostic of a time_limit envelope written before any player code ran. */
    static final String NOT_STARTED = "The program did not start running before the time limit.";
    private static final String UTC = "UTC";
    private static final long NANOS_PER_MILLI = 1_000_000L;
    private static final long START_UNKNOWN = Long.MIN_VALUE;

    private final String mode;
    private final Clock clock;
    private final JvmStart jvmStart;
    private final EnvelopeSink sink;
    private final PrintStream errors;
    private final Halter halter;
    private final long deadlineMillis;
    private final long graceMillis;
    private final OutputCap output = new OutputCap(Limits.MAX_STDOUT_BYTES);
    private volatile Watchdog watchdog;
    private volatile long startNanos = START_UNKNOWN;
    private volatile String engineHash;
    private volatile RunRequest request;
    /** Autocorrect's reply fields for this run (Repairer.Result.json()), or null; set by compile. */
    private volatile String repairJson;
    private volatile List<SourceFile> repairedFiles;

    /**
     * mode is the subcommand (the request's mode must match it); jvmStart anchors the deadline (Main: the
     * JVM's own uptime); sink holds the real stdout; errors is the real stderr; halter ends the JVM when
     * the watchdog writes the envelope.
     */
    EngineCommand(String mode, Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis) {
        this.mode = mode;
        this.clock = clock;
        this.jvmStart = jvmStart;
        this.sink = sink;
        this.errors = errors;
        this.halter = halter;
        this.deadlineMillis = deadlineMillis;
        this.graceMillis = graceMillis;
    }

    /** Runs the request at requestPath; returns the exit code of the envelope that was written. */
    public final int execute(String requestPath) {
        try {
            // Before javac or player code runs: no message, case mapping, number format or time may follow the host.
            Locale.setDefault(Locale.ROOT);
            TimeZone.setDefault(TimeZone.getTimeZone(UTC));
            try {
                engineHash = Main.engineHashFull().substring(0, Main.ENGINE_HASH_LENGTH);
            } catch (IOException e) {
                return deliver(infra(ENGINE_CODE, e.getMessage()));
            }
            long upNanos = Math.max(0, jvmStart.uptimeMillis()) * NANOS_PER_MILLI;
            startNanos = clock.nanoTime() - upNanos;
            watchdog = Watchdog.startUnarmed(clock, this::expire, this::onGrace);
            return deliver(envelope(requestPath));
        } catch (RuntimeException | Error e) {
            // An engine failure, not the player's: report it as infra_error rather than crash without an envelope.
            return deliver(infra(ENGINE_CODE, "the engine failed: " + e));
        } finally {
            Watchdog running = watchdog;
            if (running != null) {
                running.cancel();
            }
        }
    }

    private Envelope envelope(String requestPath) {
        RunRequest parsed;
        try {
            parsed = RunRequest.read(requestPath, mode);
        } catch (RequestException e) {
            return infra(REQUEST_CODE, e.getMessage());
        }
        request = parsed;
        return run(parsed);
    }

    /** The mode's part, on the main thread: from the validated request to the envelope. */
    abstract Envelope run(RunRequest parsed);

    /** The deadline has passed (the watchdog's thread): player code must stop at its next engine call. */
    abstract void expire();

    /**
     * The time_limit envelope from what has run so far, for the watchdog's thread at the deadline plus the
     * grace (see {@link #timedOut}). It must run no player code: the main thread may still be running it.
     */
    abstract Envelope timeLimit();

    /** Compiles the request's files through gate; a compiler crash also goes to stderr as one line for developers (B7). */
    final PlayerCompiler.Compilation compile(RunRequest parsed, Gate gate) {
        PlayerCompiler compiler = new PlayerCompiler();
        PlayerCompiler.Compilation compilation = compiler.compile(parsed.wrapper(), parsed.files(), gate);
        if (compilation.crashDetail() != null) {
            // The player's diagnostic is a plain sentence; the detail is for developers, as one stderr line.
            errors.println("farmbots: the compiler crashed: " + oneLine(compilation.crashDetail()));
        }
        if (compilation.status() == Status.COMPILE_ERROR) {
            // Autocorrect, before the marker line: it never uses the player's time. All or nothing: a repair stands only when
            // the whole repaired text compiles and passes the Gate (and the step's own edit rule, see repairContext).
            Repairer.Result repaired = Repairer.repair(parsed.wrapper(), parsed.files(), compilation,
                    files -> compiler.compile(parsed.wrapper(), files, gate), repairContext(parsed));
            if (repaired != null) {
                repairJson = repaired.json();
                if (repaired.ask() == null) {
                    repairedFiles = repaired.files();
                    return repaired.compilation();
                }
            }
        }
        return compilation;
    }

    /** Adds reply members (JSON without braces), such as the step debugger's trace, after autocorrect's. */
    final void addMembers(String members) {
        String now = repairJson;
        repairJson = now == null ? members : now + "," + members;
    }

    /** The end of the trace: a "stop" step with the plain error line when the program stopped on an error or on the tick limit, else "end". */
    final void finishTrace(TraceRecorder trace, Envelope.RuntimeError error, boolean outOfTicks, List<SourceFile> files) {
        if (trace == null) {
            return;
        }
        String line = null;
        if (error != null) {
            line = error.message() == null || error.message().isBlank() ? error.type() : error.type() + ": " + error.message();
        } else if (outOfTicks) {
            line = "The program used up all the steps it may take.";
        }
        trace.finish(line, error == null ? null : fileIndex(error.file(), files), error == null ? null : error.line());
        addMembers("\"trace\":" + trace.json());
    }

    static boolean outOfMoves(RunSession session) {
        return session.limitReached().filter(reason -> reason == farmbots.core.BudgetStop.Reason.TICKS || reason == farmbots.core.BudgetStop.Reason.STEPS).isPresent();
    }

    /** The index of the player file an error names (the request's order); null when it names none or an unknown one. */
    public static Integer fileIndex(String name, List<SourceFile> files) {
        if (name == null) {
            return null;
        }
        for (int i = 0; i < files.size(); i++) {
            if (files.get(i).name().equals(name)) {
                return i;
            }
        }
        return null;
    }

    /** What autocorrect may not touch (the code the player got) and the step's edit rule; none by default (a free-plot run). */
    Repairer.Context repairContext(RunRequest parsed) {
        return Repairer.Context.NONE;
    }

    /** The files the run uses: the player's, or autocorrect's repair of them once compile has made one. */
    final List<SourceFile> files(RunRequest parsed) {
        List<SourceFile> repaired = repairedFiles;
        return repaired == null ? parsed.files() : repaired;
    }

    /**
     * Runs player code with System.out and System.err on the output cap. They are never given back: player
     * code can still run after the program returns (an overridden getMessage(), a thread it started), and
     * its output must not reach fd 1. The PrintStream writes straight through to the cap, so nothing needs
     * flushing (a flush would wait on a lock player code can hold). First the rehearsal, at this shallow
     * depth and on this thread, then the marker line, written and flushed before any player code runs. The marker
     * is also what starts the deadline's clock for the player (the watchdog's arm): from here on the player has
     * until the later of the mode's deadline from the JVM's start and the marker plus the player window.
     */
    final <T> T captured(Supplier<T> player) {
        Rehearsal.run();
        PrintStream capture = new PrintStream(output, true, StandardCharsets.UTF_8);
        System.setOut(capture);
        System.setErr(capture);
        errors.println(PLAYER_CODE_MARKER);
        errors.flush();
        Watchdog running = watchdog;
        if (running != null) {
            running.arm(startNanos + deadlineMillis * NANOS_PER_MILLI, Limits.playerWindowMillis(deadlineMillis) * NANOS_PER_MILLI,
                    graceMillis * NANOS_PER_MILLI);
        }
        return player.get();
    }

    /** The run's one output cap: player output goes there and never reaches fd 1. */
    final OutputCap output() {
        return output;
    }

    final Clock clock() {
        return clock;
    }

    /**
     * The envelope of a request that ran to an end on the main thread; also the watchdog's, for an objective
     * run whose visible run had already ended other than ok (RunCommand). The request must have been read.
     */
    final Envelope finished(Status status, List<Diagnostic> diagnostics, Envelope.RunPart run, String verdict) {
        return new Envelope(status, request.runId(), request.objectiveId(), diagnostics, run, verdict, engineHash, elapsedMillis(), repairJson);
    }

    /** A time_limit envelope for {@link #timeLimit()}: the request's ids once it was read, else null. */
    final Envelope timedOut(List<Diagnostic> diagnostics, Envelope.RunPart run, String verdict) {
        RunRequest parsed = request;
        return new Envelope(Status.TIME_LIMIT, parsed == null ? null : parsed.runId(), parsed == null ? null : parsed.objectiveId(), diagnostics,
                run, verdict, engineHash, elapsedMillis(), repairJson);
    }

    /** infra_error never echoes request values: runId and objectiveId are null. */
    final Envelope infra(String code, String message) {
        return new Envelope(Status.INFRA_ERROR, null, null, List.of(Diagnostic.engine(code, message)), null, engineHash, elapsedMillis());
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
            errors.println("farmbots: " + oneLine(envelope.diagnostics().get(0).message()));
        }
    }

    private static String oneLine(String text) {
        return text.replace('\n', ' ').replace('\r', ' ');
    }

    /** Milliseconds since the JVM started; 0 when its start is unknown (that run is infra_error). */
    private long elapsedMillis() {
        long start = startNanos;
        return start == START_UNKNOWN ? 0 : (clock.nanoTime() - start) / NANOS_PER_MILLI;
    }
}
