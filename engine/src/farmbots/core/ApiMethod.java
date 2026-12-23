package farmbots.core;

import java.util.List;
import java.util.Objects;
import java.util.Set;
import java.util.TreeSet;

/**
 * The player API's methods as small ids (M1 step 5a fix round 1 item 8), so an engine entry point can tell its
 * Budget which method the player called without a stack walk: {@link Budget#step(int)} samples every call of
 * a method its objective declares (ObjectiveSpec.sampledApis), however many calls the case makes. A name is
 * StackProbe's: the API type, a dot, and the method the player called ("Drone.moveEast", not "Drone.move").
 *
 * <p>The ids are compile-time constants, so an entry point uses one without loading this class, and none is
 * first touched at the edge of the player's stack. Each id is a bit of a long mask; {@link #NONE}, an engine
 * call that names no method, is never in one.
 */
public final class ApiMethod {
    public static final int DRONE_MOVE = 0;
    public static final int DRONE_MOVE_NORTH = 1;
    public static final int DRONE_MOVE_SOUTH = 2;
    public static final int DRONE_MOVE_EAST = 3;
    public static final int DRONE_MOVE_WEST = 4;
    public static final int DRONE_X = 5;
    public static final int DRONE_Y = 6;
    public static final int DRONE_PLANT = 7;
    public static final int DRONE_HARVEST = 8;
    public static final int DRONE_SCAN = 9;
    public static final int DRONE_WATCH = 10;
    public static final int FARM_WIDTH = 11;
    public static final int FARM_HEIGHT = 12;
    public static final int FARM_TICK = 13;
    public static final int FARM_TILE_AT = 14;
    public static final int FARM_PRICES = 15;
    public static final int FARM_CROPS = 16;
    public static final int FARM_MOISTURE = 17;
    public static final int FARM_GRID = 18;
    public static final int FARM_SHELF = 19;
    public static final int FARM_LEDGER = 20;
    public static final int SHELF_SIZE = 21;
    public static final int SHELF_COMPARE = 22;
    public static final int SHELF_SWAP = 23;
    public static final int LEDGER_SIZE = 24;
    public static final int LEDGER_PROBE = 25;
    public static final int DRONE_WATER = 26;
    public static final int FARM_HOPPER = 27;
    public static final int FARM_POST = 28;
    public static final int FARM_CART = 29;
    public static final int FARM_PRESS = 30;
    public static final int FARM_SEASON_LENGTH = 31;
    public static final int HOPPER_LOAD = 32;
    public static final int HOPPER_POUR = 33;
    public static final int POST_PULSE = 34;
    public static final int CART_ADVANCE = 35;
    public static final int CART_AT_END = 36;
    public static final int PRESS_PACK = 37;
    public static final int DRONE_REST = 38;
    public static final int LEDGER_SELL = 39;
    public static final int FARM_SILO = 40;
    public static final int SILO_BINS = 41;
    public static final int SILO_WAITING = 42;
    public static final int FARM_STACKER = 43;
    public static final int STACK_PUSH = 44;
    public static final int STACK_POP = 45;
    public static final int STACK_PEEK = 46;
    public static final int STACK_EMPTY = 47;
    public static final int FARM_BELT = 48;
    public static final int FARM_BENCH = 49;
    public static final int BENCH_START = 50;
    /** An engine call that names no API method (Budget.step()): never always sampled. */
    public static final int NONE = 63;

    /** The names by id: NAMES.get(DRONE_PLANT) is "Drone.plant". */
    private static final List<String> NAMES = List.of("Drone.move", "Drone.moveNorth", "Drone.moveSouth", "Drone.moveEast", "Drone.moveWest",
            "Drone.x", "Drone.y", "Drone.plant", "Drone.harvest", "Drone.scan", "Drone.watch", "Farm.width", "Farm.height", "Farm.tick", "Farm.tileAt",
            "Farm.prices", "Farm.crops", "Farm.moisture", "Farm.grid", "Farm.shelf", "Farm.ledger", "Shelf.size", "Shelf.compare", "Shelf.swap",
            "Ledger.size", "Ledger.probe", "Drone.water", "Farm.hopper", "Farm.post", "Farm.cart", "Farm.press", "Farm.seasonLength",
            "SeedHopper.load", "SeedHopper.pour", "SprinklerPost.pulse", "RowCart.advance", "RowCart.atEnd", "PackingPress.pack", "Drone.rest", "Ledger.sell", "Farm.silo", "Silo.bins", "Silo.waiting", "Farm.stacker",
            "CrateStack.push", "CrateStack.pop", "CrateStack.peek", "CrateStack.isEmpty", "Farm.belt", "Farm.bench", "TractorBench.start");

    private ApiMethod() {
    }

    /** Every API method's name, in id order. */
    public static List<String> names() {
        return NAMES;
    }

    /** The mask with the bit of each named method; throws IllegalArgumentException for a name the API lacks. */
    public static long mask(Set<String> names) {
        long mask = 0L;
        for (String name : Objects.requireNonNull(names, "names")) {
            int id = NAMES.indexOf(Objects.requireNonNull(name, "name"));
            if (id < 0) {
                throw new IllegalArgumentException(name + " is not a player API method; the methods are " + String.join(", ", new TreeSet<>(NAMES)));
            }
            mask |= 1L << id;
        }
        return mask;
    }
}
