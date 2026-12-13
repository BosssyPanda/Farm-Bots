package farmbots.test;

import farmbots.cli.DrillCommand;
import farmbots.cli.JvmStart;
import farmbots.core.Clock;
import farmbots.core.EnvelopeSink;
import farmbots.core.Halter;
import farmbots.core.Limits;
import java.io.FileDescriptor;
import java.io.FileOutputStream;
import java.io.PrintStream;
import java.nio.charset.StandardCharsets;

/**
 * The second JVM of the determinism test (DeterminismTests): runs each request file named on the command
 * line through DrillCommand on the fixture steps (StepFixtures), as Main's drill mode does, writing one envelope line
 * per request to fd 1. Each request's deadline counts from its own start, and nothing halts the JVM.
 * Exits with the highest exit code of its requests.
 */
public final class DrillMain {
    private DrillMain() {
    }

    public static void main(String[] args) {
        PrintStream stderr = new PrintStream(new FileOutputStream(FileDescriptor.err), true, StandardCharsets.UTF_8);
        FileOutputStream stdout = new FileOutputStream(FileDescriptor.out);
        // Every request must get its envelope line, so a watchdog envelope does not end the JVM here.
        Halter keepRunning = status -> {
        };
        JvmStart startedNow = () -> 0L;
        int worst = 0;
        for (String path : args) {
            DrillCommand command = new DrillCommand(Clock.SYSTEM, startedNow, new EnvelopeSink(stdout, stderr), stderr, keepRunning,
                    Limits.DRILL_DEADLINE_MILLIS, Limits.WATCHDOG_GRACE_MILLIS, StepFixtures.registry());
            worst = Math.max(worst, command.execute(path));
        }
        System.exit(worst);
    }
}
