package farmbots.test;

/**
 * Runs an action at the bottom of a recursion that ends just short of, at, or past the stack's limit, so
 * that a StackOverflowError lands at every call depth inside the action in turn (blueprint "Step 3 review
 * outcomes": a calibrated StackOverflowError plus finally { return; } can tear engine code). HotSpot
 * throws it when a call's frame would pass the limit, so sweeping the recursion depth across the last few
 * hundred frames walks the overflow point through the action's call tree.
 */
final class StackEdge {
    /** How many recursion depths below the measured limit a sweep tries. */
    static final int SPAN = 300;
    private static final int WARM_UP_CALLS = 5_000;
    private static final int WARM_UP_DEPTH = 20;
    private static final int UNBOUNDED = 1 << 30;
    private static final int OVERSHOOT = 2;

    private int deepest;

    /** Calls the recursion often enough that the JIT compiles it, so its frames keep one size. */
    StackEdge() {
        for (int i = 0; i < WARM_UP_CALLS; i++) {
            dive(WARM_UP_DEPTH, 0, () -> { });
        }
    }

    private void dive(int remaining, int depth, Runnable action) {
        if (depth > deepest) {
            deepest = depth;
        }
        if (remaining > 0) {
            dive(remaining - 1, depth + 1, action);
        } else {
            action.run();
        }
    }

    /** The deepest recursion depth this thread reaches from here, measured until two runs agree. */
    int limit() {
        int previous = measure();
        while (true) {
            int next = measure();
            if (next == previous) {
                return next;
            }
            previous = next;
        }
    }

    private int measure() {
        deepest = 0;
        try {
            dive(UNBOUNDED, 0, () -> { });
        } catch (StackOverflowError expected) {
            // The point of the measurement.
        }
        return deepest;
    }

    /** Runs the action at the bottom of a recursion `depth` calls deep; returns what escaped, or null. */
    Throwable at(int depth, Runnable action) {
        try {
            dive(depth, 0, action);
            return null;
        } catch (RuntimeException | Error escaped) {
            // The test reads it: a StackOverflowError, a BudgetStop or the action's own exception.
            return escaped;
        }
    }

    /** The depths a sweep tries, deepest first: from just past the limit down to SPAN below it. */
    static int[] depths(int limit) {
        int[] depths = new int[SPAN + OVERSHOOT];
        for (int i = 0; i < depths.length; i++) {
            depths[i] = limit + OVERSHOOT - i;
        }
        return depths;
    }
}
