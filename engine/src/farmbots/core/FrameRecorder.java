package farmbots.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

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
 * <p>Tear safety (step 3 review outcome A2): player code reaches the recorder through drone calls, so a
 * StackOverflowError can strike at any call made in here. Every cap lives in a fixed-capacity array,
 * each check comes before its write, and each change is published by plain stores with no call between
 * them. So a cap holds whichever statement an overflow interrupts; a torn call can at worst lose its own
 * frame or watch, and the drone records the overflow, so the run ends as runtime_error.
 *
 * <p>Thread-safe: the player's thread records, and the watchdog may take a {@link #snapshot()} at any
 * moment. After {@link #finish()} it ignores further calls.
 *
 * <p>A recorder that does not store frames (a hidden harness case, M1 step 4: nothing replays it) starts
 * as if its storage were full: it still tracks the drone, the changed tiles and the watches, and counts
 * frames, but never builds an action frame's JSON.
 */
public final class FrameRecorder {
    /** A run's frames, the end frame last. frameCount counts every frame produced, stored or not. */
    public record Recording(List<String> frames, int frameCount, boolean truncated, int watchNamesDropped) {
        public Recording {
            frames = List.copyOf(frames);
        }
    }

    /** Slots for the dropped names: a power of two over twice their count, so a probe always finds an empty slot. */
    private static final int DROPPED_SLOTS = Integer.highestOneBit(2 * Limits.MAX_DROPPED_WATCH_NAMES_COUNTED) << 1;
    private static final int NO_TILE = -1;

    private final Object lock = new Object();
    private final int width;
    private final String[] stored = new String[Limits.MAX_FRAMES - 1];
    /** The last state of each changed tile, by y * width + x: row order. */
    private final Frame.TileState[] changedTiles;
    private final String[] watchNames = new String[Limits.MAX_WATCH_NAMES];
    private final String[] watchValues = new String[Limits.MAX_WATCH_NAMES];
    private final boolean[] watchPending = new boolean[Limits.MAX_WATCH_NAMES];
    /** The distinct dropped names, open-addressed by hash. */
    private final String[] droppedNames = new String[DROPPED_SLOTS];
    private int watchCount;
    private int droppedCount;
    private int storedCount;
    private long storedBytes;
    private int produced;
    private boolean dropping;
    private int tick;
    private int x;
    private int y;
    private Recording finished;

    /** width and height are the plot's (the end frame orders its tiles by row); the rest is the start state. */
    public FrameRecorder(int width, int height, int startX, int startY, int startTick) {
        this(width, height, startX, startY, startTick, true);
    }

    /** As above; storeFrames false keeps no action frames (frameCount still counts them). */
    public FrameRecorder(int width, int height, int startX, int startY, int startTick, boolean storeFrames) {
        if (width < 1 || height < 1) {
            throw new IllegalArgumentException("a plot needs at least 1x1 tiles, got " + width + "x" + height);
        }
        this.width = width;
        this.changedTiles = new Frame.TileState[width * height];
        this.x = startX;
        this.y = startY;
        this.tick = startTick;
        this.dropping = !storeFrames;
    }

    /** Records one action. change is the tile it changed, or null. */
    public void action(Frame.Kind kind, int tick, int x, int y, Frame.TileState change) {
        if (kind == Frame.Kind.END) {
            throw new IllegalArgumentException("the end frame comes from finish() or snapshot()");
        }
        synchronized (lock) {
            if (finished != null) {
                return;
            }
            int tile = change == null ? NO_TILE : tileIndex(change);
            produced++;
            this.tick = tick;
            this.x = x;
            this.y = y;
            if (tile != NO_TILE) {
                changedTiles[tile] = change;
            }
            if (dropping) {
                return;
            }
            String json = Frame.json(kind, tick, x, y, change == null ? List.of() : List.of(change), watches(true));
            int bytes = JsonOut.utf8Length(json) + 1;
            if (storedCount == stored.length || storedBytes + bytes > Limits.MAX_ENVELOPE_BYTES) {
                dropping = true;
                return;
            }
            stored[storedCount] = json;
            storedBytes += bytes;
            storedCount++;
            for (int i = 0; i < watchCount; i++) {
                watchPending[i] = false;
            }
        }
    }

    /** Sets a watched value; jsonValue is its JSON literal, already encoded and cut. */
    public void watch(String name, String jsonValue) {
        Objects.requireNonNull(name, "name");
        Objects.requireNonNull(jsonValue, "jsonValue");
        synchronized (lock) {
            if (finished != null) {
                return;
            }
            int count = watchCount;
            for (int i = 0; i < count; i++) {
                if (watchNames[i].equals(name)) {
                    if (!watchValues[i].equals(jsonValue)) {
                        watchValues[i] = jsonValue;
                        watchPending[i] = true;
                    }
                    return;
                }
            }
            if (count == watchNames.length) {
                countDropped(name);
                return;
            }
            watchNames[count] = name;
            watchValues[count] = jsonValue;
            watchPending[count] = true;
            watchCount = count + 1;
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

    private int tileIndex(Frame.TileState change) {
        int index = change.y() * width + change.x();
        if (change.x() < 0 || change.x() >= width || index < 0 || index >= changedTiles.length) {
            throw new IllegalArgumentException("tile (" + change.x() + ", " + change.y() + ") is outside the plot");
        }
        return index;
    }

    /** Counts a distinct dropped name, up to the limit. The two stores at the end have no call between them. */
    private void countDropped(String name) {
        if (droppedCount >= Limits.MAX_DROPPED_WATCH_NAMES_COUNTED) {
            return;
        }
        int mask = droppedNames.length - 1;
        int slot = name.hashCode() & mask;
        while (droppedNames[slot] != null) {
            if (droppedNames[slot].equals(name)) {
                return;
            }
            slot = (slot + 1) & mask;
        }
        droppedNames[slot] = name;
        droppedCount++;
    }

    /** The watched values in the order their names first appeared: all of them, or only those changed since the last frame. */
    private Map<String, String> watches(boolean pendingOnly) {
        Map<String, String> watches = new LinkedHashMap<>();
        for (int i = 0; i < watchCount; i++) {
            if (!pendingOnly || watchPending[i]) {
                watches.put(watchNames[i], watchValues[i]);
            }
        }
        return watches;
    }

    private Recording recording(int frameCount) {
        List<String> frames = new ArrayList<>(storedCount + 1);
        frames.addAll(Arrays.asList(stored).subList(0, storedCount));
        List<Frame.TileState> tiles = new ArrayList<>();
        for (Frame.TileState tile : changedTiles) {
            if (tile != null) {
                tiles.add(tile);
            }
        }
        frames.add(Frame.json(Frame.Kind.END, tick, x, y, tiles, watches(false)));
        return new Recording(frames, frameCount, dropping, droppedCount);
    }
}
