package farmbots.core;

import java.util.HashMap;
import java.util.Iterator;
import java.util.Map;
import java.util.Objects;
import java.util.stream.Stream;

/**
 * Runtime evidence for rule R3 (lead decision, M1 step 4): at the engine calls its Budget samples, counts
 * the frames of each player method on the stack and keeps the deepest count per method name. A recursive
 * search shows several frames of its method; a fake whose recursive branch never runs shows one. Player
 * frames are those of classes the case's loader defined; only the top {@link Limits#PROBE_MAX_FRAMES}
 * frames are read, so counts stop near that.
 *
 * <p>Runs on the player's thread inside an engine call, so it must be tear-safe (step 3 review outcome
 * A1): it builds the new counts aside and publishes them with one field store, so a StackOverflowError
 * anywhere before that store (which Budget.step swallows) leaves the published counts as they were. The
 * rehearsal runs it before any player code, so no class or call site it needs is first used at the edge
 * of the player's stack.
 */
public final class StackProbe implements Budget.Probe {
    private final StackWalker walker = StackWalker.getInstance(StackWalker.Option.RETAIN_CLASS_REFERENCE);
    private final ClassLoader player;
    /** Deepest frame count per player method name; replaced whole, never changed in place. */
    private Map<String, Integer> deepest = Map.of();

    /** player: the loader that defined the case's player classes. */
    public StackProbe(ClassLoader player) {
        this.player = Objects.requireNonNull(player, "player");
    }

    @Override
    public void sample() {
        Map<String, Integer> counts = walker.walk(this::count);
        Map<String, Integer> known = deepest;
        Map<String, Integer> merged = null;
        for (Map.Entry<String, Integer> entry : counts.entrySet()) {
            Integer best = known.get(entry.getKey());
            if (best == null || best < entry.getValue()) {
                if (merged == null) {
                    merged = new HashMap<>(known);
                }
                merged.put(entry.getKey(), entry.getValue());
            }
        }
        if (merged != null) {
            Map<String, Integer> published = Map.copyOf(merged);
            deepest = published;
        }
    }

    /** The most frames of player methods with this name seen on the stack at once at a sampled engine call; 0 if none. */
    public int deepest(String method) {
        return deepest.getOrDefault(Objects.requireNonNull(method, "method"), 0);
    }

    private Map<String, Integer> count(Stream<StackWalker.StackFrame> frames) {
        Map<String, Integer> counts = new HashMap<>();
        Iterator<StackWalker.StackFrame> top = frames.limit(Limits.PROBE_MAX_FRAMES).iterator();
        while (top.hasNext()) {
            StackWalker.StackFrame frame = top.next();
            if (frame.getDeclaringClass().getClassLoader() == player) {
                counts.merge(frame.getMethodName(), 1, Integer::sum);
            }
        }
        return counts;
    }
}
