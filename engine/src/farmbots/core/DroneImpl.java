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
 *
 * <p>Every method player code can call is an engine entry point (step 3 review outcome A2): a
 * StackOverflowError inside it may leave the call half done, so the handler records it in the budget
 * with one field store and no method call (a call could overflow again), then rethrows it. The run then
 * ends as runtime_error even if player code swallows the error. toString() makes no call, so nothing
 * inside it can overflow, and it needs no handler.
 */
public final class DroneImpl implements Drone {
    private static final String NAME = "Drone";

    private final FarmWorld world;
    private final Budget budget;
    private final FrameRecorder recorder;
    private int x;
    private int y;
    /** The row a Tractor must stay in, or -1 (Bossy and the tests' drones are free). */
    private int confinedRow = -1;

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
        try {
            move(direction, ApiMethod.DRONE_MOVE);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    /** One move, counted as the API method api (fix round 1 item 8: moveEast counts as Drone.moveEast). */
    private void move(Direction direction, int api) {
        try {
            budget.step(api);
            if (direction == null) {
                throw new IllegalArgumentException("move needs a direction, such as Direction.EAST.");
            }
            int nextX = x + direction.dx();
            int nextY = y + direction.dy();
            if (!world.contains(nextX, nextY)) {
                throw new IllegalStateException("Bossy can't move " + direction + " from (" + x + ", " + y + "): that is off the field.");
            }
            if (confinedRow >= 0 && nextY != confinedRow) {
                throw new IllegalStateException("A tractor stays in its row.");
            }
            budget.spendTicks(Limits.MOVE_TICKS);
            world.advance(Limits.MOVE_TICKS);
            x = nextX;
            y = nextY;
            record(Frame.Kind.MOVE, null);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void moveNorth() {
        try {
            move(Direction.NORTH, ApiMethod.DRONE_MOVE_NORTH);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void moveSouth() {
        try {
            move(Direction.SOUTH, ApiMethod.DRONE_MOVE_SOUTH);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void moveEast() {
        try {
            move(Direction.EAST, ApiMethod.DRONE_MOVE_EAST);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void moveWest() {
        try {
            move(Direction.WEST, ApiMethod.DRONE_MOVE_WEST);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int x() {
        try {
            budget.step(ApiMethod.DRONE_X);
            return x;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public int y() {
        try {
            budget.step(ApiMethod.DRONE_Y);
            return y;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void plant(Crop crop) {
        try {
            budget.step(ApiMethod.DRONE_PLANT);
            if (crop == null) {
                throw new IllegalArgumentException("plant needs a crop, such as Crop.WHEAT.");
            }
            if (crop == Crop.NONE) {
                throw new IllegalArgumentException("Crop.NONE can't be planted: choose a crop such as Crop.WHEAT.");
            }
            world.requireCrop(crop);
            Crop growing = world.cropAt(x, y);
            if (growing != Crop.NONE) {
                throw new IllegalStateException("Tile (" + x + ", " + y + ") already has " + growing + ": harvest it first.");
            }
            budget.spendTicks(Limits.PLANT_TICKS);
            world.advance(Limits.PLANT_TICKS);
            world.plant(x, y, crop);
            record(Frame.Kind.PLANT, tileState());
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public Crop harvest() {
        try {
            budget.step(ApiMethod.DRONE_HARVEST);
            budget.spendTicks(Limits.HARVEST_TICKS);
            world.advance(Limits.HARVEST_TICKS);
            Crop harvested = world.harvest(x, y);
            record(Frame.Kind.HARVEST, harvested == Crop.NONE ? null : tileState());
            return harvested;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void water() {
        try {
            budget.step(ApiMethod.DRONE_WATER);
            budget.spendTicks(Limits.WATER_TICKS);
            world.advance(Limits.WATER_TICKS);
            record(Frame.Kind.WATER, world.water(x, y));
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void rest() {
        try {
            budget.step(ApiMethod.DRONE_REST);
            budget.spendTicks(Limits.REST_TICKS);
            world.advance(Limits.REST_TICKS);
            record(Frame.Kind.REST, null);
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public Tile scan() {
        try {
            budget.step(ApiMethod.DRONE_SCAN);
            TileImpl tile = world.tile(x, y);
            record(Frame.Kind.SCAN, null);
            return tile;
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void watch(String name, int value) {
        try {
            budget.step(ApiMethod.DRONE_WATCH);
            recorder.watch(checkName(name), Integer.toString(value));
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void watch(String name, double value) {
        try {
            budget.step(ApiMethod.DRONE_WATCH);
            recorder.watch(checkName(name), JsonOut.number(value));
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void watch(String name, boolean value) {
        try {
            budget.step(ApiMethod.DRONE_WATCH);
            recorder.watch(checkName(name), Boolean.toString(value));
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    @Override
    public void watch(String name, String value) {
        try {
            budget.step(ApiMethod.DRONE_WATCH);
            recorder.watch(checkName(name), JsonOut.quote(JsonOut.cut(value, Limits.MAX_WATCH_VALUE_CHARS)));
        } catch (StackOverflowError e) {
            budget.torn = e;
            throw e;
        }
    }

    /** The API type's name: no engine class name and no identity hash reach player output (outcome C1). */
    @Override
    public String toString() {
        return NAME;
    }

    /** Engine side, no step: the drone's column (x), for the hidden harness's checks. */
    public int column() {
        return x;
    }

    /** Engine side: this drone is a Tractor, which may never leave the row it is in. */
    void confineToRow() {
        this.confinedRow = y;
    }

    /** Engine side, no step: the Row Cart carries the drone to another tile of the field. */
    void relocate(int column, int row) {
        if (!world.contains(column, row)) {
            throw new IllegalArgumentException("the drone must stay on the field, not at (" + column + ", " + row + ")");
        }
        this.x = column;
        this.y = row;
    }

    /** Engine side, no step: the drone's row (y). */
    public int row() {
        return y;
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
        recorder.action(kind, world.currentTick(), x, y, change);
    }
}
