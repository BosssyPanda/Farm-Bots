package farmbots.core;

import farmbots.api.Crop;
import farmbots.api.Farm;
import farmbots.api.Ledger;
import farmbots.api.Shelf;
import farmbots.api.Tile;
import java.util.Objects;

/**
 * The field's mutable state. Player code sees it only as {@link Farm}: every Farm method counts one
 * engine step and only reads. The mutators are package-private and used by {@link DroneImpl}, so no
 * public method changes the field (bug F2: v1's public mutators such as setSignal). The public
 * engine-side reads (cropAt, plantedAt, ...) cost no step; the harness reads state through them.
 *
 * <p>Every Farm method is an engine entry point (step 3 review outcome A2): a StackOverflowError inside
 * it is recorded in the budget with one field store and no method call, then rethrown, as in
 * {@link DroneImpl}. toString() makes no call and needs no handler.
 *
 * <p>The plot may hold a shelf and a ledger (M1 step 4): farm.shelf() and farm.ledger() hand out the same
 * ShelfImpl and LedgerImpl every time; their counted operations go to this world's {@link #ops()}.
 */
public final class FarmWorld implements Farm {
    private static final int NOT_PLANTED = Plot.NOT_PLANTED;
    private static final String NAME = "Farm";

    private final int width;
    private final int height;
    private final Budget budget;
    private final Crop[] crops;
    private final int[] plantedAt;
    private final int[] moisture;
    private final int[] prices;
    private final String[] cropNames;
    private final int[] moistureReadings;
    private final int[][] grid;
    private final OpCounter ops = new OpCounter();
    /** null: the plot has no shelf. */
    private final ShelfImpl shelf;
    /** null: the plot has no ledger. */
    private final LedgerImpl ledger;
    private int tick;

    /** An empty plot at tick 0: no crops, moisture 0, no data arrays, no shelf and no ledger. */
    public FarmWorld(int width, int height, Budget budget) {
        this(Plot.of(width, height), budget);
    }

    /**
     * The plot's field with no replay following it: its shelf and ledger operations go to a recorder of its own
     * that stores no frames (engine-side tests of the world alone). A run wires its own recorder (RunSession).
     */
    public FarmWorld(Plot plot, Budget budget) {
        this(plot, budget, new FrameRecorder(plot, 0, 0, 0, false));
    }

    /**
     * The plot's field at tick 0: its crops (with the ticks they were planted) and moisture, its data
     * arrays, and its shelf and ledger, if it has them, whose operations record their frames in recorder (the
     * run's, which the drone records in too).
     */
    public FarmWorld(Plot plot, Budget budget, FrameRecorder recorder) {
        this.width = plot.width();
        this.height = plot.height();
        this.budget = Objects.requireNonNull(budget, "budget");
        Objects.requireNonNull(recorder, "recorder");
        this.shelf = plot.hasShelf() ? new ShelfImpl(plot.shelf(), budget, this, ops, recorder) : null;
        this.ledger = plot.hasLedger() ? new LedgerImpl(plot.ledger(), budget, this, ops, recorder) : null;
        this.crops = new Crop[width * height];
        this.plantedAt = new int[width * height];
        this.moisture = new int[width * height];
        for (int y = 0; y < height; y++) {
            for (int x = 0; x < width; x++) {
                int i = y * width + x;
                crops[i] = plot.cropAt(x, y);
                plantedAt[i] = plot.plantedAt(x, y);
                moisture[i] = plot.moistureAt(x, y);
            }
        }
        this.prices = plot.prices();
        this.cropNames = plot.cropNames();
        this.moistureReadings = plot.moistureReadings();
        this.grid = plot.grid();
    }

    // Player API: one step each, reads only.

