package farmbots.core;

import farmbots.api.Drone;
import java.util.Optional;

/**
 * One run of a player program on a fresh plot: the world, the drone at (0, 0), the frame recorder and
 * the budget. How the run ends decides its status: a budget stop (even one the program swallowed)
 * outranks everything else; TICKS ends a run normally (ok), STEPS and TIME end it as time_limit; an
 * OutOfMemoryError is memory_limit; any other throwable is a runtime_error.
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
        this.recorder = new FrameRecorder(width, START_X, START_Y, START_TICK);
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
        Optional<BudgetStop> stop = budget.stop();
        if (stop.isPresent()) {
            return new Outcome(stop.get().reason() == BudgetStop.Reason.TICKS ? Status.OK : Status.TIME_LIMIT, null);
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

    /** The finished run: all frames (an end frame last), output and the runtime error, if any. */
    public Envelope.RunPart runPart(Envelope.RuntimeError runtimeError) {
        return new Envelope.RunPart(recorder.finish(), budget.tickLimit(), output.text(), output.truncated(), runtimeError);
    }

    /** The run so far, readable from another thread while it runs (the watchdog's time_limit envelope). */
    public Envelope.RunPart snapshotPart() {
        return new Envelope.RunPart(recorder.snapshot(), budget.tickLimit(), output.text(), output.truncated(), null);
    }

    public Drone drone() {
        return drone;
    }

    public FarmWorld world() {
        return world;
    }
}
