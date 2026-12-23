package farmbots.core;

/**
 * Every number the engine enforces, in one place (AGENTS.md \u00A75.2, \u00A75.3, \u00A75.5; blueprint D2, D9; user
 * ruling 2026-12-06 on request limits). The run API (M1 step 6) checks the same request limits before
 * a run starts and mirrors these values. KB means 1,024 bytes; byte counts are UTF-8.
 */
public final class Limits {
    // Run request, contract v2 (AGENTS.md \u00A75.5; user ruling 2026-12-06).
    /** The whole request file: the HTTP request body cap. */
    public static final int MAX_REQUEST_BYTES = 256 * 1024;
    /** Player source files per request. */
    public static final int MAX_FILES = 12;
    /** All files' contents together, counted in UTF-8 bytes (not per file). */
    public static final int MAX_SOURCE_BYTES = 40 * 1024;
    /** A player file name: one top-level type per file. */
    public static final String FILE_NAME_PATTERN = "[A-Z]\\w{0,40}\\.java";
    /** A run id chosen by the run API. */
    public static final String RUN_ID_PATTERN = "[A-Za-z0-9_-]{1,64}";
    /** An objective id: lowercase words joined by hyphens, at most MAX_OBJECTIVE_ID_CHARS. */
    public static final String OBJECTIVE_ID_PATTERN = "[a-z0-9]+(-[a-z0-9]+)*";
    public static final int MAX_OBJECTIVE_ID_CHARS = 64;
    /** Nesting depth the request parser accepts. */
    public static final int MAX_JSON_DEPTH = 64;
    /** Longest JSON number token the request parser reads; longer ones are refused before any numeric parsing. */
    public static final int MAX_NUMBER_CHARS = 32;

    // Run mode budgets (AGENTS.md \u00A75.2 and \u00A75.3; blueprint D2).
    public static final int RUN_TICK_LIMIT = 5_000;
    public static final int RUN_STEP_LIMIT = 1_000_000;
    /**
     * Wall-clock deadline of a run, counted from the JVM's start, but it never strikes before the player's code has
     * started (the marker line, EngineCommand): from the marker the player has until the later of this deadline and
     * {@link #playerWindowMillis} after the marker (4 s here), so a slow start (JVM boot, compiles) cannot use up the
     * player's time. After the deadline every engine call stops the run.
     */
    public static final long RUN_DEADLINE_MILLIS = 6_000;
    /** After deadline + grace the watchdog writes the time_limit envelope itself and halts the JVM. */
    public static final long WATCHDOG_GRACE_MILLIS = 250;

    // The hidden harness (AGENTS.md \u00A75.3; blueprint A6 and D10; M1 step 4).
    /** Hidden cases per objective: at least 10 (rule R2) and at most 40; AGENTS.md \u00A75.3 sets 20 to 40 as the norm. */
    public static final int MIN_CASES = 10;
    public static final int MAX_CASES = 40;
    /** Engine calls per case: the deterministic, primary per-case limit (A6). */
    public static final int CASE_STEP_LIMIT = 200_000;
    /** Computing time per case (the CPU time of its thread, not the wall clock): a safety net behind the step limit (A6). */
    public static final long CASE_DEADLINE_MILLIS = 250;
    /** A case's ticks unless its objective sets its own: one day, as in run mode. */
    public static final int CASE_TICK_LIMIT = 5_000;
    /** Mini-cases of a lesson step (backend item U2): the step's fixed visible case plus two hidden ones; objectives keep MIN_CASES. */
    public static final int STEP_CASES = 3;
    /** A step id as a drill request names it: concept code, a slash, the step's kind (docs/design/u2-step-runs.md). */
    public static final String STEP_RUN_ID_PATTERN = "[A-Za-z0-9._-]{1,64}/[a-z]+(-[0-9]+)?";
    public static final int MAX_STEP_RUN_ID_CHARS = 128;
    /** The largest run seed: 2^53 - 1, so the verdict's seed survives a JavaScript number. */
    public static final long MAX_SEED = (1L << 53) - 1;
    /**
     * Runtime evidence for rule R3: the player frames on the stack are sampled at each of a case's first
     * PROBE_EVERY_STEP_UNTIL engine calls, then at every PROBE_INTERVAL-th (a power of 2), and at every call of
     * an API method the objective declares (ObjectiveSpec.sampledApis; fix round 1), reading at most
     * PROBE_MAX_FRAMES frames from the top of the stack.
     */
    public static final int PROBE_EVERY_STEP_UNTIL = 64;
    public static final int PROBE_INTERVAL = 256;
    public static final int PROBE_MAX_FRAMES = 128;

    // Drill mode (AGENTS.md \u00A75.2 budgets: the watchdog at 3 s, the runner's kill at 6 s).
    /**
     * Wall-clock deadline of a drill run, counted from the JVM's start like run mode's, with the same rule: from the
     * marker the player has until the later of this deadline and {@link #playerWindowMillis} after it (2 s here). The
     * grace period is run mode's.
     */
    public static final long DRILL_DEADLINE_MILLIS = 3_000;

    /**
     * The least time the player's code gets after the marker: two thirds of the mode's deadline, so 2,000 ms in drill
     * mode (3 s) and 4,000 ms in run mode (6 s). A fast start changes nothing: the deadline from the JVM's start is
     * then the later one.
     */
    public static long playerWindowMillis(long deadlineMillis) {
        return deadlineMillis * 2 / 3;
    }

