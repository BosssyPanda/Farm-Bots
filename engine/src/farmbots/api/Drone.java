package farmbots.api;

/**
 * The drone-pack Bossy wears. Actions cost world ticks: a move 1, planting 2, harvesting 2. Reading
 * the position, scanning and watching cost no ticks. Every call counts toward the run's limits.
 * Coordinates: x is the column (left to right), y is the row (top to bottom), both from 0.
 */
public interface Drone {
    /** Moves one tile; moving off the field throws IllegalStateException. Costs 1 tick. */
    void move(Direction direction);

    /** Moves one tile north (y - 1). Costs 1 tick. */
    void moveNorth();

    /** Moves one tile south (y + 1). Costs 1 tick. */
    void moveSouth();

    /** Moves one tile east (x + 1). Costs 1 tick. */
    void moveEast();

    /** Moves one tile west (x - 1). Costs 1 tick. */
    void moveWest();

    /** The drone's column. */
    int x();

    /** The drone's row. */
    int y();

    /** Plants a crop on the tile below; the tile must be empty. Costs 2 ticks. */
    void plant(Crop crop);

    /** Harvests the tile below and returns its crop, or {@code Crop.NONE} if nothing was ripe. Costs 2 ticks. */
    Crop harvest();

    /**
     * Waters the tile below: its moisture rises by 40, up to 100. A tile already at 70 or more wastes the water
     * (nothing changes). Costs 1 tick.
     */
    void water();

    /** Lets 1 tick pass and does nothing else: Bossy waits, so crops grow and the soil dries. Costs 1 tick. */
    void rest();

    /** Reads the tile below. Costs no ticks. */
    Tile scan();

    /** Shows a value in the inspector under {@code name}. Display only: watched values are never graded. */
    void watch(String name, int value);

    /** Shows a value in the inspector under {@code name}. Display only: watched values are never graded. */
    void watch(String name, double value);

    /** Shows a value in the inspector under {@code name}. Display only: watched values are never graded. */
    void watch(String name, boolean value);

    /**
     * Shows a value in the inspector under {@code name}; text longer than 120 characters is cut.
     * Display only: watched values are never graded.
     */
    void watch(String name, String value);
}
