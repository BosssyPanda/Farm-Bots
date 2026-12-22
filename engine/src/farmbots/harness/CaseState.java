package farmbots.harness;

import farmbots.api.Crop;
import farmbots.core.Budget;
import farmbots.core.DroneImpl;
import farmbots.core.FarmWorld;
import farmbots.core.Plot;
import farmbots.core.StackProbe;
import farmbots.verify.StructureSummary;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.TreeMap;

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
    /** The API methods whose calls the checks may count (ObjectiveSpec.sampledApis): every call of these is sampled. */
    private final Set<String> sampledApis;
    private final StructureSummary structure;
    private final boolean returned;
    private final Object value;
    private final Thrown thrown;
    /** The values the harness passed to the called method, as they are after the call; empty for Strategy.run. */
    private final Object[] arguments;
    /** The Archive folder as the case left it (VirtualFolder.snapshot): file name to text. */
    private final Map<String, String> files;

    CaseState(Case kase, FarmWorld world, DroneImpl drone, Budget budget, StackProbe probe, Set<String> sampledApis, StructureSummary structure,
            boolean returned, Object value, Thrown thrown, Object[] arguments, Map<String, String> files) {
        this.kase = kase;
        this.world = world;
        this.drone = drone;
        this.budget = budget;
        this.probe = probe;
        this.sampledApis = Set.copyOf(sampledApis);
        this.structure = structure;
        this.returned = returned;
        this.value = value;
        this.thrown = thrown;
        this.arguments = arguments == null ? new Object[0] : arguments;
        this.files = Map.copyOf(Objects.requireNonNull(files, "files"));
    }

    /** What the Archive folder holds when the case ends: the starting files as the player changed them, and any it made (file name to text, a copy). */
    public Map<String, String> files() {
        return new TreeMap<>(files);
    }

    /** The text of one file in the Archive folder when the case ends, or null when there is no such file. */
    public String file(String name) {
        return files.get(name);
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

    /** A copy of the returned String[] (null if the method returned null; its elements may be null). */
    public String[] returnedStringArray() {
        if (!returned || value != null && !(value instanceof String[])) {
            throw new IllegalStateException("the call returned no String[]");
        }
        return value == null ? null : ((String[]) value).clone();
    }

    /** A copy of the returned int[][] (null if the method returned null; a row may be null). */
    public int[][] returnedIntGrid() {
        if (!returned || value != null && !(value instanceof int[][])) {
            throw new IllegalStateException("the call returned no int[][]");
        }
        return value == null ? null : Values.copy((int[][]) value);
    }

    /**
     * A copy of the int[] the harness passed as argument index, as the called method left it: the method may
     * change the array's elements (bubble a list in place, clamp readings). IllegalStateException when that
     * argument is not an int[].
     */
    public int[] argumentIntArray(int index) {
        return ((int[]) argument(index, int[].class, "int[]")).clone();
    }

    /** A copy of the String[] argument index as the called method left it (elements may be null). */
    public String[] argumentStringArray(int index) {
        return ((String[]) argument(index, String[].class, "String[]")).clone();
    }

    /** A copy of the int[][] argument index as the called method left it (a row it replaced with null stays null). */
    public int[][] argumentIntGrid(int index) {
        return Values.copy((int[][]) argument(index, int[][].class, "int[][]"));
    }

    private Object argument(int index, Class<?> type, String name) {
        if (index < 0 || index >= arguments.length || !type.isInstance(arguments[index])) {
            throw new IllegalStateException("argument " + index + " of the call is not a " + name);
        }
        return arguments[index];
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

    /**
     * Runtime evidence (rule R3): how many times the case called this API method ("Drone.plant", "Farm.tileAt":
     * the method the player's code called, so moveEast counts as Drone.moveEast). The method must be one the
     * objective declares (ObjectiveSpec.sampledApis), whose every call the harness samples, so the count is
     * exact (fix round 1 item 8); any other throws IllegalStateException, because its calls are sampled only
     * at the first Limits.PROBE_EVERY_STEP_UNTIL engine calls and every PROBE_INTERVAL-th.
     */
    public int sampledCalls(String api) {
        return probe.calls(declared(api));
    }

    /**
     * Runtime evidence (rule R3): how many calls of the declared API method ran at least minDepth loops deep,
     * counting the loops around the call in every player frame (a helper's loop that a loop calls makes 2).
     * A nested loop that holds no work, or sits in a branch that never runs, adds no depth.
     */
    public int sampledCallsInLoops(String api, int minDepth) {
        return probe.callsInLoops(declared(api), minDepth);
    }

    private String declared(String api) {
        if (!sampledApis.contains(Objects.requireNonNull(api, "api"))) {
            throw new IllegalStateException("a check read the calls of " + api + ", which the objective's sampledApis() does not list; list it there "
                    + "so that every call of it is sampled");
        }
        return api;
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
