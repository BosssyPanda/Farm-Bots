package farmbots.core;

import java.util.Optional;

/**
 * Counts a run's ticks and engine calls (steps) and enforces their limits and the wall-clock deadline.
 * Every engine call starts with {@link #step()}; actions then pay with {@link #spendTicks(int)}. The
 * first stop is sticky: every later engine call rethrows it, so player code that swallows it (a
 * {@code finally} block that returns) still cannot go on driving the farm. The watchdog thread calls
 * {@link #expire()}; everything else runs on the player's thread.
 *
 * <p>Tear safety (step 3 review outcome A1). A StackOverflowError strikes when a method is entered, so
 * code that makes no call between two statements cannot be torn between them. The three stops are built
 * here, once, and the stop path stores the stop and throws it with no call in between. Whatever player
 * code then swallows, {@link #limitReached()} still tells which limit the run reached. An engine entry
 * point that sees a StackOverflowError records it in {@link #torn} with one field store and rethrows it
 * (outcome A2): that engine call may have stopped halfway.
 */
public final class Budget {
    private final int tickLimit;
    private final int stepLimit;
    private final BudgetStop ticksStop;
    private final BudgetStop stepsStop;
    private final BudgetStop timeStop;
    /** Volatile: the watchdog reads it for the time_limit envelope while the player's thread runs. */
    private volatile int ticks;
    private int steps;
    private volatile boolean expired;
    private BudgetStop stop;
    /**
     * The StackOverflowError an engine entry point saw last (a torn engine call), or null. Package-private
     * so the entry point's handler can record it with one field store: a method call there could overflow
     * again.
     */
    StackOverflowError torn;

    public Budget(int tickLimit, int stepLimit) {
        if (tickLimit < 1 || stepLimit < 1) {
            throw new IllegalArgumentException("budget limits must be positive, got ticks " + tickLimit + " and steps " + stepLimit);
        }
        this.tickLimit = tickLimit;
        this.stepLimit = stepLimit;
        this.ticksStop = new BudgetStop(BudgetStop.Reason.TICKS, "The run reached its limit of " + tickLimit + " ticks.");
        this.stepsStop = new BudgetStop(BudgetStop.Reason.STEPS, "The run reached its limit of " + stepLimit + " engine calls.");
        this.timeStop = new BudgetStop(BudgetStop.Reason.TIME, "The run reached its time limit.");
    }

    /**
     * Counts one engine call. Throws the run's BudgetStop once it has stopped, expired or used its steps.
     * Makes no method call: nothing in here can overflow the stack.
     */
    public void step() {
        BudgetStop stopped = stop;
        if (stopped != null) {
            throw stopped;
        }
        if (expired) {
            stop = timeStop;
            throw timeStop;
        }
        steps++;
        if (steps > stepLimit) {
            stop = stepsStop;
            throw stepsStop;
        }
    }

    /**
     * Pays for an action that the caller has already counted with step(). Refuses a cost past the limit:
     * the refused action pays nothing, so ticks never pass the limit.
     */
    public void spendTicks(int cost) {
        if (cost < 0) {
            throw new IllegalArgumentException("tick cost must not be negative, got " + cost);
        }
        BudgetStop stopped = stop;
        if (stopped != null) {
            throw stopped;
        }
        int spent = ticks;
        if (spent + cost > tickLimit) {
            stop = ticksStop;
            throw ticksStop;
        }
        ticks = spent + cost;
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

    /** The stop that ended the run, if one was thrown. */
    public Optional<BudgetStop> stop() {
        return Optional.ofNullable(stop);
    }

    /**
     * The limit the run reached, from the budget's own state, whatever did or did not propagate: the stored
     * stop; else TIME once the deadline has passed; else STEPS once the engine calls passed their limit
     * (step() counts before it checks). TICKS comes only from the stored stop, because a refused action
     * pays nothing and the tick count never passes its limit.
     */
    public Optional<BudgetStop.Reason> limitReached() {
        BudgetStop stopped = stop;
        if (stopped != null) {
            return Optional.of(stopped.reason());
        }
        if (expired) {
            return Optional.of(BudgetStop.Reason.TIME);
        }
        if (steps > stepLimit) {
            return Optional.of(BudgetStop.Reason.STEPS);
        }
        return Optional.empty();
    }

    /** The StackOverflowError an engine entry point recorded (a torn engine call), if any. */
    public Optional<StackOverflowError> tornCall() {
        return Optional.ofNullable(torn);
    }
}
