package farmbots.core;

import java.io.OutputStream;
import java.io.PrintStream;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.atomic.AtomicBoolean;

/**
 * The engine's only path to fd 1 (blueprint A4): the main thread and the watchdog both offer an
 * envelope, and exactly one is written, followed by a newline. The other writer learns it lost and can
 * wait for the winner's exit code.
 */
public final class EnvelopeSink {
    private static final int NOT_WRITTEN = -1;

    private final OutputStream out;
    private final PrintStream errors;
    private final AtomicBoolean claimed = new AtomicBoolean();
    private final CountDownLatch written = new CountDownLatch(1);
    private volatile int exitCode = NOT_WRITTEN;
    private volatile boolean failed;

    /** out is the real stdout, opened by the engine before any player code runs; errors is the real stderr. */
    public EnvelopeSink(OutputStream out, PrintStream errors) {
        this.out = out;
        this.errors = errors;
    }

    /**
     * Writes json and a newline if no envelope was written yet; returns whether this call wrote. A
     * failed write (any Throwable) still counts as the one write: its exit code becomes infra_error's
     * and one line goes to stderr. Either way an exit code is published, so waiters never hang.
     */
    public boolean write(byte[] json, int exitCode) {
        if (!claimed.compareAndSet(false, true)) {
            return false;
        }
        int published = Status.INFRA_ERROR.exitCode();
        try {
            out.write(json);
            out.write('\n');
            out.flush();
            published = exitCode;
        } catch (Throwable t) {
            // The engine's one envelope could not be delivered; whatever went wrong, the run ends as infra_error.
            failed = true;
            errors.println("farmbots: the envelope could not be written: " + t.toString().replace('\n', ' ').replace('\r', ' '));
        } finally {
            this.exitCode = published;
            written.countDown();
        }
        return true;
    }

    /** Whether the winning write failed (its stderr line is already printed). */
    public boolean writeFailed() {
        return failed;
    }

    public boolean isClaimed() {
        return claimed.get();
    }

    /**
     * The winner's exit code, waiting as long as its write takes: no timeout (the runner's outer
     * wall-clock kill is the backstop) and no interruption (player code can set the main thread's
     * interrupt flag). write() always publishes a code, so this returns once the winner is done.
     */
    public int awaitExitCode() {
        boolean interrupted = false;
        while (true) {
            try {
                written.await();
                break;
            } catch (InterruptedException e) {
                interrupted = true;
            }
        }
        if (interrupted) {
            Thread.currentThread().interrupt();
        }
        return exitCode;
    }
}
