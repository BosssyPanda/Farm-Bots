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
import farmbots.verify.FarmEntry;
import farmbots.verify.FeatureSet;
import farmbots.verify.Gate;
import farmbots.verify.PlayerClassLoader;
import farmbots.verify.PlayerCompiler;
import farmbots.verify.EntryPoint;
import farmbots.verify.SourceMap;
import java.io.PrintStream;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * {@code Main farm <request.json>}: one run of the player's own farm (the Farm Program on the saved field). The request
 * is a contract v2 request with mode "farm", objectiveId "farm" and a save holding the farm and the unlocks
 * ({@link FarmRequest}); the files are the Farm Program (class Strategy; a method {@code int packs(int crops)} is what
 * the Packing Press asks). The program runs on the saved field for at most {@link Limits#FARM_TICK_LIMIT} ticks in a
 * living world (moisture falls, growth follows it, see core.Living); reaching the tick limit ends the run ok.
 *
 * <p>The envelope is a run envelope: the replay in run.frames, and, when the run ended ok, the run's member "farm" with
 * the field afterwards and one event per harvested crop (FarmResult). Any other ending (a crash, a time limit, a limit of
 * engine calls, a compile error) leaves no farm member: the browser keeps the field as it was before the run. Same
 * program and same field give the same reply. Everything else is as in run mode (EngineCommand).
 */
public final class FarmCommand extends EngineCommand {
    static final String MODE = "farm";
    /** The objectiveId a farm request carries and its reply echoes. */
    public static final String FARM_ID = "farm";
    private static final String UNREADABLE_MESSAGE = "(its message could not be read)";

    private final Map<String, FeatureSet.Unlock> features;
    private final Map<String, String> challenges;
    private final Budget budget = new Budget(Limits.FARM_TICK_LIMIT, Limits.RUN_STEP_LIMIT);
    private volatile RunSession session;

    /** features is the registry the Gate names unlocking objectives from (Content.features()); challenges names the lesson that opens each crop and machine. */
    public FarmCommand(Clock clock, JvmStart jvmStart, EnvelopeSink sink, PrintStream errors, Halter halter, long deadlineMillis,
            long graceMillis, Map<String, FeatureSet.Unlock> features, Map<String, String> challenges) {
        super(MODE, clock, jvmStart, sink, errors, halter, deadlineMillis, graceMillis);
        this.features = Map.copyOf(features);
        this.challenges = Map.copyOf(challenges);
    }

    @Override
    Envelope run(RunRequest parsed) {
        FarmRequest farm;
        try {
            farm = FarmRequest.of(parsed.save(), challenges);
        } catch (RequestException e) {
            return infra(REQUEST_CODE, e.getMessage());
        }
        Gate gate = new Gate(AllowList.STANDARD, FeatureSet.of(features, farm.features()), List.of());
        PlayerCompiler.Compilation compilation = compile(parsed, gate);
        if (!compilation.ok()) {
            return finished(compilation.status(), compilation.diagnostics(), null, null);
        }
        Optional<FarmEntry> entry = FarmEntry.find(new PlayerClassLoader(compilation.classes()));
        if (entry.isEmpty()) {
            return finished(Status.COMPILE_ERROR, List.of(EntryPoint.missing()), null, null);
        }
        RunSession run = new RunSession(budget, output(), farm.plot(), true);
        session = run;
        RunSession.Outcome outcome = captured(() -> run.run(entry.get()));
        run.seal();
        Envelope.RuntimeError error = outcome.thrown() == null ? null : runtimeError(outcome.thrown(), compilation);
        Envelope.RunPart part = run.runPart(error);
        return finished(outcome.status(), List.of(), outcome.status() == Status.OK ? part.withFarm(run.farmJson()) : part, null);
    }

    @Override
    void expire() {
        budget.expire();
    }

    /** The time_limit envelope from the run so far: its frames, and never a farm member (the field stays as it was). */
    @Override
    Envelope timeLimit() {
        RunSession run = session;
        if (run == null) {
            return timedOut(List.of(Diagnostic.engine("time-limit", NOT_STARTED)), null, null);
        }
        return timedOut(List.of(), run.snapshotPart(), null);
    }

    /** As RunCommand's: getMessage() and getStackTrace() can be player code, so whatever they throw leaves a neutral reading. */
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
