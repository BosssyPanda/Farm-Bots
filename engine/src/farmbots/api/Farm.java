package farmbots.api;

/**
 * The field and the data an objective provides. Everything here only reads: the drone is the only way
 * to change the field. Arrays are fresh copies, so changing one changes nothing on the farm.
 */
public interface Farm {
    /** Number of columns. */
    int width();

    /** Number of rows. */
    int height();

    /** The current world tick. */
    int tick();

    /** The tile at column x, row y; outside the field this throws IllegalArgumentException. */
    Tile tileAt(int x, int y);

    /** A copy of today's crop prices. */
    int[] prices();

    /** A copy of the crop names on the board. */
    String[] crops();

    /** A copy of the moisture readings. */
    int[] moisture();

    /** A copy of the field's number grid, indexed [row][column]. */
    int[][] grid();

    /** The shelf of items to compare and swap; throws IllegalStateException when this plot has none. */
    Shelf shelf();

    /** The ledger of values to probe; throws IllegalStateException when this plot has none. */
    Ledger ledger();

    /** Your farm's Seed Hopper; only your own farm has one, and only once you have unlocked it. */
    SeedHopper hopper();

    /** Your farm's Sprinkler Post; only your own farm has one, and only once you have unlocked it. */
    SprinklerPost post();

    /** Your farm's Row Cart; only your own farm has one, and only once you have unlocked it. */
    RowCart cart();

    /** Your farm's Packing Press; only your own farm has one, and only once you have unlocked it. */
    PackingPress press();

    /** Your farm's Tractor Bench; only your own farm has one, and only once you have unlocked it. */
    TractorBench bench();

    /** Your farm's Bin Silo; only your own farm has one, and only once you have unlocked it. */
    Silo silo();

    /** Your farm's Crate Stacker; only your own farm has one, and only once you have unlocked it. */
    CrateStack stacker();

    /** The crates on the belt, in the order they come: the numbers 1 to 6 mixed up. Only your own farm has a belt. */
    int[] belt();

    /**
     * This season's strip length: 2, 3, 4 or 5. A strip of exactly this many sunflowers in a row, all ripe, pays the
     * strip bonus. The season changes every 600 ticks of farm time. Only your own farm has seasons.
     */
    int seasonLength();
}
