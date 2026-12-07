package farmbots.core;

import farmbots.api.Drone;
import java.util.Optional;

/**
 * One run of a player program on a fresh plot: the world, the drone at (0, 0), the frame recorder and
 * the budget. How the run ends decides its status, by precedence (step 3 review outcomes A1 and A2, and
 * the lead ruling of 2026-12-07 that a tear outranks the tick limit):
 * <ol>
 *   <li>a STEPS or TIME limit the budget reached, read from its own sticky state, even when player code
 *       swallowed the stop or never made another engine call: time_limit;</li>
 *   <li>a torn engine call or write: a StackOverflowError that an engine entry point recorded is a
 *       runtime_error, even when the program swallowed it, because that call may have stopped halfway and
 *       the replay may no longer match the world;</li>
 *   <li>the TICKS limit, read the same way: the day's ticks are spent, which ends a run normally (ok);</li>
 *   <li>what the program threw: an OutOfMemoryError is memory_limit, anything else runtime_error;</li>
 *   <li>else ok.</li>
 * </ol>
 */
public final class RunSession {
    /** The run's status, and for runtime_error the throwable that ended it (null otherwise). */
    public record Outcome(Status status, Throwable thrown) {
    }

    private static final int START_X = 0;
    private static final int START_Y = 0;
    private static final int START_TICK = 0;

    private final Budget budget;
    private final OutputCap output;
    private final FarmWorld world;
    private final FrameRecorder recorder;
    private final DroneImpl drone;

    public RunSession(Budget budget, OutputCap output, int width, int height) {
        this.budget = budget;
        this.output = output;
        this.world = new FarmWorld(width, height, budget);
        this.recorder = new FrameRecorder(width, height, START_X, START_Y, START_TICK);
        this.drone = new DroneImpl(world, budget, recorder, START_X, START_Y);
    }

    /** Runs the program on the calling thread. Never throws: every ending becomes an Outcome. */
    public Outcome run(PlayerProgram program) {
        Throwable thrown = null;
        try {
            program.run(drone, world);
        } catch (Throwable t) {
            // The engine boundary: whatever the player's program throws ends the run and is classified below.
            thrown = t;
        }
        return outcome(thrown);
    }

    private Outcome outcome(Throwable thrown) {
        Optional<BudgetStop.Reason> limit = budget.limitReached();
        if (limit.isPresent() && limit.get() != BudgetStop.Reason.TICKS) {
            return new Outcome(Status.TIME_LIMIT, null);
        }
        Optional<StackOverflowError> torn = budget.tornCall();
        if (torn.isEmpty()) {
            torn = output.tornWrite();
        }
        if (torn.isPresent()) {
            return new Outcome(Status.RUNTIME_ERROR, torn.get());
        }
        if (limit.isPresent()) {
            return new Outcome(Status.OK, null);
        }
        if (thrown == null) {
            return new Outcome(Status.OK, null);
        }
        if (thrown instanceof OutOfMemoryError) {
            return new Outcome(Status.MEMORY_LIMIT, null);
        }
        return new Outcome(Status.RUNTIME_ERROR, thrown);
    }

    /**
     * Ends the run for good: the recording gets its end frame and the budget expires, so player code that
     * still runs afterwards (an overridden getMessage(), say) cannot add frames, ticks or watches: every
     * engine call now throws BudgetStop. Call it before any player-overridable method of the outcome.
     */
    public void seal() {
        budget.expire();
        recorder.finish();
    }

    /** The finished run: all frames (an end frame last), the budget's ticks, output and the runtime error, if any. */
    public Envelope.RunPart runPart(Envelope.RuntimeError runtimeError) {
        return new Envelope.RunPart(recorder.finish(), budget.ticks(), budget.tickLimit(), output.text(), output.truncated(), runtimeError);
    }

    /** The run so far, readable from another thread while it runs (the watchdog's time_limit envelope). */
    public Envelope.RunPart snapshotPart() {
        return new Envelope.RunPart(recorder.snapshot(), budget.ticks(), budget.tickLimit(), output.text(), output.truncated(), null);
    }

    public Drone drone() {
        return drone;
    }

    public FarmWorld world() {
        return world;
    }
}
