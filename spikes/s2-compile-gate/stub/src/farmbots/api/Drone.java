package farmbots.api;

import java.util.Objects;

/** The drone the player programs. Moves wrap around the farm's edges. */
public final class Drone {
    private final Farm farm;
    private int x;
    private int y;
    private int actions;

    public Drone(Farm farm) {
        this.farm = Objects.requireNonNull(farm, "farm");
    }

    public void move(Direction direction) {
        Objects.requireNonNull(direction, "direction");
        x = Math.floorMod(x + direction.dx(), farm.width());
        y = Math.floorMod(y + direction.dy(), farm.height());
        actions++;
    }

    public void plant() {
        farm.plant(x, y);
        actions++;
    }

    /** Harvests the tile under the drone: 1 if something was growing there, otherwise 0. */
    public int harvest() {
        actions++;
        return farm.harvest(x, y) ? 1 : 0;
    }

    public int x() {
        return x;
    }

    public int y() {
        return y;
    }

    /** Moves, plants and harvests so far. */
    public int actions() {
        return actions;
    }
}
