package farmbots.core;

import farmbots.api.Crop;
import java.util.Arrays;
import java.util.Collections;
import java.util.Map;
import java.util.TreeMap;
import java.util.Objects;

/**
 * Where a run or a hidden case starts (M1 step 4; tiles and data in step 5a): the field's size; the
 * crops already growing (each with the tick it was planted, which may be before tick 0, so a crop can
 * start ripe) and each tile's moisture; the data arrays farm.prices(), farm.crops(), farm.moisture() and
 * farm.grid() hand out; and, when the objective provides them, the shelf's items and the ledger's entries.
 * Immutable: every with... method returns a changed copy, and values are copied in and out, so no caller
 * shares an array with a running case. The drone starts at (0, 0) at tick 0; tiles start empty, with
 * moisture 0, unless the plot says otherwise.
 */
public final class Plot {
    /** The tick an empty tile's plantedAt reports. */
    public static final int NOT_PLANTED = -1;

    private final int width;
    private final int height;
    /** Per tile, row by row: null when every tile is empty. */
    private final Crop[] crops;
    /** Per tile, row by row: the tick each crop was planted (NOT_PLANTED for an empty tile); null with crops. */
    private final int[] plantedAt;
    /** Per tile, row by row: null when every tile's moisture is 0. */
    private final int[] moisture;
    private final int[] prices;
    private final String[] cropNames;
    private final int[] moistureReadings;
    private final int[][] grid;
    /** null: the plot has no shelf. */
    private final int[] shelf;
    /** null: the plot has no ledger. */
    private final int[] ledger;
    /** The Archive folder's starting files, by name (VirtualFolder); empty when the plot has none. */
    private final Map<String, String> files;
    /** null: an ordinary plot. Set: the player's own farm (farm mode), whose world lives (moisture falls, growth follows it). */
    private final FarmSetup farm;

    private Plot(Builder b) {
        if (b.width < 1 || b.height < 1) {
            throw new IllegalArgumentException("a plot needs at least 1x1 tiles, got " + b.width + "x" + b.height);
        }
        this.width = b.width;
        this.height = b.height;
        this.crops = b.crops;
        this.plantedAt = b.plantedAt;
        this.moisture = b.moisture;
        this.prices = b.prices;
        this.cropNames = b.cropNames;
        this.moistureReadings = b.moistureReadings;
        this.grid = b.grid;
        this.shelf = b.shelf;
        this.ledger = b.ledger;
        this.files = b.files;
        this.farm = b.farm;
    }

    /** An empty field of this size: no crops, moisture 0, empty data arrays, no shelf and no ledger. */
    public static Plot of(int width, int height) {
        Builder b = new Builder();
        b.width = width;
        b.height = height;
        return new Plot(b);
    }

    /**
     * The same plot with crop growing on (x, y), planted at tick plantedTick: 0 or earlier, so a crop planted
     * growTicks or more before tick 0 starts ripe. Refuses Crop.NONE (an empty tile is the default), a tile
     * off the field, and a planting after tick 0.
     */
    public Plot withCrop(int x, int y, Crop crop, int plantedTick) {
        Objects.requireNonNull(crop, "crop");
        if (crop == Crop.NONE) {
            throw new IllegalArgumentException("Crop.NONE marks an empty tile; leave the tile out instead");
        }
        if (plantedTick > 0) {
            throw new IllegalArgumentException("a crop on the starting plot was planted at tick 0 or earlier, not " + plantedTick);
        }
        int i = index(x, y);
        Builder b = copy();
        b.crops = crops == null ? emptyCrops(width * height) : crops.clone();
        b.plantedAt = plantedAt == null ? notPlanted(width * height) : plantedAt.clone();
        b.crops[i] = crop;
        b.plantedAt[i] = plantedTick;
        return new Plot(b);
    }

    /**
     * The same plot with a crop of the player's own farm on (x, y), planted at farm tick plantedTick (any tick up to the
     * farm clock: a farm's crops were planted in earlier runs). Refuses Crop.NONE and a tile off the field.
     */
    public Plot withFarmCrop(int x, int y, Crop crop, int plantedTick) {
        Objects.requireNonNull(crop, "crop");
        if (crop == Crop.NONE) {
            throw new IllegalArgumentException("Crop.NONE marks an empty tile; leave the tile out instead");
        }
        int i = index(x, y);
        Builder b = copy();
        b.crops = crops == null ? emptyCrops(width * height) : crops.clone();
        b.plantedAt = plantedAt == null ? notPlanted(width * height) : plantedAt.clone();
        b.crops[i] = crop;
        b.plantedAt[i] = plantedTick;
        return new Plot(b);
    }

    /** The same plot as the player's own farm (farm mode): its clock, growth and unlocks. */
    public Plot withFarm(FarmSetup setup) {
        Objects.requireNonNull(setup, "setup");
        if (setup.growth().length != width * height) {
            throw new IllegalArgumentException("a farm's growth has one entry per tile (" + width * height + "), not " + setup.growth().length);
        }
        Builder b = copy();
        b.farm = setup;
        return new Plot(b);
    }

    /** The farm setup, or null for an ordinary plot. */
    public FarmSetup farm() {
        return farm;
    }

    /** The same plot with this moisture on (x, y) (0 or more). */
    public Plot withMoisture(int x, int y, int value) {
        if (value < 0) {
            throw new IllegalArgumentException("moisture is 0 or more, not " + value);
        }
        int i = index(x, y);
        Builder b = copy();
        b.moisture = moisture == null ? new int[width * height] : moisture.clone();
        b.moisture[i] = value;
        return new Plot(b);
    }

