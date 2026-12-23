package farmbots.core;

import farmbots.api.Ledger;
import java.util.Objects;

/**
 * The plot's ledger (AGENTS.md §5.3 operation counting, M1 step 4): player code reads it one entry at a
 * time, so a search's cost is its probe count (binary search: at most ceil(log2(n + 1)) probes). Every
 * call counts one engine step; probe also pays {@link Limits#PROBE_TICKS} ticks, advances the world's clock
 * by as much and counts one op in the world's {@link OpCounter}. An index outside the ledger is refused
 * with IllegalArgumentException before anything is paid or counted. Once a probe has happened it records a
 * replay frame (M1 step 6): "probe" with i, at the world's tick after the cost; size() and a refused probe
 * record nothing. The replay reads the value from the start keyframe's ledger, which never changes.
 *
 * <p>Every method player code can call is an engine entry point (step 3 review outcome A2): a
 * StackOverflowError inside it is recorded in the budget with one field store and rethrown.
 */
public final class LedgerImpl implements Ledger {
    private static final String NAME = "Ledger";

    private final int[] values;
    private final Budget budget;
    private final FarmWorld world;
    private final OpCounter ops;
    private final FrameRecorder recorder;

    /** values: the ledger's own array, which nothing else holds (FarmWorld passes the plot's fresh copy). */
    LedgerImpl(int[] values, Budget budget, FarmWorld world, OpCounter ops, FrameRecorder recorder) {
        this.values = Objects.requireNonNull(values, "values");
        this.budget = Objects.requireNonNull(budget, "budget");
        this.world = Objects.requireNonNull(world, "world");
        this.ops = Objects.requireNonNull(ops, "ops");
        this.recorder = Objects.requireNonNull(recorder, "recorder");
    }

    @Override
    public int size() {
        try {
            budget.step(ApiMethod.LEDGER_SIZE);
            return values.length;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int probe(int i) {
        try {
            budget.step(ApiMethod.LEDGER_PROBE);
            if (i < 0 || i >= values.length) {
                String where = values.length == 0 ? "the ledger is empty." : "the ledger's indexes run from 0 to " + (values.length - 1) + ".";
                throw new IllegalArgumentException("probe(" + i + "): " + where);
            }
            budget.spendTicks(Limits.PROBE_TICKS);
            world.advance(Limits.PROBE_TICKS);
            ops.probes++;
            int value = values[i];
            recorder.probe(world.currentTick(), i);
            return value;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public boolean sell(int i) {
        try {
            budget.step(ApiMethod.LEDGER_SELL);
            if (!world.isFarm()) {
                throw new IllegalStateException("Only your own farm's Price Board takes sales.");
            }
            if (i < 0 || i >= values.length) {
                throw new IllegalArgumentException("sell(" + i + "): the board's entries run from 0 to " + (values.length - 1) + ".");
            }
            if (world.sellAtBoard(i)) {
                return true;
            }
            // A wrong sale costs like a look: 1 step and 1 coin (the deal counts the probes).
            budget.spendTicks(Limits.PROBE_TICKS);
            world.advance(Limits.PROBE_TICKS);
            ops.probes++;
            recorder.probe(world.currentTick(), i);
            return false;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    /** The API type's name: no engine class name and no identity hash reach player output (outcome C1). */
    @Override
    public String toString() {
        return NAME;
    }

    /** Engine side, no step: a copy of the entries. */
    int[] values() {
        return values.clone();
    }
}
