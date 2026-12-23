package farmbots.core;

import farmbots.api.Crop;
import farmbots.api.CrateStack;
import farmbots.api.PackingPress;
import farmbots.api.RowCart;
import farmbots.api.SeedHopper;
import farmbots.api.Shelf;
import farmbots.api.Silo;
import farmbots.api.SprinklerPost;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.IntUnaryOperator;

/**
 * The four Home Farm machines of the player's own farm (brief 4.3, U-M01 to U-M04): Seed Hopper, Sprinkler Post, Row
 * Cart and Packing Press. Each is a small object a program gets from the farm (farm.hopper() and so on) once the lesson
 * that opens it is passed (unlock ids machine:seed-hopper, machine:sprinkler-post, machine:row-cart,
 * machine:packing-press). Like the drone, every method counts one engine step first, pays its ticks only when it
 * acts, and records one frame; a StackOverflowError in a method is recorded in the budget and rethrown.
 */
final class FarmMachines {
    static final String HOPPER_UNLOCK = "machine:seed-hopper";
    static final String POST_UNLOCK = "machine:sprinkler-post";
    static final String CART_UNLOCK = "machine:row-cart";
    static final String PRESS_UNLOCK = "machine:packing-press";
    static final String SILO_UNLOCK = "machine:bin-silo";
    static final String STACKER_UNLOCK = "machine:crate-stacker";
    static final String SHELF_UNLOCK = "machine:sorting-shelf";
    static final String BOARD_UNLOCK = "machine:price-ledger";
    /** Loading the hopper takes 2 ticks (the brief: "reloading costs 2 ticks"); a pour plants in 1 tick instead of plant()'s 2. */
    static final int LOAD_TICKS = 2;
    static final int POUR_TICKS = 1;
    static final int PULSE_TICKS = 2;
    static final int CART_TICKS = 1;
    static final int PACK_TICKS = 2;

    private final Hopper hopper;
    private final Post post;
    private final Cart cart;
    private final Press press;
    private final SiloMachine silo;
    private final Stacker stacker;
    private final RowShelf shelf;

    FarmMachines(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder) {
        Objects.requireNonNull(world, "world");
        Living living = Objects.requireNonNull(world.living(), "a farm");
        this.hopper = new Hopper(world, drone, budget, recorder);
        this.post = new Post(world, drone, budget, recorder, living);
        this.cart = new Cart(world, drone, budget, recorder);
        this.press = new Press(world, drone, budget, recorder, living);
        this.silo = new SiloMachine(world, drone, budget, recorder, living);
        this.stacker = new Stacker(world, drone, budget, recorder, living);
        this.shelf = new RowShelf(world, drone, budget, recorder);
    }

    Silo silo() {
        return silo;
    }

    CrateStack stacker() {
        return stacker;
    }

    Shelf shelf() {
        return shelf;
    }

    SeedHopper hopper() {
        return hopper;
    }

    SprinklerPost post() {
        return post;
    }

    RowCart cart() {
        return cart;
    }

    PackingPress press() {
        return press;
    }

    /** What every machine shares. */
    private abstract static class Machine {
        final FarmWorld world;
        final DroneImpl drone;
        final Budget budget;
        final FrameRecorder recorder;

        Machine(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder) {
            this.world = world;
            this.drone = drone;
            this.budget = budget;
            this.recorder = recorder;
        }

        final void record(Frame.Kind kind, List<Frame.TileState> changes) {
            recorder.action(kind, world.currentTick(), drone.column(), drone.row(), changes);
        }

        final Frame.TileState tileState(int x, int y) {
            return new Frame.TileState(x, y, world.cropAt(x, y), world.plantedAt(x, y), world.moistureAt(x, y));
        }
    }

    private static final class Hopper extends Machine implements SeedHopper {
        private Crop loaded = Crop.NONE;

        Hopper(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder) {
            super(world, drone, budget, recorder);
        }

