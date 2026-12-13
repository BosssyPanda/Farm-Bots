package farmbots.api;

/**
 * Compass directions the drone can move. Coordinates: x = column (left to right),
 * y = row (top to bottom), both 0-based. NORTH decreases y; SOUTH increases y.
 */
public enum Direction {
    NORTH(0, -1),
    SOUTH(0, 1),
    EAST(1, 0),
    WEST(-1, 0);

    private final int dx;
    private final int dy;

    Direction(int dx, int dy) {
        this.dx = dx;
        this.dy = dy;
    }

    /** Change in x for one step in this direction. */
    public int dx() {
        return dx;
    }

    /** Change in y for one step in this direction. */
    public int dy() {
        return dy;
    }
}
