package farmbots.harness;

import farmbots.api.Crop;
import farmbots.core.Budget;
import farmbots.core.DroneImpl;
import farmbots.core.FarmWorld;
import farmbots.core.Plot;
import farmbots.core.StackProbe;
import farmbots.verify.StructureSummary;
import java.util.Objects;

/**
 * What a check may read about one finished case (M1 step 4; AGENTS.md §5.3): engine-owned state (the
 * field, the drone, the shelf and the ledger), the operation counts, engine calls and ticks, the call's
 * return value or the exception it threw, the program's structure facts, and runtime evidence (player
 * frames on the stack at sampled engine calls). Never the watch() history (bug F2): watch() is display
 * only. Reading it runs no player code: values are the engine's own, or copies.
 */
public final class CaseState {
    /**
     * An exception the called method threw (for an objective that judges throws): its class's simple name,
     * its message (null when a player class overrides getMessage, which the engine never calls), and the
     * player file and editor line it was thrown from (null when unknown).
     */
    public record Thrown(String type, String message, String file, Integer line) {
        public Thrown {
            Objects.requireNonNull(type, "type");
            if ((file == null) != (line == null)) {
                throw new IllegalArgumentException("a thrown exception's file and line are both known or both null");
            }
        }
    }

    private final Case kase;
    private final FarmWorld world;
    private final DroneImpl drone;
    private final Budget budget;
    private final StackProbe probe;
    private final StructureSummary structure;
    private final boolean returned;
    private final Object value;
    private final Thrown thrown;

    CaseState(Case kase, FarmWorld world, DroneImpl drone, Budget budget, StackProbe probe, StructureSummary structure, boolean returned,
            Object value, Thrown thrown) {
        this.kase = kase;
        this.world = world;
        this.drone = drone;
        this.budget = budget;
        this.probe = probe;
        this.structure = structure;
        this.returned = returned;
        this.value = value;
        this.thrown = thrown;
    }

    public String label() {
        return kase.label();
    }

    public Plot plot() {
        return kase.plot();
    }

    public Call call() {
        return kase.call();
    }

    public int width() {
        return world.columns();
    }

    public int height() {
        return world.rows();
    }

    /** The world's tick when the case ended. */
    public int tick() {
        return world.currentTick();
    }

    public int droneX() {
        return drone.column();
    }

    public int droneY() {
        return drone.row();
    }

    public Crop cropAt(int x, int y) {
        return world.cropAt(x, y);
    }

    /** The tick the crop at (x, y) was planted, or -1 for an empty tile. */
    public int plantedAt(int x, int y) {
        return world.plantedAt(x, y);
    }

    public boolean ripeAt(int x, int y) {
        return world.ripeAt(x, y);
    }

    public int moistureAt(int x, int y) {
        return world.moistureAt(x, y);
    }

    /** A copy of the shelf's items in their final order; IllegalStateException when the plot has no shelf. */
    public int[] shelf() {
        return world.shelfValues();
    }

    /** A copy of the ledger's entries; IllegalStateException when the plot has no ledger. */
    public int[] ledger() {
        return world.ledgerValues();
    }

    public int compares() {
        return world.ops().compares();
    }

    public int swaps() {
        return world.ops().swaps();
    }

    public int probes() {
        return world.ops().probes();
    }

    /** Engine calls the case made (every Drone, Farm, Shelf and Ledger call counts one). */
    public int engineCalls() {
        return budget.steps();
    }

    /** Ticks the case spent. */
    public int ticks() {
        return budget.ticks();
    }

    /** Whether the call returned normally (a void method included). */
    public boolean returned() {
        return returned;
    }

    public int returnedInt() {
        return (Integer) value(Integer.class, "int");
    }

    public long returnedLong() {
        return (Long) value(Long.class, "long");
    }

    public boolean returnedBoolean() {
        return (Boolean) value(Boolean.class, "boolean");
    }

    public double returnedDouble() {
        return (Double) value(Double.class, "double");
    }

    /** The returned String (null if the method returned null). */
    public String returnedString() {
        if (!returned || value != null && !(value instanceof String)) {
            throw new IllegalStateException("the call returned no String");
        }
        return (String) value;
    }

    /** A copy of the returned int[] (null if the method returned null). */
    public int[] returnedIntArray() {
        if (!returned || value != null && !(value instanceof int[])) {
            throw new IllegalStateException("the call returned no int[]");
        }
        return value == null ? null : ((int[]) value).clone();
    }

    /** Whether the call threw an Exception the objective judges (ObjectiveSpec.judgesThrows()). */
    public boolean threw() {
        return thrown != null;
    }

    /** The exception the call threw; IllegalStateException when it threw none. */
    public Thrown thrown() {
        if (thrown == null) {
            throw new IllegalStateException("the call threw no exception");
        }
        return thrown;
    }

    /**
     * Runtime evidence (rule R3): the most frames of player methods with this name on the stack at once, at
     * the engine calls the harness sampled; 0 when none was seen. A recursive search shows several, a
     * method whose recursive branch never runs shows 1.
     */
    public int deepest(String method) {
        return probe.deepest(method);
    }

    /** The program's structure facts from the Gate (the same for every case). */
    public StructureSummary structure() {
        return structure;
    }

    private Object value(Class<?> type, String name) {
        if (!returned || !type.isInstance(value)) {
            throw new IllegalStateException("the call returned no " + name);
        }
        return value;
    }
}
