package farmbots.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;

/**
 * Records a run's replay frames: one per drone action plus a final "end" frame (blueprint step 2).
 *
 * <ul>
 *   <li>Frames carry deltas: the tile the action changed and the watched values that changed since the
 *       previous frame. watch() records no frame; its changes ride on the next one.</li>
 *   <li>At most {@link Limits#MAX_FRAMES} - 1 action frames are stored, and storing stops before their
 *       bytes would pass {@link Limits#MAX_ENVELOPE_BYTES}. Later actions are counted, not stored.</li>
 *   <li>The end frame is a keyframe: it repeats the final state of every tile changed during the run and
 *       every watched value. So any prefix of the frames plus the end frame replays to the right final
 *       state, which lets the envelope drop frames to fit its byte cap.</li>
 *   <li>watch() caps (blueprint D9): at most {@link Limits#MAX_WATCH_NAMES} names; a later new name is
 *       ignored and counted in watchNamesDropped (distinct names, up to
 *       {@link Limits#MAX_DROPPED_WATCH_NAMES_COUNTED}).</li>
 * </ul>
 *
 * Thread-safe: the player's thread records, and the watchdog may take a {@link #snapshot()} at any
 * moment. After {@link #finish()} it ignores further calls.
 */
public final class FrameRecorder {
    /** A run's frames, the end frame last. frameCount counts every frame produced, stored or not. */
    public record Recording(List<String> frames, int frameCount, boolean truncated, int watchNamesDropped, int ticksUsed) {
        public Recording {
            frames = List.copyOf(frames);
        }
    }

    private final Object lock = new Object();
    private final int width;
    private final String[] stored = new String[Limits.MAX_FRAMES - 1];
    private final Map<String, String> watches = new LinkedHashMap<>();
    private final Map<String, String> pendingWatches = new LinkedHashMap<>();
    private final Set<String> droppedNames = new HashSet<>();
    private final Map<Integer, Frame.TileState> changedTiles = new TreeMap<>();
    private int storedCount;
    private long storedBytes;
    private int produced;
    private boolean dropping;
    private int tick;
    private int ticksUsed;
    private int x;
    private int y;
    private Recording finished;

    /** width is the plot's width (it orders the end frame's tiles by row); the rest is the start state. */
    public FrameRecorder(int width, int startX, int startY, int startTick) {
        if (width < 1) {
            throw new IllegalArgumentException("plot width must be positive, got " + width);
        }
        this.width = width;
        this.x = startX;
        this.y = startY;
        this.tick = startTick;
    }

    /** Records one action. change is the tile it changed, or null. */
    public void action(Frame.Kind kind, int tick, int ticksUsed, int x, int y, Frame.TileState change) {
        if (kind == Frame.Kind.END) {
            throw new IllegalArgumentException("the end frame comes from finish() or snapshot()");
        }
        synchronized (lock) {
            if (finished != null) {
                return;
            }
            produced++;
            this.tick = tick;
            this.ticksUsed = ticksUsed;
            this.x = x;
            this.y = y;
            List<Frame.TileState> tiles = List.of();
            if (change != null) {
                changedTiles.put(change.y() * width + change.x(), change);
                tiles = List.of(change);
            }
            if (dropping) {
                return;
            }
            String json = Frame.json(kind, tick, x, y, tiles, pendingWatches);
            int bytes = JsonOut.utf8Length(json) + 1;
            if (storedCount == stored.length || storedBytes + bytes > Limits.MAX_ENVELOPE_BYTES) {
                dropping = true;
                return;
            }
            stored[storedCount++] = json;
            storedBytes += bytes;
            pendingWatches.clear();
        }
    }

    /** Sets a watched value; jsonValue is its JSON literal, already encoded and cut. */
    public void watch(String name, String jsonValue) {
        synchronized (lock) {
            if (finished != null) {
                return;
            }
            if (!watches.containsKey(name) && watches.size() >= Limits.MAX_WATCH_NAMES) {
                if (droppedNames.size() < Limits.MAX_DROPPED_WATCH_NAMES_COUNTED) {
                    droppedNames.add(name);
                }
                return;
            }
            String previous = watches.put(name, jsonValue);
            if (!jsonValue.equals(previous)) {
                pendingWatches.put(name, jsonValue);
            }
        }
    }

    /** Ends the recording with the end frame and returns it; later calls return the same recording. */
    public Recording finish() {
        synchronized (lock) {
            if (finished == null) {
                produced++;
                finished = recording(produced);
            }
            return finished;
        }
    }

    /**
     * The frames so far plus an end frame built from the current state, without ending the recording:
     * the watchdog's view of a run that will not finish on its own.
     */
    public Recording snapshot() {
        synchronized (lock) {
            return finished != null ? finished : recording(produced + 1);
        }
    }

    private Recording recording(int frameCount) {
        List<String> frames = new ArrayList<>(storedCount + 1);
        frames.addAll(Arrays.asList(stored).subList(0, storedCount));
        frames.add(Frame.json(Frame.Kind.END, tick, x, y, changedTiles.values(), watches));
        return new Recording(frames, frameCount, dropping, droppedNames.size(), ticksUsed);
    }
}
