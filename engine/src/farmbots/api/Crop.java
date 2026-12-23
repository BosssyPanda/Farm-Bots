package farmbots.api;

/**
 * Crops the drone can plant and harvest. A crop is ripe {@link #growTicks()} world ticks after it
 * was planted. {@code NONE} marks an empty tile; it cannot be planted.
 */
public enum Crop {
    NONE(0),
    WHEAT(4),
    CORN(6),
    PUMPKIN(10),
    CARROT(5),
    SUNFLOWER(8),
    BERRY(7),
    PETAL(5),
    MELON(12),
    CLOVER(3),
    GOURD(14);

    private final int growTicks;

    Crop(int growTicks) {
        this.growTicks = growTicks;
    }

    /** World ticks from planting until this crop is ripe. */
    public int growTicks() {
        return growTicks;
    }
}
