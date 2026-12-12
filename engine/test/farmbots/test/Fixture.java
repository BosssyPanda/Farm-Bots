package farmbots.test;

import farmbots.core.Budget;
import farmbots.core.DroneImpl;
import farmbots.core.FarmWorld;
import farmbots.core.FrameRecorder;
import farmbots.core.Plot;
import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/** A plot with its budget, recorder and drone at (0, 0), wired the way a run wires them. */
final class Fixture {
    static final int TICKS = 5_000;
    static final int STEPS = 1_000_000;
    private static final Pattern ACTION = Pattern.compile("\"a\":\"(\\w+)\"");

    final Budget budget;
    final FarmWorld world;
    final FrameRecorder recorder;
    final DroneImpl drone;

    Fixture(int width, int height, int tickLimit, int stepLimit) {
        budget = new Budget(tickLimit, stepLimit);
        recorder = new FrameRecorder(width, height, 0, 0, 0);
        world = new FarmWorld(Plot.of(width, height), budget, recorder);
        drone = new DroneImpl(world, budget, recorder, 0, 0);
    }

    static Fixture plot(int width, int height) {
        return new Fixture(width, height, TICKS, STEPS);
    }

    /** The action of each frame, in order: "move", "plant", ..., "end". */
    static List<String> kinds(List<String> frames) {
        List<String> kinds = new ArrayList<>();
        for (String frame : frames) {
            Matcher matcher = ACTION.matcher(frame);
            kinds.add(matcher.find() ? matcher.group(1) : "?");
        }
        return kinds;
    }
}
