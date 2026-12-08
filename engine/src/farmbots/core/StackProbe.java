package farmbots.core;

import java.util.HashMap;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Runtime evidence for rule R3 (lead decision, M1 step 4; loops in step 5a), taken at the engine calls
 * its Budget samples (Limits.PROBE_EVERY_STEP_UNTIL, then every PROBE_INTERVAL-th, and every call of an API
 * method in the budget's always-sampled mask, fix round 1):
 * <ul>
 * <li>the deepest count of frames per player method name on the stack: a recursive search shows several
 * frames of its method, a fake whose recursive branch never runs shows one;</li>
 * <li>the API method the player called ("Drone.plant": the outermost engine frame of DroneImpl, FarmWorld,
 * ShelfImpl or LedgerImpl above the player's frames), counted by how many loops deep the call ran: the
 * sum, over the player's frames, of the depth of the innermost loop (LoopRange) holding that frame's line.
 * A call inside a loop inside a loop runs 2 deep; so does a call in a helper's loop that a loop calls. A
 * loop that holds no work, or sits in a branch that never runs, adds nothing.</li>
 * </ul>
 * Player frames are those of classes the case's loader defined; only the top {@link Limits#PROBE_MAX_FRAMES}
 * frames are read. Loop depth comes from line numbers, so a statement written on the same line as a loop
 * counts as inside it.
 *
 * <p>Runs on the player's thread inside an engine call, so it must be tear-safe (step 3 review outcome
 * A1): it builds new evidence aside and publishes it with one field store, so a StackOverflowError
 * anywhere before that store (which Budget.step swallows) leaves the published evidence as it was. It
 * concatenates with String.concat, never with + (no invokedynamic at the edge of the stack). The rehearsal
 * runs it, loop lookup included, before any player code, so no class or call site it needs is first used
 * at the edge of the player's stack.
 */
public final class StackProbe implements Budget.Probe {
    /** The engine classes that implement the player API, by binary name, to the API type's name. */
    private static final Map<String, String> API_TYPES = Map.of(DroneImpl.class.getName(), "Drone", FarmWorld.class.getName(), "Farm",
            ShelfImpl.class.getName(), "Shelf", LedgerImpl.class.getName(), "Ledger");
    private static final String DOT = ".";
    /** Loop depths are counted 0, 1, 2 and "3 or more". */
    private static final int DEPTH_BUCKETS = 4;

    /** Sampled calls of one API method by the loop depth they ran at: index 0 to 2, and 3 for 3 or more. */
    private record Counts(int flat, int one, int two, int more) {
        Counts plus(int depth) {
            switch (Math.min(depth, DEPTH_BUCKETS - 1)) {
                case 0:
                    return new Counts(flat + 1, one, two, more);
                case 1:
                    return new Counts(flat, one + 1, two, more);
                case 2:
                    return new Counts(flat, one, two + 1, more);
                default:
                    return new Counts(flat, one, two, more + 1);
            }
        }

        int atLeast(int depth) {
            int total = more;
            if (depth <= 2) {
                total += two;
            }
            if (depth <= 1) {
                total += one;
            }
            if (depth <= 0) {
                total += flat;
            }
            return total;
        }
    }

    /** What one sample saw: the API method called (null if none was found), its loop depth, and player frames per method name. */
    private record Walk(String api, int depth, Map<String, Integer> frames) {
    }

    /** The published evidence; replaced whole, never changed in place. */
    private record Evidence(Map<String, Integer> deepest, Map<String, Counts> calls) {
    }

    private final StackWalker walker = StackWalker.getInstance(StackWalker.Option.RETAIN_CLASS_REFERENCE);
    private final ClassLoader player;
    private final LoopRange[] loops;
    private Evidence evidence = new Evidence(Map.of(), Map.of());

    /** player: the loader that defined the case's player classes; no loops, so every call counts 0 deep. */
    public StackProbe(ClassLoader player) {
        this(player, List.of());
    }

    /** player: the loader that defined the case's player classes; loops: the program's loops (StructureSummary.loops()). */
    public StackProbe(ClassLoader player, List<LoopRange> loops) {
        this.player = Objects.requireNonNull(player, "player");
        this.loops = List.copyOf(Objects.requireNonNull(loops, "loops")).toArray(new LoopRange[0]);
    }

    @Override
    public void sample() {
        Walk walk = walker.walk(this::walk);
        Evidence known = evidence;
        Map<String, Integer> deepest = known.deepest();
        Map<String, Integer> merged = null;
        for (Map.Entry<String, Integer> entry : walk.frames().entrySet()) {
            Integer best = deepest.get(entry.getKey());
            if (best == null || best < entry.getValue()) {
                if (merged == null) {
                    merged = new HashMap<>(deepest);
                }
                merged.put(entry.getKey(), entry.getValue());
            }
        }
        Map<String, Counts> calls = known.calls();
        if (walk.api() != null) {
            Map<String, Counts> counted = new HashMap<>(calls);
            Counts before = calls.get(walk.api());
            counted.put(walk.api(), (before == null ? new Counts(0, 0, 0, 0) : before).plus(walk.depth()));
            calls = Map.copyOf(counted);
        }
        if (merged != null || walk.api() != null) {
            Evidence published = new Evidence(merged == null ? deepest : Map.copyOf(merged), calls);
            evidence = published;
        }
    }

    /** The most frames of player methods with this name seen on the stack at once at a sampled engine call; 0 if none. */
    public int deepest(String method) {
        return evidence.deepest().getOrDefault(Objects.requireNonNull(method, "method"), 0);
    }

    /** Sampled calls of the API method ("Drone.plant", "Farm.tileAt"); 0 if none was sampled. */
    public int calls(String api) {
        return callsInLoops(api, 0);
    }

    /** Sampled calls of the API method that ran at least minDepth loops deep (minDepth 0: every sampled call). */
    public int callsInLoops(String api, int minDepth) {
        if (minDepth < 0) {
            throw new IllegalArgumentException("a loop depth is 0 or more, not " + minDepth);
        }
        Counts counts = evidence.calls().get(Objects.requireNonNull(api, "api"));
        return counts == null ? 0 : counts.atLeast(minDepth);
    }

    /**
     * Reads the top frames: first the probe's and the budget's own (skipped), then the engine's API frames
     * (the last of them names the API method), then the frames below, where player frames count.
     */
    private Walk walk(Stream<StackWalker.StackFrame> frames) {
        Map<String, Integer> counts = new HashMap<>();
        String api = null;
        boolean inApi = false;
        boolean belowApi = false;
        int depth = 0;
        Iterator<StackWalker.StackFrame> top = frames.limit(Limits.PROBE_MAX_FRAMES).iterator();
        while (top.hasNext()) {
            StackWalker.StackFrame frame = top.next();
            String type = belowApi ? null : API_TYPES.get(frame.getClassName());
            if (type != null) {
                api = type.concat(DOT).concat(frame.getMethodName());
                inApi = true;
                continue;
            }
            if (!inApi) {
                continue;
            }
            belowApi = true;
            if (frame.getDeclaringClass().getClassLoader() == player) {
                counts.merge(frame.getMethodName(), 1, Integer::sum);
                depth += loopDepth(frame);
            }
        }
        return new Walk(api, depth, counts);
    }

    /**
     * The depth of the innermost loop holding the frame's line; 0 when none does. The line is read only for
     * a frame whose method holds a loop: reading it costs more than comparing names.
     */
    private int loopDepth(StackWalker.StackFrame frame) {
        if (loops.length == 0) {
            return 0;
        }
        String className = frame.getClassName();
        String method = frame.getMethodName();
        boolean lineRead = false;
        int line = 0;
        int depth = 0;
        for (LoopRange loop : loops) {
            if (loop.depth() <= depth || !loop.method().equals(method) || !loop.className().equals(className)) {
                continue;
            }
            if (!lineRead) {
                line = frame.getLineNumber();
                lineRead = true;
            }
            if (loop.holds(className, method, line)) {
                depth = loop.depth();
            }
        }
        return depth;
    }
}