    @Override
    public int width() {
        try {
            budget.step(ApiMethod.FARM_WIDTH);
            return width;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int height() {
        try {
            budget.step(ApiMethod.FARM_HEIGHT);
            return height;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int tick() {
        try {
            budget.step(ApiMethod.FARM_TICK);
            return tick;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public Tile tileAt(int x, int y) {
        try {
            budget.step(ApiMethod.FARM_TILE_AT);
            if (!contains(x, y)) {
                throw new IllegalArgumentException("tileAt(" + x + ", " + y + ") is outside the " + width + "x" + height + " field.");
            }
            return tile(x, y);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int[] prices() {
        try {
            budget.step(ApiMethod.FARM_PRICES);
            return prices.clone();
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public String[] crops() {
        try {
            budget.step(ApiMethod.FARM_CROPS);
            return cropNames.clone();
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int[] moisture() {
        try {
            budget.step(ApiMethod.FARM_MOISTURE);
            return moistureReadings.clone();
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int[][] grid() {
        try {
            budget.step(ApiMethod.FARM_GRID);
            int[][] copy = new int[grid.length][];
            for (int row = 0; row < grid.length; row++) {
                copy[row] = grid[row].clone();
            }
            return copy;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public Shelf shelf() {
        try {
            budget.step(ApiMethod.FARM_SHELF);
            if (shelf == null) {
                throw new IllegalStateException("This plot has no shelf.");
            }
            return shelf;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public Ledger ledger() {
        try {
            budget.step(ApiMethod.FARM_LEDGER);
            if (ledger == null) {
                throw new IllegalStateException("This plot has no ledger.");
            }
            return ledger;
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

    // Engine-side reads: no step charge.

    public int columns() {
        return width;
    }

    public int rows() {
        return height;
    }

    public int currentTick() {
        return tick;
    }

    /** The counted shelf and ledger operations so far. */
    public OpCounter ops() {
        return ops;
    }

    public boolean hasShelf() {
        return shelf != null;
    }

    public boolean hasLedger() {
        return ledger != null;
    }

    /**
     * The Shelf farm.shelf() hands out, without a step: what the hidden harness passes to a player method
     * (M1 step 4). IllegalStateException when the plot has no shelf.
     */
    public Shelf shelfHandle() {
        if (shelf == null) {
            throw new IllegalStateException("this plot has no shelf");
        }
        return shelf;
    }

    /** The Ledger farm.ledger() hands out, without a step; IllegalStateException when the plot has no ledger. */
    public Ledger ledgerHandle() {
        if (ledger == null) {
            throw new IllegalStateException("this plot has no ledger");
        }
        return ledger;
    }

    /** A copy of the shelf's items in their current order; IllegalStateException when the plot has no shelf. */
    public int[] shelfValues() {
        if (shelf == null) {
            throw new IllegalStateException("this plot has no shelf");
        }
        return shelf.values();
    }

    /** A copy of the ledger's entries; IllegalStateException when the plot has no ledger. */
    public int[] ledgerValues() {
        if (ledger == null) {
            throw new IllegalStateException("this plot has no ledger");
        }
        return ledger.values();
    }

    public boolean contains(int x, int y) {
        return x >= 0 && x < width && y >= 0 && y < height;
    }

    public Crop cropAt(int x, int y) {
        return crops[index(x, y)];
    }

    /**
     * The tick the crop at (x, y) was planted (before tick 0 for a crop the plot started with), or -1 when
     * the tile is empty. A crop planted at tick -1 reports -1 too: cropAt tells whether a tile is empty.
     */
    public int plantedAt(int x, int y) {
        return plantedAt[index(x, y)];
    }

    public int moistureAt(int x, int y) {
        return moisture[index(x, y)];
    }

    public boolean ripeAt(int x, int y) {
        int i = index(x, y);
        return crops[i] != Crop.NONE && tick - plantedAt[i] >= crops[i].growTicks();
    }

    /** An immutable reading of the tile at (x, y). */
    public TileImpl tile(int x, int y) {
        return new TileImpl(cropAt(x, y), ripeAt(x, y), moistureAt(x, y));
    }

    // Mutators: package-private, called by DroneImpl after it has validated and paid for the action.

    void advance(int ticks) {
        tick += ticks;
    }

    void plant(int x, int y, Crop crop) {
        int i = index(x, y);
        crops[i] = crop;
        plantedAt[i] = tick;
    }

    /** Clears a ripe tile and returns its crop; an empty or unripe tile is left alone and gives NONE. */
    Crop harvest(int x, int y) {
        if (!ripeAt(x, y)) {
            return Crop.NONE;
        }
        int i = index(x, y);
        Crop harvested = crops[i];
        crops[i] = Crop.NONE;
        plantedAt[i] = NOT_PLANTED;
        return harvested;
    }

    private int index(int x, int y) {
        if (!contains(x, y)) {
            throw new IllegalArgumentException("(" + x + ", " + y + ") is outside the " + width + "x" + height + " field");
        }
        return y * width + x;
    }
}