    // Tick costs (AGENTS.md \u00A75.3; blueprint Budget row). Reads, scans and watches cost no ticks.
    public static final int MOVE_TICKS = 1;
    public static final int PLANT_TICKS = 2;
    public static final int HARVEST_TICKS = 2;
    /** Shelf.compare, Shelf.swap and Ledger.probe: 1 tick and 1 counted op each (AGENTS.md \u00A75.3; M1 step 4). */
    public static final int COMPARE_TICKS = 1;
    public static final int SWAP_TICKS = 1;
    public static final int PROBE_TICKS = 1;

    // Output caps (AGENTS.md \u00A75.2; blueprint D9 for watch()).
    /** Frames per run: the first MAX_FRAMES - 1 plus the final frame. */
    public static final int MAX_FRAMES = 5_000;
    /** Captured player System.out plus System.err. */
    public static final int MAX_STDOUT_BYTES = 16 * 1024;
    /** The envelope's JSON text: 2 MB read as 2,000,000 bytes, which also satisfies 2 x 1,048,576. */
    public static final int MAX_ENVELOPE_BYTES = 2_000_000;
    public static final int MAX_DIAGNOSTICS = 50;
    /** The most tiles a failed visible run lists as differing from the goal (run.wrongTiles). */
    public static final int MAX_WRONG_TILES = 24;
    public static final int MAX_WATCH_NAMES = 32;
    /** A watched String value longer than this is cut to this many characters, ending in an ellipsis. */
    public static final int MAX_WATCH_VALUE_CHARS = 120;
    /** Watch names are cut to this many characters (provisional, awaiting the user's confirmation); cut names that match are one watch. */
    public static final int MAX_WATCH_NAME_CHARS = 40;
    /** watchNamesDropped counts distinct ignored names up to this number. */
    public static final int MAX_DROPPED_WATCH_NAMES_COUNTED = 1_000;
    /** Diagnostic and runtime-error messages are cut to this many characters, ending in an ellipsis. */
    public static final int MAX_MESSAGE_CHARS = 1_000;

    // Gate language rules (step 3 review outcome A3).
    /** try ... finally nests at most this deep: javac copies each finally block into every way out of its try. */
    public static final int MAX_FINALLY_DEPTH = 4;

    // The plot a run uses until M1 step 5 selects the objective's scenario from the registry.
    // Placeholder: 12 x 8 is the Home Farm field socket (AGENTS.md \u00A76.6), empty, drone at (0, 0).
    public static final int FREE_PLOT_WIDTH = 12;
    public static final int FREE_PLOT_HEIGHT = 8;

    // The player's own farm (farm mode): a persistent field, 600 ticks a run, from 6 x 4 up to 12 x 8 tiles.
    /** Ticks of one farm run: the run ends ok when they are spent. */
    public static final int FARM_TICK_LIMIT = 600;
    public static final int FARM_MIN_WIDTH = 1;
    public static final int FARM_MAX_WIDTH = 12;
    public static final int FARM_MAX_HEIGHT = 8;
    /** The farm clock must stay far from int overflow: a run adds at most FARM_TICK_LIMIT to it. */
    public static final int FARM_MAX_CLOCK = 1_000_000_000;
    /** Drone.water() and the Seed Hopper's pour; the other machines' costs are in FarmMachines. */
    public static final int WATER_TICKS = 1;
    /** Drone.rest(): one tick passes. */
    public static final int REST_TICKS = 1;
    /** Moisture: water adds this much, the soil never holds more than MAX_MOISTURE, and 70 or more wastes the water. */
    public static final int WATER_AMOUNT = 40;
    public static final int MAX_MOISTURE = 100;
    public static final int WASTE_MOISTURE = 70;
    /** Every this many farm ticks every tile's moisture falls by 1. */
    public static final int MOISTURE_DECAY_EVERY = 10;
    /** Growth is counted in half ticks: a crop on soil with at least MOIST_ENOUGH moisture grows 2 a tick, 1 a tick on drier soil. */
    public static final int MOIST_ENOUGH = 10;
    /** A carrot grows at half speed on soil wetter than this. */
    public static final int CARROT_TOO_WET = 30;
    /** The strip length of a season changes every this many farm ticks. */
    public static final int SEASON_TICKS = 600;
    public static final int SEASON_BASE_LENGTH = 2;
    public static final int SEASON_LENGTHS = 4;
    /** A pack holds this many crops. */
    public static final int PACK_SIZE = 6;
    /** The Bin Silo: bins, crops per bin, coins per kept crop are the browser's; the engine only knows the first two. */
    public static final int SILO_BINS = 8;
    public static final int SILO_BIN_SIZE = 10;
    /** The Price Board: entries, and the price the first sale must reach. */
    public static final int BOARD_SIZE = 64;
    public static final int BOARD_TARGET = 100;
    /** The Crate Stacker's belt carries the crates 1 to this number. */
    public static final int BELT_CRATES = 6;
    /** The Sprinkler Post's pulses per run. */
    public static final int POST_PULSES = 5;
    /** A farm request names at most this many unlock ids. */
    public static final int MAX_FARM_UNLOCKS = 256;
    /** The envelope's farm part: harvest and pack events are bounded by the run's ticks, so these are only guards. */
    public static final int MAX_FARM_EVENTS = 1_000;

    private Limits() {
    }
}