        @Override
        public void load(Crop crop) {
            try {
                budget.step(ApiMethod.HOPPER_LOAD);
                if (crop == null) {
                    throw new IllegalArgumentException("load needs a crop, such as Crop.WHEAT.");
                }
                if (crop == Crop.NONE) {
                    throw new IllegalArgumentException("Crop.NONE can't be loaded: choose a crop such as Crop.WHEAT.");
                }
                world.requireCrop(crop);
                budget.spendTicks(LOAD_TICKS);
                world.advance(LOAD_TICKS);
                loaded = crop;
                record(Frame.Kind.LOAD, List.of());
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public void pour() {
            try {
                budget.step(ApiMethod.HOPPER_POUR);
                if (loaded == Crop.NONE) {
                    throw new IllegalStateException("The hopper is empty: load a crop first.");
                }
                int x = drone.column();
                int y = drone.row();
                Crop growing = world.cropAt(x, y);
                if (growing != Crop.NONE) {
                    throw new IllegalStateException("Tile (" + x + ", " + y + ") already has " + growing + ": harvest it first.");
                }
                budget.spendTicks(POUR_TICKS);
                world.advance(POUR_TICKS);
                world.plant(x, y, loaded);
                record(Frame.Kind.PLANT, List.of(tileState(x, y)));
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public String toString() {
            return "SeedHopper";
        }
    }

    private static final class Post extends Machine implements SprinklerPost {
        private final Living living;

        Post(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder, Living living) {
            super(world, drone, budget, recorder);
            this.living = living;
        }

        @Override
        public boolean pulse() {
            try {
                budget.step(ApiMethod.POST_PULSE);
                if (living.pulsesLeft() == 0) {
                    return false;
                }
                budget.spendTicks(PULSE_TICKS);
                living.takePulse();
                world.advance(PULSE_TICKS);
                List<Frame.TileState> wetted = new ArrayList<>();
                for (int dy = -1; dy <= 1; dy++) {
                    for (int dx = -1; dx <= 1; dx++) {
                        int x = drone.column() + dx;
                        int y = drone.row() + dy;
                        if (world.contains(x, y)) {
                            wetted.add(world.water(x, y));
                        }
                    }
                }
                record(Frame.Kind.WATER, wetted);
                return true;
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public String toString() {
            return "SprinklerPost";
        }
    }

    private static final class Cart extends Machine implements RowCart {
        /** The row the cart has finished, or -1. */
        private int doneRow = -1;

        Cart(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder) {
            super(world, drone, budget, recorder);
        }

        @Override
        public void advance() {
            try {
                budget.step(ApiMethod.CART_ADVANCE);
                budget.spendTicks(CART_TICKS);
                world.advance(CART_TICKS);
                int x = drone.column();
                int y = drone.row();
                Crop picked = world.harvest(x, y);
                if (picked != Crop.NONE) {
                    record(Frame.Kind.HARVEST, List.of(tileState(x, y)));
                }
                if (x + 1 < world.columns()) {
                    drone.relocate(x + 1, y);
                    record(Frame.Kind.MOVE, List.of());
                    doneRow = -1;
                } else {
                    doneRow = y;
                    if (picked == Crop.NONE) {
                        // A tick was spent and nothing changed: a move that stays, so every paid call still has a frame.
                        record(Frame.Kind.MOVE, List.of());
                    }
                }
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public boolean atEnd() {
            try {
                budget.step(ApiMethod.CART_AT_END);
                return doneRow == drone.row();
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public String toString() {
            return "RowCart";
        }
    }

    private static final class Press extends Machine implements PackingPress {
        private final Living living;

        Press(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder, Living living) {
            super(world, drone, budget, recorder);
            this.living = living;
        }

        @Override
        public int pack() {
            try {
                budget.step(ApiMethod.PRESS_PACK);
                IntUnaryOperator packs = world.packer();
                if (packs == null) {
                    throw new IllegalStateException("The Packing Press needs your method int packs(int crops) in class Strategy.");
                }
                budget.spendTicks(PACK_TICKS);
                world.advance(PACK_TICKS);
                int waiting = living.unpacked();
                int answer = packs.applyAsInt(waiting);
                int full = waiting / Limits.PACK_SIZE;
                int made = answer == full ? full : 0;
                if (made > 0) {
                    living.packed(world.currentTick(), waiting, made);
                }
                record(Frame.Kind.PACK, List.of());
                return made;
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public String toString() {
            return "PackingPress";
        }
    }

    private static final class SiloMachine extends Machine implements Silo {
        private final Living living;

        SiloMachine(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder, Living living) {
            super(world, drone, budget, recorder);
            this.living = living;
        }

        @Override
        public int[] bins() {
            try {
                budget.step(ApiMethod.SILO_BINS);
                return living.bins();
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public int waiting() {
            try {
                budget.step(ApiMethod.SILO_WAITING);
                return living.harvestedCount();
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public String toString() {
            return "Silo";
        }
    }

    private static final class Stacker extends Machine implements CrateStack {
        private final Living living;
        private final java.util.ArrayDeque<Integer> stack = new java.util.ArrayDeque<>();

        Stacker(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder, Living living) {
            super(world, drone, budget, recorder);
            this.living = living;
        }

        @Override
        public void push(int crate) {
            try {
                budget.step(ApiMethod.STACK_PUSH);
                budget.spendTicks(1);
                world.advance(1);
                stack.push(crate);
                record(Frame.Kind.LOAD, List.of());
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public int pop() {
            try {
                budget.step(ApiMethod.STACK_POP);
                if (stack.isEmpty()) {
                    throw new IllegalStateException("The stack is empty.");
                }
                budget.spendTicks(1);
                world.advance(1);
                int crate = stack.pop();
                living.delivered(crate);
                record(Frame.Kind.PACK, List.of());
                return crate;
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public int peek() {
            try {
                budget.step(ApiMethod.STACK_PEEK);
                if (stack.isEmpty()) {
                    throw new IllegalStateException("The stack is empty.");
                }
                return stack.peek();
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public boolean isEmpty() {
            try {
                budget.step(ApiMethod.STACK_EMPTY);
                return stack.isEmpty();
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public String toString() {
            return "CrateStack";
        }
    }

    /** The Sorting Shelf: the melons of Bossy's row, compared by their numbers; a swap swaps the two melons. */
    private static final class RowShelf extends Machine implements Shelf {
        RowShelf(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder) {
            super(world, drone, budget, recorder);
        }

        @Override
        public int size() {
            try {
                budget.step(ApiMethod.SHELF_SIZE);
                return world.columns();
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public int compare(int i, int j) {
            try {
                budget.step(ApiMethod.SHELF_COMPARE);
                check(i, j);
                budget.spendTicks(Limits.COMPARE_TICKS);
                world.advance(Limits.COMPARE_TICKS);
                return Integer.compare(world.numberAt(i, drone.row()), world.numberAt(j, drone.row()));
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        @Override
        public void swap(int i, int j) {
            try {
                budget.step(ApiMethod.SHELF_SWAP);
                check(i, j);
                budget.spendTicks(Limits.SWAP_TICKS);
                world.advance(Limits.SWAP_TICKS);
                int row = drone.row();
                world.swapTiles(i, row, j, row);
                record(Frame.Kind.SHUFFLE, List.of(tileState(i, row), tileState(j, row)));
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        private void check(int i, int j) {
            if (i < 0 || i >= world.columns() || j < 0 || j >= world.columns()) {
                throw new IllegalArgumentException("The shelf's places run from 0 to " + (world.columns() - 1) + ".");
            }
        }

        @Override
        public String toString() {
            return "Shelf";
        }
    }
}
