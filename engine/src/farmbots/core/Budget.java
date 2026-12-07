package farmbots.core;

import java.util.Optional;

/**
 * Counts a run's ticks and engine calls (steps) and enforces their limits and the wall-clock deadline.
 * Every engine call starts with {@link #step()}; actions then pay with {@link #spendTicks(int)}. The
 * first stop is sticky: every later engine call rethrows it, so player code that swallows it with
 * catch (Throwable) still cannot go on driving the farm. The watchdog thread calls {@link #expire()};
 * everything else runs on the player's thread.
 */
public final class Budget {
    private final int tickLimit;
    private final int stepLimit;
    private int ticks;
    private int steps;
    private volatile boolean expired;
    private BudgetStop stop;

    public Budget(int tickLimit, int stepLimit) {
        if (tickLimit < 1 || stepLimit < 1) {
            throw new IllegalArgumentException("budget limits must be positive, got ticks " + tickLimit + " and steps " + stepLimit);
        }
        this.tickLimit = tickLimit;
        this.stepLimit = stepLimit;
    }

    /** Counts one engine call. Throws the run's BudgetStop once it has stopped, expired or used its steps. */
    public void step() {
        if (stop != null) {
            throw stop;
        }
        if (expired) {
            throw stopWith(BudgetStop.Reason.TIME, "The run reached its time limit.");
        }
        steps++;
        if (steps > stepLimit) {
            throw stopWith(BudgetStop.Reason.STEPS, "The run reached its limit of " + stepLimit + " engine calls.");
        }
    }

    /** Pays for an action that the caller has already counted with step(). Refuses a cost past the limit. */
    public void spendTicks(int cost) {
        if (cost < 0) {
            throw new IllegalArgumentException("tick cost must not be negative, got " + cost);
        }
        if (stop != null) {
            throw stop;
        }
        if (ticks + cost > tickLimit) {
            throw stopWith(BudgetStop.Reason.TICKS, "The run reached its limit of " + tickLimit + " ticks.");
        }
        ticks += cost;
    }

    /** Called by the watchdog at the deadline: the next engine call stops the run with TIME. */
    public void expire() {
        expired = true;
    }

    public boolean isExpired() {
        return expired;
    }

    public int ticks() {
        return ticks;
    }

    public int steps() {
        return steps;
    }

    public int tickLimit() {
        return tickLimit;
    }

    /** The stop that ended the run, if it has stopped. */
    public Optional<BudgetStop> stop() {
        return Optional.ofNullable(stop);
    }

    private BudgetStop stopWith(BudgetStop.Reason reason, String message) {
        stop = new BudgetStop(reason, message);
        return stop;
    }
}
