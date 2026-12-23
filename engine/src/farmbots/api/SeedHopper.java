package farmbots.api;

/**
 * Your farm's Seed Hopper: it holds one crop, so you can plant it again and again without naming it each time.
 * Loading takes 2 ticks; each pour plants the loaded crop on Bossy's tile in 1 tick, where plant() takes 2.
 */
public interface SeedHopper {
    /** Fills the hopper with this crop, replacing what it held. Costs 2 ticks. */
    void load(Crop crop);

    /**
     * Plants the loaded crop on the tile below; the tile must be empty and the hopper loaded. Costs 1 tick.
     */
    void pour();
}
