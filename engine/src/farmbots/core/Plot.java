package farmbots.core;

import java.util.Objects;

/**
 * Where a run or a hidden case starts (M1 step 4): the field's size and, when the objective provides them,
 * the shelf's items and the ledger's entries. Immutable: values are copied in and out, so no caller
 * shares an array with a running case. The drone starts at (0, 0) on an empty field at tick 0.
 */
public final class Plot {
    private final int width;
    private final int height;
    /** null: the plot has no shelf. */
    private final int[] shelf;
    /** null: the plot has no ledger. */
    private final int[] ledger;

    private Plot(int width, int height, int[] shelf, int[] ledger) {
        if (width < 1 || height < 1) {
            throw new IllegalArgumentException("a plot needs at least 1x1 tiles, got " + width + "x" + height);
        }
        this.width = width;
        this.height = height;
        this.shelf = shelf;
        this.ledger = ledger;
    }

    /** An empty field of this size, with no shelf and no ledger. */
    public static Plot of(int width, int height) {
        return new Plot(width, height, null, null);
    }

    /** The same plot with a shelf holding these items, in this order (none at all is an empty shelf). */
    public Plot withShelf(int... values) {
        return new Plot(width, height, Objects.requireNonNull(values, "values").clone(), ledger);
    }

    /** The same plot with a ledger holding these entries, in this order. */
    public Plot withLedger(int... values) {
        return new Plot(width, height, shelf, Objects.requireNonNull(values, "values").clone());
    }

    public int width() {
        return width;
    }

    public int height() {
        return height;
    }

    public boolean hasShelf() {
        return shelf != null;
    }

    public boolean hasLedger() {
        return ledger != null;
    }

    /** A copy of the shelf's items; IllegalStateException when the plot has no shelf. */
    public int[] shelf() {
        if (shelf == null) {
            throw new IllegalStateException("this plot has no shelf");
        }
        return shelf.clone();
    }

    /** A copy of the ledger's entries; IllegalStateException when the plot has no ledger. */
    public int[] ledger() {
        if (ledger == null) {
            throw new IllegalStateException("this plot has no ledger");
        }
        return ledger.clone();
    }
}
