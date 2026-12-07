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
 */
public final class FarmWorld implements Farm {
    private static final int NOT_PLANTED = -1;

    private final int width;
    private final int height;
    private final Budget budget;
    private final Crop[] crops;
    private final int[] plantedAt;
    private final int[] moisture;
    private final int[] prices = new int[0];
    private final String[] cropNames = new String[0];
    private final int[] moistureReadings = new int[0];
    private final int[][] grid = new int[0][];
    private int tick;

    /** An empty plot at tick 0: no crops, moisture 0, no data arrays, no shelf and no ledger. */
    public FarmWorld(int width, int height, Budget budget) {
        if (width < 1 || height < 1) {
            throw new IllegalArgumentException("a plot needs at least 1x1 tiles, got " + width + "x" + height);
        }
        this.width = width;
        this.height = height;
        this.budget = Objects.requireNonNull(budget, "budget");
        this.crops = new Crop[width * height];
        this.plantedAt = new int[width * height];
        this.moisture = new int[width * height];
        for (int i = 0; i < crops.length; i++) {
            crops[i] = Crop.NONE;
            plantedAt[i] = NOT_PLANTED;
        }
    }

    // Player API: one step each, reads only.

    @Override
    public int width() {
        budget.step();
        return width;
    }

    @Override
    public int height() {
        budget.step();
        return height;
    }

    @Override
    public int tick() {
        budget.step();
        return tick;
    }

    @Override
    public Tile tileAt(int x, int y) {
        budget.step();
        if (!contains(x, y)) {
            throw new IllegalArgumentException("tileAt(" + x + ", " + y + ") is outside the " + width + "x" + height + " field.");
        }
        return tile(x, y);
    }

    @Override
    public int[] prices() {
        budget.step();
        return prices.clone();
    }

    @Override
    public String[] crops() {
        budget.step();
        return cropNames.clone();
    }

    @Override
    public int[] moisture() {
        budget.step();
        return moistureReadings.clone();
    }

    @Override
    public int[][] grid() {
        budget.step();
        int[][] copy = new int[grid.length][];
        for (int row = 0; row < grid.length; row++) {
            copy[row] = grid[row].clone();
        }
        return copy;
    }

    @Override
    public Shelf shelf() {
        budget.step();
        throw new IllegalStateException("This plot has no shelf.");
    }

    @Override
    public Ledger ledger() {
        budget.step();
        throw new IllegalStateException("This plot has no ledger.");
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

    public boolean contains(int x, int y) {
        return x >= 0 && x < width && y >= 0 && y < height;
    }

    public Crop cropAt(int x, int y) {
        return crops[index(x, y)];
    }

    /** The tick the crop at (x, y) was planted, or -1 when the tile is empty. */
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
