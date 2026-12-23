package farmbots.core;

import farmbots.api.Crop;
import farmbots.api.CrateStack;
import farmbots.api.PackingPress;
import farmbots.api.RowCart;
import farmbots.api.SeedHopper;
import farmbots.api.Shelf;
import farmbots.api.Silo;
import farmbots.api.TractorBench;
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
    static final String BENCH_UNLOCK = "machine:assembly-bench";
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
    private final Bench bench;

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
        this.bench = new Bench(world, drone, budget, recorder);
    }

    TractorBench bench() {
        return bench;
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
                return doneRow == drone.row() && drone.column() == world.columns() - 1;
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

    /**
     * The Tractor Bench. The bench builds one Tractor per row and lets them all drive "at the same time" by running them one
     * after another from the same start: before each tractor the world is put back as it was when the bench started; a tractor
     * has its own drone (confined to its row), its own tick budget and its own recorder, and when it is done its row is kept. The
     * run then spends the ticks of the slowest tractor, every row catches up to that clock, and the tractors' frames are merged in
     * the order of their ticks, each marked with "who" (the tractor of row who - 1). A tractor that makes a mistake stops where it
     * is and the harvests of its row pay nothing.
     */
    private static final class Bench extends Machine implements TractorBench {
        Bench(FarmWorld world, DroneImpl drone, Budget budget, FrameRecorder recorder) {
            super(world, drone, budget, recorder);
        }

        @Override
        public void start() {
            try {
                budget.step(ApiMethod.BENCH_START);
                java.util.function.IntFunction<TractorProgram> factory = world.tractors();
                if (factory == null) {
                    throw new IllegalStateException("The Tractor Bench needs your class Tractor with Tractor(int row) and drive(Drone drone, Farm farm).");
                }
                run(factory);
            } catch (StackOverflowError e) {
                budget.torn = e;
                throw e;
            }
        }

        private void run(java.util.function.IntFunction<TractorProgram> factory) {
            Living living = world.living();
            int start = world.currentTick();
            int rows = world.rows();
            int room = budget.tickLimit() - budget.ticks();
            FarmWorld.WorldState before = world.saveState();
            FarmWorld.WorldState[] after = new FarmWorld.WorldState[rows];
            int[] spent = new int[rows];
            List<List<String>> frames = new ArrayList<>();
            for (int r = 0; r < rows; r++) {
                world.restoreState(before);
                world.setClock(start);
                Budget own = new Budget(Math.max(1, room), TRACTOR_STEPS);
                FrameRecorder rec = new FrameRecorder(Plot.of(world.columns(), rows), 0, r, start, true);
                DroneImpl tractor = new DroneImpl(world, own, rec, 0, r);
                tractor.confineToRow();
                int firstEvent = living.harvestEvents();
                boolean mistake = false;
                try {
                    factory.apply(r).drive(tractor, world);
                } catch (BudgetStop stop) {
                    // The tractor spent its ticks: it simply ends.
                } catch (Exception | StackOverflowError e) {
                    mistake = true;
                } catch (Throwable t) {
                    throw new IllegalStateException("a tractor failed", t);
                }
                if (mistake) {
                    living.unpay(firstEvent, living.harvestEvents());
                }
                spent[r] = own.ticks();
                after[r] = world.saveState();
                List<String> mine = new ArrayList<>(rec.snapshot().frames());
                mine.remove(mine.size() - 1);
                frames.add(mine);
            }
            int slowest = 0;
            for (int ticks : spent) {
                slowest = Math.max(slowest, ticks);
            }
            budget.spendTicks(slowest);
            world.restoreState(before);
            for (int r = 0; r < rows; r++) {
                world.takeRow(after[r], r);
                for (int k = spent[r] + 1; k <= slowest; k++) {
                    world.tickRow(r, start + k);
                }
            }
            world.setClock(start + slowest);
            merge(frames, rows);
            for (int y = 0; y < rows; y++) {
                for (int x = 0; x < world.columns(); x++) {
                    recorder.noteTile(tileState(x, y));
                }
            }
            recorder.setTick(start + slowest);
        }

        /** The tractors' frames in the order of their ticks (then by tractor), each with its "who". */
        private void merge(List<List<String>> frames, int rows) {
            List<int[]> order = new ArrayList<>();
            for (int r = 0; r < rows; r++) {
                for (int f = 0; f < frames.get(r).size(); f++) {
                    String json = frames.get(r).get(f);
                    order.add(new int[] {Integer.parseInt(json.substring(5, json.indexOf(','))), r, f});
                }
            }
            order.sort((a, b) -> a[0] != b[0] ? Integer.compare(a[0], b[0]) : a[1] != b[1] ? Integer.compare(a[1], b[1]) : Integer.compare(a[2], b[2]));
            for (int[] at : order) {
                String json = frames.get(at[1]).get(at[2]);
                recorder.appendMerged(json.substring(0, json.length() - 1) + ",\"who\":" + (at[1] + 1) + "}");
            }
        }

        @Override
        public String toString() {
            return "TractorBench";
        }
    }

    /** Engine calls one tractor may make: the run's 1,000,000 are shared with Bossy, so one tractor gets a share. */
    private static final int TRACTOR_STEPS = 100_000;
}
