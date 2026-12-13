package farmbots.core;

import farmbots.api.Shelf;
import java.util.Objects;

/**
 * The plot's shelf (AGENTS.md §5.3 operation counting, M1 step 4): player code can compare and swap
 * items but never read one, so sorting needs real compares. Every call counts one engine step; compare
 * and swap also pay {@link Limits#COMPARE_TICKS} / {@link Limits#SWAP_TICKS} ticks, advance the world's
 * clock by as much and count one op in the world's {@link OpCounter}. An index outside the shelf is
 * refused with IllegalArgumentException before anything is paid or counted. Once a compare or swap has
 * happened it records a replay frame (M1 step 6): "compare" or "swap" with i and j, at the world's tick
 * after the cost; size() and a refused call record nothing.
 *
 * <p>Every method player code can call is an engine entry point (step 3 review outcome A2): a
 * StackOverflowError inside it is recorded in the budget with one field store and rethrown. The index
 * checks, the compare and the swap's three stores make no method call, so a swap is whole or not done,
 * and the op is counted and recorded only once the operation has happened.
 */
public final class ShelfImpl implements Shelf {
    private static final String NAME = "Shelf";

    private final int[] values;
    private final Budget budget;
    private final FarmWorld world;
    private final OpCounter ops;
    private final FrameRecorder recorder;

    /** values: the shelf's own array, which nothing else holds (FarmWorld passes the plot's fresh copy). */
    ShelfImpl(int[] values, Budget budget, FarmWorld world, OpCounter ops, FrameRecorder recorder) {
        this.values = Objects.requireNonNull(values, "values");
        this.budget = Objects.requireNonNull(budget, "budget");
        this.world = Objects.requireNonNull(world, "world");
        this.ops = Objects.requireNonNull(ops, "ops");
        this.recorder = Objects.requireNonNull(recorder, "recorder");
    }

    @Override
    public int size() {
        try {
            budget.step(ApiMethod.SHELF_SIZE);
            return values.length;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int compare(int i, int j) {
        try {
            budget.step(ApiMethod.SHELF_COMPARE);
            if (i < 0 || i >= values.length || j < 0 || j >= values.length) {
                throw new IllegalArgumentException(refusal("compare", i, j));
            }
            budget.spendTicks(Limits.COMPARE_TICKS);
            world.advance(Limits.COMPARE_TICKS);
            ops.compares++;
            int a = values[i];
            int b = values[j];
            recorder.shelf(Frame.Kind.COMPARE, world.currentTick(), i, j);
            return a < b ? -1 : a == b ? 0 : 1;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void swap(int i, int j) {
        try {
            budget.step(ApiMethod.SHELF_SWAP);
            if (i < 0 || i >= values.length || j < 0 || j >= values.length) {
                throw new IllegalArgumentException(refusal("swap", i, j));
            }
            budget.spendTicks(Limits.SWAP_TICKS);
            world.advance(Limits.SWAP_TICKS);
            int held = values[i];
            values[i] = values[j];
            values[j] = held;
            ops.swaps++;
            recorder.shelf(Frame.Kind.SWAP, world.currentTick(), i, j);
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

    /** Engine side, no step: a copy of the items in their current order. */
    int[] values() {
        return values.clone();
    }

    private String refusal(String call, int i, int j) {
        String where = values.length == 0 ? "the shelf is empty." : "the shelf's indexes run from 0 to " + (values.length - 1) + ".";
        return call + "(" + i + ", " + j + "): " + where;
    }
}