    /** The same plot with these prices for farm.prices(), in this order. */
    public Plot withPrices(int... values) {
        Builder b = copy();
        b.prices = Objects.requireNonNull(values, "values").clone();
        return new Plot(b);
    }

    /** The same plot with these crop names for farm.crops(), in this order; no name may be null. */
    public Plot withCropNames(String... names) {
        Objects.requireNonNull(names, "names");
        for (String name : names) {
            Objects.requireNonNull(name, "a crop name");
        }
        Builder b = copy();
        b.cropNames = names.clone();
        return new Plot(b);
    }

    /** The same plot with these readings for farm.moisture(), in this order. */
    public Plot withMoistureReadings(int... values) {
        Builder b = copy();
        b.moistureReadings = Objects.requireNonNull(values, "values").clone();
        return new Plot(b);
    }

    /** The same plot with this number grid for farm.grid(), indexed [row][column]; rows may differ in length but not be null. */
    public Plot withGrid(int[][] rows) {
        Builder b = copy();
        b.grid = deepCopy(Objects.requireNonNull(rows, "rows"));
        return new Plot(b);
    }

    /** The same plot with a shelf holding these items, in this order (none at all is an empty shelf). */
    public Plot withShelf(int... values) {
        Builder b = copy();
        b.shelf = Objects.requireNonNull(values, "values").clone();
        return new Plot(b);
    }

    /** The same plot with a ledger holding these entries, in this order. */
    public Plot withLedger(int... values) {
        Builder b = copy();
        b.ledger = Objects.requireNonNull(values, "values").clone();
        return new Plot(b);
    }

    public int width() {
        return width;
    }

    public int height() {
        return height;
    }

    /** The crop growing on (x, y) at tick 0; Crop.NONE for an empty tile. */
    public Crop cropAt(int x, int y) {
        int i = index(x, y);
        return crops == null ? Crop.NONE : crops[i];
    }

    /** The tick the crop on (x, y) was planted, or NOT_PLANTED for an empty tile. */
    public int plantedAt(int x, int y) {
        int i = index(x, y);
        return plantedAt == null ? NOT_PLANTED : plantedAt[i];
    }

    /** The moisture on (x, y) at tick 0. */
    public int moistureAt(int x, int y) {
        int i = index(x, y);
        return moisture == null ? 0 : moisture[i];
    }

    /** A copy of farm.prices()'s values. */
    public int[] prices() {
        return prices.clone();
    }

    /** A copy of farm.crops()'s names. */
    public String[] cropNames() {
        return cropNames.clone();
    }

    /** A copy of farm.moisture()'s readings. */
    public int[] moistureReadings() {
        return moistureReadings.clone();
    }

    /** A copy of farm.grid()'s rows. */
    public int[][] grid() {
        return deepCopy(grid);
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

    /**
     * The same plot with this file in the Archive folder at the start (VirtualFolder: a plain name, text of at most
     * VirtualFolder.MAX_CHARS characters). A name given twice keeps the last text.
     */
    public Plot withFile(String name, String text) {
        VirtualFolder.checkName(name);
        Objects.requireNonNull(text, "text");
        Builder b = copy();
        Map<String, String> next = new TreeMap<>(files);
        next.put(name, text);
        new VirtualFolder(next);
        b.files = Collections.unmodifiableMap(next);
        return new Plot(b);
    }

    /** Whether the plot starts with any file in the Archive folder. */
    public boolean hasFiles() {
        return !files.isEmpty();
    }

    /** The files the Archive folder starts with, by name in alphabetical order (immutable). */
    public Map<String, String> files() {
        return files;
    }

    private int index(int x, int y) {
        if (x < 0 || x >= width || y < 0 || y >= height) {
            throw new IllegalArgumentException("(" + x + ", " + y + ") is outside the " + width + "x" + height + " plot");
        }
        return y * width + x;
    }

    private Builder copy() {
        Builder b = new Builder();
        b.width = width;
        b.height = height;
        b.crops = crops;
        b.plantedAt = plantedAt;
        b.moisture = moisture;
        b.prices = prices;
        b.cropNames = cropNames;
        b.moistureReadings = moistureReadings;
        b.grid = grid;
        b.shelf = shelf;
        b.ledger = ledger;
        b.files = files;
        b.farm = farm;
        return b;
    }

    private static Crop[] emptyCrops(int tiles) {
        Crop[] empty = new Crop[tiles];
        Arrays.fill(empty, Crop.NONE);
        return empty;
    }

    private static int[] notPlanted(int tiles) {
        int[] ticks = new int[tiles];
        Arrays.fill(ticks, NOT_PLANTED);
        return ticks;
    }

    private static int[][] deepCopy(int[][] rows) {
        int[][] copy = new int[rows.length][];
        for (int row = 0; row < rows.length; row++) {
            copy[row] = Objects.requireNonNull(rows[row], "a grid row").clone();
        }
        return copy;
    }

    /** The parts of a plot while one is made; arrays here are never handed out. */
    private static final class Builder {
        private int width;
        private int height;
        private Crop[] crops;
        private int[] plantedAt;
        private int[] moisture;
        private int[] prices = new int[0];
        private String[] cropNames = new String[0];
        private int[] moistureReadings = new int[0];
        private int[][] grid = new int[0][];
        private int[] shelf;
        private int[] ledger;
        private Map<String, String> files = Map.of();
        private FarmSetup farm;
    }
}
