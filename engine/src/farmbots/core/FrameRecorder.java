package farmbots.core;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.function.IntConsumer;

/**
 * Records a run's replay: the start keyframe, one frame per drone action and per shelf or ledger operation, plus
 * a final "end" frame (blueprint step 2; the start and the shelf and ledger frames since M1 step 6).
 *
 * <ul>
 *   <li>The start keyframe is the plot before the first action (Frame.startJson): its size, the drone's start,
 *       the tiles that are not empty at tick 0, the shelf and the ledger.</li>
 *   <li>Frames carry deltas: the tile the action changed and the watched values that changed since the
 *       previous frame. watch() records no frame; its changes ride on the next one. Every call that costs
 *       ticks records a frame once it has happened (a refused call records nothing), so the end frame's tick
 *       equals the run's ticks unless the run ended inside an action.</li>
 *   <li>At most {@link Limits#MAX_FRAMES} - 1 action frames are stored, and storing stops before their
 *       bytes would pass {@link Limits#MAX_ENVELOPE_BYTES}. Later actions are counted, not stored.</li>
 *   <li>The end frame is a keyframe: it repeats the final state of every tile changed during the run, every
 *       watched value and the shelf's final order. So the start, any prefix of the frames and the end frame
 *       replay to the right final state, which lets the envelope drop frames to fit its byte cap.</li>
 *   <li>watch() caps (blueprint D9): at most {@link Limits#MAX_WATCH_NAMES} names; a later new name is
 *       ignored and counted in watchNamesDropped (distinct names, up to
 *       {@link Limits#MAX_DROPPED_WATCH_NAMES_COUNTED}).</li>
 * </ul>
 *
 * <p>Tear safety (step 3 review outcome A2): player code reaches the recorder through drone, shelf and ledger
 * calls, so a StackOverflowError can strike at any call made in here. Every cap lives in a fixed-capacity array,
 * each check comes before its write, and each change is published by plain stores with no call between them.
 * The recorder keeps its own copy of the shelf's order, swapped with plain stores under its lock, so a snapshot
 * always matches the frames it holds. So a cap holds whichever statement an overflow interrupts; a torn call can
 * at worst lose its own frame or watch, and the engine records the overflow, so the run ends as runtime_error.
 *
 * <p>Thread-safe: the player's thread records, and the watchdog may take a {@link #snapshot()} at any
 * moment. After {@link #finish()} it ignores further calls.
 *
 * <p>A recorder that does not store frames (a hidden harness case, M1 step 4: nothing replays it) starts
 * as if its storage were full: it still tracks the drone, the changed tiles, the shelf and the watches, and
 * counts frames, but never builds an action frame's JSON.
 */
public final class FrameRecorder {
    /** A run's replay: the start keyframe and the frames, the end frame last. frameCount counts every frame produced, stored or not. */
    public record Recording(String start, List<String> frames, int frameCount, boolean truncated, int watchNamesDropped) {
        public Recording {
            Objects.requireNonNull(start, "start");
            frames = List.copyOf(frames);
        }
    }

    /** Slots for the dropped names: a power of two over twice their count, so a probe always finds an empty slot. */
    private static final int DROPPED_SLOTS = Integer.highestOneBit(2 * Limits.MAX_DROPPED_WATCH_NAMES_COUNTED) << 1;
    private static final int NO_TILE = -1;

    private final Object lock = new Object();
    private final int width;
    private final String start;
    /** The shelf's order as the frames replay it (null: the plot has no shelf); only swaps change it. */
    private final int[] shelf;
    /** The ledger's size (-1: the plot has no ledger), to check a probe's index. */
    private final int ledgerSize;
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
    /** Told the index of each action frame stored (see {@link #listen}); null in a run. */
    private IntConsumer frameListener;

    /** An empty plot of this size (no crops, no shelf, no ledger); the rest is the start state. */
    public FrameRecorder(int width, int height, int startX, int startY, int startTick) {
        this(width, height, startX, startY, startTick, true);
    }

    /** As above; storeFrames false keeps no action frames (frameCount still counts them). */
    public FrameRecorder(int width, int height, int startX, int startY, int startTick, boolean storeFrames) {
        this(Plot.of(width, height), startX, startY, startTick, storeFrames);
    }

    /**
     * The plot's replay: the end frame orders its tiles by the plot's rows, the start keyframe shows its tiles,
     * shelf and ledger, and the recorder follows the shelf's order from the plot's. The drone starts at (startX,
     * startY) at startTick. storeFrames false keeps no action frames (frameCount still counts them).
     */
    public FrameRecorder(Plot plot, int startX, int startY, int startTick, boolean storeFrames) {
        Objects.requireNonNull(plot, "plot");
        this.width = plot.width();
        this.changedTiles = new Frame.TileState[plot.width() * plot.height()];
        this.shelf = plot.hasShelf() ? plot.shelf() : null;
        this.ledgerSize = plot.hasLedger() ? plot.ledger().length : -1;
        this.start = Frame.startJson(plot, startX, startY);
        this.x = startX;
        this.y = startY;
        this.tick = startTick;
        this.dropping = !storeFrames;
    }

