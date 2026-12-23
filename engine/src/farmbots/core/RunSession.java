package farmbots.core;

import java.util.Map;
import java.util.Optional;
import java.util.function.IntConsumer;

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
 *
 * <p>The hidden harness (M1 step 4) runs one session per case on the case's {@link Plot}, without stored
 * frames, and every case of a run writes to the run's one OutputCap. So a torn write counts for the session
 * in which it happened: the session notes the cap's last torn write when it starts and looks only for a
 * newer one.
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
    /** The Archive folder this run's player code reads and writes (docs/content/files.md): the plot's files at the start. */
    private final VirtualFolder folder;
    /** The cap's last torn write before this session started (a harness case before this one), or null. */
    private final StackOverflowError tornBefore;

    /** A run on an empty plot of this size, recording frames. */
    public RunSession(Budget budget, OutputCap output, int width, int height) {
        this(budget, output, Plot.of(width, height), true);
    }

    /**
     * A run on the plot; recordFrames false keeps no frames (a hidden case: nothing replays it). The drone, the
     * shelf and the ledger record in one recorder, whose start keyframe is the plot.
     */
    public RunSession(Budget budget, OutputCap output, Plot plot, boolean recordFrames) {
        this.budget = budget;
        this.output = output;
        this.tornBefore = output.tornWrite().orElse(null);
        this.recorder = new FrameRecorder(plot, START_X, START_Y, plot.farm() == null ? START_TICK : plot.farm().tick(), recordFrames);
        this.folder = new VirtualFolder(plot.files());
        this.world = new FarmWorld(plot, budget, recorder);
        this.drone = new DroneImpl(world, budget, recorder, START_X, START_Y);
        if (plot.farm() != null) {
            world.attach(new FarmMachines(world, drone, budget, recorder));
        }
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
            torn = output.tornWrite().filter(write -> write != tornBefore);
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
        return new Envelope.RunPart(recorder.finish(), budget.ticks(), budget.tickLimit(), output.text(), output.truncated(), runtimeError).withOps(counted());
    }

    /** The run so far, readable from another thread while it runs (the watchdog's time_limit envelope). */
    public Envelope.RunPart snapshotPart() {
        return new Envelope.RunPart(recorder.snapshot(), budget.ticks(), budget.tickLimit(), output.text(), output.truncated(), null).withOps(counted());
    }

    /** The world's counted operations so far (the run's own: one session, one world). */
    private Envelope.Ops counted() {
        OpCounter ops = world.ops();
        return new Envelope.Ops(ops.compares(), ops.swaps(), ops.probes());
    }

    /**
     * The farm part of a farm run's envelope (FarmResult): the field afterwards and the harvest and pack events, as one
     * JSON object; null when this is not the player's own farm.
     */
    public String farmJson() {
        return world.isFarm() ? FarmResult.json(world) : null;
    }

    /** The run's Archive folder: player code reaches it only through the farmbots.files types. */
    public VirtualFolder folder() {
        return folder;
    }

    public DroneImpl drone() {
        return drone;
    }

    public FarmWorld world() {
        return world;
    }

    /** Tells onFrame the index of each action frame the run stores (FrameRecorder.listen; the content tool only). */
    public void listen(IntConsumer onFrame) {
        recorder.listen(onFrame);
    }

    /** How many frames the run has produced so far (stored or not): the step debugger's "frames that have happened". */
    public int frameCount() {
        return recorder.produced();
    }

    /** The budget limit the run reached, if any: TICKS when it ran out of ticks (which still ends with status ok). */
    public Optional<BudgetStop.Reason> limitReached() {
        return budget.limitReached();
    }

    /** The last value of each watched name (FrameRecorder.watchValues). */
    public Map<String, String> watchValues() {
        return recorder.watchValues();
    }
}
