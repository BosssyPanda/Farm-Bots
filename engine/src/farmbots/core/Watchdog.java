package farmbots.core;

import java.util.concurrent.locks.LockSupport;

/**
 * The run's deadline keeper (blueprint D2), on its own daemon thread. At the deadline it runs
 * onExpire (Main: expire the budget, so the next engine call throws BudgetStop TIME). At the grace
 * time it runs onGrace (Main: write the time_limit envelope and halt), which ends a program that never
 * calls the engine again. It never stops a thread; cancel() ends the watch.
 */
public final class Watchdog {
    private final Clock clock;
    private final long expireAt;
    private final long graceAt;
    private final Runnable onExpire;
    private final Runnable onGrace;
    private final Thread thread;
    private volatile boolean cancelled;

    private Watchdog(Clock clock, long expireAt, long graceAt, Runnable onExpire, Runnable onGrace) {
        if (graceAt - expireAt < 0) {
            throw new IllegalArgumentException("the grace time must not come before the deadline");
        }
        this.clock = clock;
        this.expireAt = expireAt;
        this.graceAt = graceAt;
        this.onExpire = onExpire;
        this.onGrace = onGrace;
        this.thread = new Thread(this::watch, "farmbots-watchdog");
        thread.setDaemon(true);
        thread.setPriority(Thread.MAX_PRIORITY);
    }

    /** Starts watching; times are clock.nanoTime() values. */
    public static Watchdog start(Clock clock, long expireAtNanos, long graceAtNanos, Runnable onExpire, Runnable onGrace) {
        Watchdog watchdog = new Watchdog(clock, expireAtNanos, graceAtNanos, onExpire, onGrace);
        watchdog.thread.start();
        return watchdog;
    }

    /** Stops watching; an action already running finishes. */
    public void cancel() {
        cancelled = true;
        LockSupport.unpark(thread);
    }

    /** Waits up to millis for the watchdog thread to end; true when it has. */
    public boolean awaitDone(long millis) throws InterruptedException {
        thread.join(millis);
        return !thread.isAlive();
    }

    public boolean isDaemon() {
        return thread.isDaemon();
    }

    private void watch() {
        boolean expired = false;
        while (!cancelled) {
            long now = clock.nanoTime();
            if (!expired && now - expireAt >= 0) {
                expired = true;
                onExpire.run();
                continue;
            }
            if (now - graceAt >= 0) {
                onGrace.run();
                return;
            }
            // parkNanos may return early (unpark, spurious wake-up); the loop re-reads the clock.
            LockSupport.parkNanos((expired ? graceAt : expireAt) - now);
        }
    }
}