    /** Records one drone action. change is the tile it changed, or null. */
    public void action(Frame.Kind kind, int tick, int x, int y, Frame.TileState change) {
        action(kind, tick, x, y, change == null ? List.<Frame.TileState>of() : List.of(change));
    }

    /** Records one drone or machine action that changed these tiles (none, one or several: a Sprinkler Post pulse wets up to 9). */
    public void action(Frame.Kind kind, int tick, int x, int y, List<Frame.TileState> changes) {
        if (kind == Frame.Kind.END || kind == Frame.Kind.COMPARE || kind == Frame.Kind.SWAP || kind == Frame.Kind.PROBE) {
            throw new IllegalArgumentException("a drone action is a move, plant, harvest or scan, not " + kind);
        }
        synchronized (lock) {
            if (finished != null) {
                return;
            }
            // Every call that can fail comes before the first store (tear safety, see the class comment).
            Frame.TileState[] states = changes.toArray(new Frame.TileState[0]);
            int[] tiles = new int[states.length];
            for (int i = 0; i < tiles.length; i++) {
                tiles[i] = tileIndex(states[i]);
            }
            produced++;
            this.tick = tick;
            this.x = x;
            this.y = y;
            for (int i = 0; i < tiles.length; i++) {
                changedTiles[tiles[i]] = states[i];
            }
            if (dropping) {
                return;
            }
            store(Frame.json(kind, tick, x, y, changes, watches(true)));
        }
    }

    /**
     * Records a shelf operation that has happened: kind is COMPARE or SWAP of the items at i and j, tick the world's
     * tick after its cost. A swap also swaps the recorder's copy of the shelf. The drone stays where it is.
     */
    public void shelf(Frame.Kind kind, int tick, int i, int j) {
        if (kind != Frame.Kind.COMPARE && kind != Frame.Kind.SWAP) {
            throw new IllegalArgumentException("a shelf operation is a compare or a swap, not " + kind);
        }
        synchronized (lock) {
            if (finished != null) {
                return;
            }
            if (shelf == null || i < 0 || i >= shelf.length || j < 0 || j >= shelf.length) {
                throw new IllegalStateException("the recorder's shelf has no items " + i + " and " + j);
            }
            produced++;
            this.tick = tick;
            if (kind == Frame.Kind.SWAP) {
                int held = shelf[i];
                shelf[i] = shelf[j];
                shelf[j] = held;
            }
            if (dropping) {
                return;
            }
            store(Frame.shelfJson(kind, tick, x, y, i, j, watches(true)));
        }
    }

    /** Records a ledger probe of entry i that has happened, tick being the world's tick after its cost. */
    public void probe(int tick, int i) {
        synchronized (lock) {
            if (finished != null) {
                return;
            }
            if (i < 0 || i >= ledgerSize) {
                throw new IllegalStateException("the recorder's ledger has no entry " + i);
            }
            produced++;
            this.tick = tick;
            if (dropping) {
                return;
            }
            store(Frame.ledgerJson(tick, x, y, i, watches(true)));
        }
    }

    /**
     * Adds a frame another recorder made (a Tractor's, with its "who" already in): counted and stored like an action frame, in
     * the order the caller gives. The drone, the tick and the changed tiles are not touched: see {@link #noteTile} and {@link #setTick}.
     */
    public void appendMerged(String json) {
        synchronized (lock) {
            if (finished != null) {
                return;
            }
            produced++;
            if (!dropping) {
                store(json);
            }
        }
    }

    /** Notes the final state of a tile the end keyframe must repeat (a tile a Tractor changed). */
    public void noteTile(Frame.TileState tile) {
        synchronized (lock) {
            if (finished == null) {
                changedTiles[tileIndex(tile)] = tile;
            }
        }
    }

    /** The clock the end frame shows (after tractors, the slowest tractor's end). */
    public void setTick(int tick) {
        synchronized (lock) {
            if (finished == null) {
                this.tick = tick;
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

    /** Stores a built frame unless the caps are reached; then storing stops for good. Call holding the lock. */
    private void store(String json) {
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
        IntConsumer listener = frameListener;
        if (listener != null) {
            listener.accept(storedCount - 1);
        }
    }

    /**
     * Tells listener the index of each action frame stored from now on, on the thread that records it, while
     * that thread holds this recorder's lock, so the listener can read the action's source line from the
     * player's stack (the content tool's answer keys for Watch, Predict and Fill steps). A run never listens.
     */
    public int produced() {
        synchronized (lock) {
            return produced;
        }
    }

    public void listen(IntConsumer listener) {
        synchronized (lock) {
            frameListener = Objects.requireNonNull(listener, "listener");
        }
    }

    /** The last value of each watched name, in the order the names were first watched (dropped names are not kept). */
    public Map<String, String> watchValues() {
        synchronized (lock) {
            return Collections.unmodifiableMap(watches(false));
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
        frames.add(Frame.endJson(tick, x, y, tiles, watches(false), shelf));
        return new Recording(start, frames, frameCount, dropping, droppedCount);
    }
}
