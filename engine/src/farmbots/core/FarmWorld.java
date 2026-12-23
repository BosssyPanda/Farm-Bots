package farmbots.core;

import farmbots.api.Crop;
import farmbots.api.Farm;
import farmbots.api.CrateStack;
import farmbots.api.Ledger;
import farmbots.api.PackingPress;
import farmbots.api.RowCart;
import farmbots.api.SeedHopper;
import farmbots.api.Silo;
import farmbots.api.Shelf;
import farmbots.api.SprinklerPost;
import farmbots.api.TractorBench;
import farmbots.api.Tile;
import java.util.Objects;
import java.util.function.IntUnaryOperator;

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
    /** null: an ordinary plot. Set: the player's own farm, whose world lives (see Living). */
    private final Living living;
    /** The farm's machines, wired by RunSession once the drone exists; null until then and on an ordinary plot. */
    private FarmMachines machines;
    /** The player's packs(int) method for the Packing Press, or null when the program has none. */
    private volatile IntUnaryOperator packer;
    private int tick;
    /** The farm clock where the run started (0 on an ordinary plot). */
    private int startTick;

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
        FarmSetup farm = plot.farm();
        if (farm == null) {
            this.living = null;
        } else {
            this.tick = farm.tick();
            this.startTick = farm.tick();
            this.living = new Living(farm, width, height, crops, moisture);
        }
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
            if (living != null) {
                return machine(FarmMachines.SHELF_UNLOCK, machines == null ? null : machines.shelf());
            }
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
            if (living != null) {
                requireUnlocked(FarmMachines.BOARD_UNLOCK);
            }
            if (ledger == null) {
                throw new IllegalStateException("This plot has no ledger.");
            }
            return ledger;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public TractorBench bench() {
        try {
            budget.step(ApiMethod.FARM_BENCH);
            return machine(FarmMachines.BENCH_UNLOCK, machines == null ? null : machines.bench());
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public Silo silo() {
        try {
            budget.step(ApiMethod.FARM_SILO);
            return machine(FarmMachines.SILO_UNLOCK, machines == null ? null : machines.silo());
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public CrateStack stacker() {
        try {
            budget.step(ApiMethod.FARM_STACKER);
            return machine(FarmMachines.STACKER_UNLOCK, machines == null ? null : machines.stacker());
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int[] belt() {
        try {
            budget.step(ApiMethod.FARM_BELT);
            if (living == null) {
                throw new IllegalStateException("Only your own farm has a belt.");
            }
            requireUnlocked(FarmMachines.STACKER_UNLOCK);
            return living.belt(startTick);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public SeedHopper hopper() {
        try {
            budget.step(ApiMethod.FARM_HOPPER);
            return machine(FarmMachines.HOPPER_UNLOCK, machines == null ? null : machines.hopper());
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public SprinklerPost post() {
        try {
            budget.step(ApiMethod.FARM_POST);
            return machine(FarmMachines.POST_UNLOCK, machines == null ? null : machines.post());
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public RowCart cart() {
        try {
            budget.step(ApiMethod.FARM_CART);
            return machine(FarmMachines.CART_UNLOCK, machines == null ? null : machines.cart());
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public PackingPress press() {
        try {
            budget.step(ApiMethod.FARM_PRESS);
            return machine(FarmMachines.PRESS_UNLOCK, machines == null ? null : machines.press());
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int seasonLength() {
        try {
            budget.step(ApiMethod.FARM_SEASON_LENGTH);
            if (living == null) {
                throw new IllegalStateException("Only your own farm has seasons.");
            }
            return living.seasonLength(tick);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    private <T> T machine(String unlockId, T machine) {
        if (machine == null) {
            throw new IllegalStateException("Only your own farm has machines.");
        }
        requireUnlocked(unlockId);
        return machine;
    }

    /** The API type's name: no engine class name and no identity hash reach player output (outcome C1). */
    @Override
    public String toString() {
        return NAME;
    }

    // Farm mode: unlocks and wiring (engine side, no step charge).

    /**
     * Stops the run with one plain line when the player's own farm has not unlocked what the program uses (a crop or a
     * machine). The line is the unlock id until the unlock data can name the lesson that opens it. Ordinary plots allow everything.
     */
    void requireUnlocked(String unlockId) {
        if (living != null && !living.isUnlocked(unlockId)) {
            throw new IllegalStateException(living.lockLine(unlockId));
        }
    }

    /** The crop must be unlocked on the player's own farm (wheat always is). */
    void requireCrop(Crop crop) {
        if (living != null && crop != Crop.WHEAT) {
            requireUnlocked("crop:" + crop.name().toLowerCase(java.util.Locale.ROOT));
        }
    }

    /** Wires the machines (RunSession, farm mode only). */
    void attach(FarmMachines wired) {
        this.machines = wired;
    }

    /** Gives the Packing Press the player's packs method (FarmEntry); null when the program has none. */
    public void setPacker(IntUnaryOperator packs) {
        this.packer = packs;
    }

    IntUnaryOperator packer() {
        return packer;
    }

    /** Everything a tractor can change, for rewinding the world to the start of the bench run (Tractor Bench). */
    record WorldState(Crop[] crops, int[] plantedAt, int[] moisture, int[][] living) {
    }

    WorldState saveState() {
        return new WorldState(crops.clone(), plantedAt.clone(), moisture.clone(), living.snapshot());
    }

    void restoreState(WorldState state) {
        System.arraycopy(state.crops(), 0, crops, 0, crops.length);
        System.arraycopy(state.plantedAt(), 0, plantedAt, 0, plantedAt.length);
        System.arraycopy(state.moisture(), 0, moisture, 0, moisture.length);
        living.restore(state.living());
    }

    /** Takes row r of the state over: its tiles as that tractor left them. */
    void takeRow(WorldState state, int r) {
        for (int i = r * width; i < (r + 1) * width; i++) {
            crops[i] = state.crops()[i];
            plantedAt[i] = state.plantedAt()[i];
            moisture[i] = state.moisture()[i];
            living.takeTile(state.living(), i);
        }
    }

    /** Sets the farm clock directly (the bench run's end). */
    void setClock(int farmTick) {
        this.tick = farmTick;
    }

    /** One tick of the farm clock for row r alone. */
    void tickRow(int r, int farmTick) {
        living.tickRow(r, farmTick);
    }

    /** The Tractor class the player wrote, as a factory from a row to a tractor; null when the program has none. */
    private volatile java.util.function.IntFunction<TractorProgram> tractors;

    /** Gives the Tractor Bench the player's Tractor class (FarmEntry); null when the program has none. */
    public void setTractors(java.util.function.IntFunction<TractorProgram> factory) {
        this.tractors = factory;
    }

    java.util.function.IntFunction<TractorProgram> tractors() {
        return tractors;
    }

    /** The Price Board's prices, for a sale (farm mode). */
    boolean sellAtBoard(int i) {
        return living != null && living.sellAtBoard(tick, ops.probes(), ledger.values(), i);
    }

    int numberAt(int x, int y) {
        return living.number(index(x, y));
    }

    /** Swaps the crops (with their growth, planting tick and number) of two tiles; the soil's moisture stays where it is. */
    void swapTiles(int x1, int y1, int x2, int y2) {
        int a = index(x1, y1);
        int b = index(x2, y2);
        Crop crop = crops[a];
        crops[a] = crops[b];
        crops[b] = crop;
        int planted = plantedAt[a];
        plantedAt[a] = plantedAt[b];
        plantedAt[b] = planted;
        living.swap(a, b);
    }

    /** The farm clock where this run started. */
    int startTick() {
        return startTick;
    }

    Living living() {
        return living;
    }

    /** Whether this is the player's own farm. */
    public boolean isFarm() {
        return living != null;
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
        if (living != null) {
            return living.ripe(i);
        }
        return crops[i] != Crop.NONE && tick - plantedAt[i] >= crops[i].growTicks();
    }

    /** An immutable reading of the tile at (x, y). */
    public TileImpl tile(int x, int y) {
        return new TileImpl(cropAt(x, y), ripeAt(x, y), moistureAt(x, y), living == null ? 0 : living.number(y * width + x));
    }

    // Mutators: package-private, called by DroneImpl after it has validated and paid for the action.

    void advance(int ticks) {
        if (living == null) {
            tick += ticks;
            return;
        }
        for (int k = 0; k < ticks; k++) {
            tick++;
            living.tick(tick);
        }
    }

    void plant(int x, int y, Crop crop) {
        int i = index(x, y);
        crops[i] = crop;
        plantedAt[i] = tick;
        if (living != null) {
            living.planted(i, x, y, tick, crop);
        }
    }

    /** Waters the tile: +40 up to 100, nothing at 70 or more. Returns the tile's new state for the frame. */
    Frame.TileState water(int x, int y) {
        int i = index(x, y);
        moisture[i] = Living.watered(moisture[i]);
        return new Frame.TileState(x, y, crops[i], plantedAt[i], moisture[i]);
    }

    /** Clears a ripe tile and returns its crop; an empty or unripe tile is left alone and gives NONE. */
    Crop harvest(int x, int y) {
        if (!ripeAt(x, y)) {
            return Crop.NONE;
        }
        int i = index(x, y);
        Crop harvested = crops[i];
        String bonus = living == null ? null : living.bonusFor(x, y, tick);
        crops[i] = Crop.NONE;
        plantedAt[i] = NOT_PLANTED;
        if (living != null) {
            living.cleared(i);
            living.harvested(tick, x, y, harvested, bonus, i);
        }
        return harvested;
    }

    private int index(int x, int y) {
        if (!contains(x, y)) {
            throw new IllegalArgumentException("(" + x + ", " + y + ") is outside the " + width + "x" + height + " field");
        }
        return y * width + x;
    }
}
