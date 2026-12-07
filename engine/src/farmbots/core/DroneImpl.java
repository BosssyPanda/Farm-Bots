package farmbots.core;

import farmbots.api.Crop;
import farmbots.api.Direction;
import farmbots.api.Drone;
import farmbots.api.Tile;
import java.util.Objects;

/**
 * The drone player code drives. Every call counts one engine step first, so the deadline and step limit
 * apply to every call. An action is validated before it pays: a refused action costs no ticks and
 * records no frame. Actions record a frame; watch() only updates the recorder's watched values.
 */
public final class DroneImpl implements Drone {
    private final FarmWorld world;
    private final Budget budget;
    private final FrameRecorder recorder;
    private int x;
    private int y;

    public DroneImpl(FarmWorld world, Budget budget, FrameRecorder recorder, int startX, int startY) {
        this.world = Objects.requireNonNull(world, "world");
        this.budget = Objects.requireNonNull(budget, "budget");
        this.recorder = Objects.requireNonNull(recorder, "recorder");
        if (!world.contains(startX, startY)) {
            throw new IllegalArgumentException("the drone must start on the field, not at (" + startX + ", " + startY + ")");
        }
        this.x = startX;
        this.y = startY;
    }

    @Override
    public void move(Direction direction) {
        budget.step();
        if (direction == null) {
            throw new IllegalArgumentException("move needs a direction, such as Direction.EAST.");
        }
        int nextX = x + direction.dx();
        int nextY = y + direction.dy();
        if (!world.contains(nextX, nextY)) {
            throw new IllegalStateException("Bossy can't move " + direction + " from (" + x + ", " + y + "): that is off the field.");
        }
        budget.spendTicks(Limits.MOVE_TICKS);
        world.advance(Limits.MOVE_TICKS);
        x = nextX;
        y = nextY;
        record(Frame.Kind.MOVE, null);
    }

    @Override
    public void moveNorth() {
        move(Direction.NORTH);
    }

    @Override
    public void moveSouth() {
        move(Direction.SOUTH);
    }

    @Override
    public void moveEast() {
        move(Direction.EAST);
    }

    @Override
    public void moveWest() {
        move(Direction.WEST);
    }

    @Override
    public int x() {
        budget.step();
        return x;
    }

    @Override
    public int y() {
        budget.step();
        return y;
    }

    @Override
    public void plant(Crop crop) {
        budget.step();
        if (crop == null) {
            throw new IllegalArgumentException("plant needs a crop, such as Crop.WHEAT.");
        }
        if (crop == Crop.NONE) {
            throw new IllegalArgumentException("Crop.NONE can't be planted: choose a crop such as Crop.WHEAT.");
        }
        Crop growing = world.cropAt(x, y);
        if (growing != Crop.NONE) {
            throw new IllegalStateException("Tile (" + x + ", " + y + ") already has " + growing + ": harvest it first.");
        }
        budget.spendTicks(Limits.PLANT_TICKS);
        world.advance(Limits.PLANT_TICKS);
        world.plant(x, y, crop);
        record(Frame.Kind.PLANT, tileState());
    }

    @Override
    public Crop harvest() {
        budget.step();
        budget.spendTicks(Limits.HARVEST_TICKS);
        world.advance(Limits.HARVEST_TICKS);
        Crop harvested = world.harvest(x, y);
        record(Frame.Kind.HARVEST, harvested == Crop.NONE ? null : tileState());
        return harvested;
    }

    @Override
    public Tile scan() {
        budget.step();
        TileImpl tile = world.tile(x, y);
        record(Frame.Kind.SCAN, null);
        return tile;
    }

    @Override
    public void watch(String name, int value) {
        budget.step();
        recorder.watch(checkName(name), Integer.toString(value));
    }

    @Override
    public void watch(String name, double value) {
        budget.step();
        recorder.watch(checkName(name), JsonOut.number(value));
    }

    @Override
    public void watch(String name, boolean value) {
        budget.step();
        recorder.watch(checkName(name), Boolean.toString(value));
    }

    @Override
    public void watch(String name, String value) {
        budget.step();
        recorder.watch(checkName(name), JsonOut.quote(JsonOut.cut(value, Limits.MAX_WATCH_VALUE_CHARS)));
    }

    /** The watch's name, cut to {@link Limits#MAX_WATCH_NAME_CHARS}; the recorder keys watches by the cut name. */
    private static String checkName(String name) {
        if (name == null || name.isEmpty()) {
            throw new IllegalArgumentException("watch needs a name, such as drone.watch(\"count\", count).");
        }
        return JsonOut.cut(name, Limits.MAX_WATCH_NAME_CHARS);
    }

    private Frame.TileState tileState() {
        return new Frame.TileState(x, y, world.cropAt(x, y), world.plantedAt(x, y), world.moistureAt(x, y));
    }

    private void record(Frame.Kind kind, Frame.TileState change) {
        recorder.action(kind, world.currentTick(), budget.ticks(), x, y, change);
    }
}
