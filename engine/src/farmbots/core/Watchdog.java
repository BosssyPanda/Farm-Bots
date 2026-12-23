package farmbots.core;

import java.util.concurrent.locks.LockSupport;
import java.util.function.LongSupplier;

/**
 * The run's deadline keeper (blueprint D2), on its own daemon thread. At the deadline it runs
 * onExpire (Main: expire the budget, so the next engine call throws BudgetStop TIME). At the grace
 * time it runs onGrace (Main: write the time_limit envelope and halt), which ends a program that never
 * calls the engine again. It never stops a thread; cancel() ends the watch.
 *
 * <p>Two ways to start. {@link #start} has fixed times. {@link #startUnarmed} waits, doing nothing, until
 * {@link #arm} says the player's code is starting: the deadline is then the later of a fixed time and
 * "the moment the watchdog thread reads the clock after arm() + a window", so time spent before that
 * moment (JVM start, compiles) cannot use up the player's time. The thread reads the clock, not the
 * caller, so a caller on a busy machine pays nothing for it.
 *
 * <p>A start may also name what is left ({@link #start(Clock, long, long, LongSupplier, Runnable, Runnable)}): asked at the
 * deadline, it moves the deadline by that many nanoseconds, so a program the machine let wait gets its time.
 */
public final class Watchdog {
    private static final LongSupplier NOTHING_LEFT = () -> 0;
    /** The shortest move of a deadline, so a program that gets no processor time costs no busy waiting. */
    private static final long SHORTEST_MOVE_NANOS = 1_000_000;

    private final Clock clock;
    private final LongSupplier left;
    private final Runnable onExpire;
    private final Runnable onGrace;
    private final Thread thread;
    private volatile boolean cancelled;
    // The times, in the watchdog thread's hands once armed. A fixed start sets them at once.
    private volatile boolean armed;
    private volatile boolean fixed;
    private volatile long baseExpireAt;
    private volatile long windowNanos;
    private volatile long graceNanos;
    private long expireAt;
    private long graceAt;

    private Watchdog(Clock clock, LongSupplier left, Runnable onExpire, Runnable onGrace) {
        this.clock = clock;
        this.left = left;
        this.onExpire = onExpire;
        this.onGrace = onGrace;
        this.thread = new Thread(this::watch, "farmbots-watchdog");
        thread.setDaemon(true);
        thread.setPriority(Thread.MAX_PRIORITY);
    }

    /** Starts watching; times are clock.nanoTime() values. */
    public static Watchdog start(Clock clock, long expireAtNanos, long graceAtNanos, Runnable onExpire, Runnable onGrace) {
        return start(clock, expireAtNanos, graceAtNanos, NOTHING_LEFT, onExpire, onGrace);
    }

    /** As above, but at the deadline {@code left} says how many nanoseconds are still to go: the deadline and the grace time move by them; 0 or less: it is over. */
    public static Watchdog start(Clock clock, long expireAtNanos, long graceAtNanos, LongSupplier left, Runnable onExpire, Runnable onGrace) {
        if (graceAtNanos - expireAtNanos < 0) {
            throw new IllegalArgumentException("the grace time must not come before the deadline");
        }
        Watchdog watchdog = new Watchdog(clock, left, onExpire, onGrace);
        watchdog.expireAt = expireAtNanos;
        watchdog.graceAt = graceAtNanos;
        watchdog.fixed = true;
        watchdog.armed = true;
        watchdog.thread.start();
        return watchdog;
    }

    /** Starts a watchdog that does nothing until {@link #arm} is called (or cancel()). */
    public static Watchdog startUnarmed(Clock clock, Runnable onExpire, Runnable onGrace) {
        Watchdog watchdog = new Watchdog(clock, NOTHING_LEFT, onExpire, onGrace);
        watchdog.thread.start();
        return watchdog;
    }

    /**
     * The player's code is starting. The deadline becomes the later of notBeforeNanos and (the watchdog thread's
     * clock reading) + windowNanos; the grace action follows graceNanos after it. Only the first call counts.
     */
    public void arm(long notBeforeNanos, long windowNanos, long graceNanos) {
        if (graceNanos < 0 || windowNanos < 0) {
            throw new IllegalArgumentException("the window and the grace time must not be negative");
        }
        if (armed) {
            return;
        }
        this.baseExpireAt = notBeforeNanos;
        this.windowNanos = windowNanos;
        this.graceNanos = graceNanos;
        this.armed = true;
        LockSupport.unpark(thread);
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
        boolean timed = false;
        while (!cancelled) {
            if (!armed) {
                // Nothing to watch yet; arm() and cancel() unpark, and a spurious wake-up just loops.
                LockSupport.park();
                continue;
            }
            long now = clock.nanoTime();
            if (!timed) {
                timed = true;
                if (!fixed) {
                    // The later of the two, by differences: nanoTime values may wrap.
                    long windowEnd = now + windowNanos;
                    expireAt = windowEnd - baseExpireAt >= 0 ? windowEnd : baseExpireAt;
                    graceAt = expireAt + graceNanos;
                }
            }
            if (!expired && now - expireAt >= 0) {
                long more = left.getAsLong();
                if (more > 0) {
                    long moved = now + Math.max(more, SHORTEST_MOVE_NANOS);
                    graceAt += moved - expireAt;
                    expireAt = moved;
                    continue;
                }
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
