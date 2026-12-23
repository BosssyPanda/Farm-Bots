package farmbots.core;

import java.util.Map;
import java.util.Objects;
import java.util.Set;

/**
 * What makes a plot the player's own farm (farm mode): the farm clock where the run starts, how far each crop has
 * grown, and the ids the player has unlocked. The crops, their planting ticks and the moisture are the plot's own
 * (Plot.withFarmCrop, withMoisture). growth is per tile, row by row, in half ticks (2 for each tick a crop
 * grew at full speed); an empty tile's is 0.
 *
 * @param tick the farm clock at the start of the run, 0 up to {@link Limits#FARM_MAX_CLOCK}
 * @param growth per tile, row by row: half ticks of growth
 * @param unlocks the player's unlock ids: crop:corn, machine:seed-hopper, feature:java.arraylist, ...
 * @param challenges unlock id to the challenge that opens it ("Valve Check", "Fast Market on Market Town") (the generated content), for the locked line; may lack an id
 */
public record FarmSetup(int tick, int[] growth, Set<String> unlocks, Map<String, String> challenges) {
    public FarmSetup {
        if (tick < 0 || tick > Limits.FARM_MAX_CLOCK) {
            throw new IllegalArgumentException("the farm clock is 0 to " + Limits.FARM_MAX_CLOCK + ", not " + tick);
        }
        growth = Objects.requireNonNull(growth, "growth").clone();
        for (int half : growth) {
            if (half < 0) {
                throw new IllegalArgumentException("growth is 0 or more, not " + half);
            }
        }
        unlocks = Set.copyOf(unlocks);
        challenges = Map.copyOf(challenges);
    }

    /** A setup that knows no challenge names: a locked line then names the unlock id. */
    public FarmSetup(int tick, int[] growth, Set<String> unlocks) {
        this(tick, growth, unlocks, Map.of());
    }

    @Override
    public int[] growth() {
        return growth.clone();
    }
}
