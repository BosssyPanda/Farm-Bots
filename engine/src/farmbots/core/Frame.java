package farmbots.core;

import farmbots.api.Crop;
import java.util.Collection;
import java.util.List;
import java.util.Map;

/**
 * The replay's JSON pieces in envelope v2 (M1 step 6 adds the start keyframe and the shelf and ledger frames).
 *
 * <ul>
 *   <li>A drone frame: {@code {"t","a","x","y","d","w"}}, a move, plant, harvest or scan.</li>
 *   <li>A shelf frame: {@code {"t","a","x","y","i","j","d","w"}}, a compare or swap of the items at i and j.</li>
 *   <li>A ledger frame: {@code {"t","a","x","y","i","d","w"}}, a probe of entry i.</li>
 *   <li>The end frame: {@code {"t","a":"end","x","y","d","w","shelf"}}.</li>
 *   <li>The start keyframe of a run part: {@code {"width","height","x","y","d","shelf","ledger"}}.</li>
 * </ul>
 *
 * {@code t} is the world tick after the action, {@code a} the action, {@code x}/{@code y} the drone's position
 * after it (a shelf or ledger frame leaves the drone where it is). {@code d} maps "x,y" to the new state of each
 * tile that changed and {@code w} maps each watched name to its new value; both are deltas against the previous
 * frame (a shelf or ledger frame changes no tile, so its d is empty), except in the end frame, a keyframe (see
 * FrameRecorder). The end frame's {@code shelf} is the shelf's final order, or null when the plot has none; the
 * ledger never changes, so only the start carries it.
 */
public final class Frame {
    /** The action a frame records. */
    public enum Kind {
        MOVE("move"),
        PLANT("plant"),
        HARVEST("harvest"),
        SCAN("scan"),
        /** Shelf.compare(i, j). */
        COMPARE("compare"),
        /** Shelf.swap(i, j). */
        SWAP("swap"),
        /** Ledger.probe(i). */
        PROBE("probe"),
        /** Drone.water() or a Sprinkler Post pulse (farm mode): the tiles it wetted are the frame's d. */
        WATER("water"),
        /** Drone.rest(): 1 tick passes, nothing changes. */
        REST("rest"),
        /** Two melons swap places on the Sorting Shelf (farm mode): both tiles are the frame's d. */
        SHUFFLE("shuffle"),
        /** Seed Hopper load (farm mode): the drone stays, nothing changes on the field. */
        LOAD("load"),
        /** Packing Press pack (farm mode): the drone stays, nothing changes on the field. */
        PACK("pack"),
        END("end");

        private final String wire;

        Kind(String wire) {
            this.wire = wire;
        }

        public String wire() {
            return wire;
        }
    }

    /** The state of one tile after it changed: a frame's "d" entry. */
    public record TileState(int x, int y, Crop crop, int plantedAt, int moisture) {
    }

    private Frame() {
    }

    /** A drone frame's JSON text. watches maps names to JSON literals that are already encoded. */
    static String json(Kind kind, int tick, int x, int y, Collection<TileState> tiles, Map<String, String> watches) {
        StringBuilder out = head(kind, tick, x, y);
        return tail(out, tiles, watches).append('}').toString();
    }

    /** A shelf frame's JSON text: compare or swap of the items at i and j; its d is empty. */
    static String shelfJson(Kind kind, int tick, int x, int y, int i, int j, Map<String, String> watches) {
        StringBuilder out = head(kind, tick, x, y).append(",\"i\":").append(i).append(",\"j\":").append(j);
        return tail(out, List.of(), watches).append('}').toString();
    }

    /** A ledger frame's JSON text: probe of entry i; its d is empty. */
    static String ledgerJson(int tick, int x, int y, int i, Map<String, String> watches) {
        StringBuilder out = head(Kind.PROBE, tick, x, y).append(",\"i\":").append(i);
        return tail(out, List.of(), watches).append('}').toString();
    }

    /** The end frame's JSON text: a keyframe of the changed tiles and every watch, then the shelf's final order (or null). */
    static String endJson(int tick, int x, int y, Collection<TileState> tiles, Map<String, String> watches, int[] shelf) {
        StringBuilder out = tail(head(Kind.END, tick, x, y), tiles, watches).append(",\"shelf\":");
        return ints(out, shelf).append('}').toString();
    }

    /**
     * The start keyframe of a run part: the plot's size, the drone's start, every tile that is not empty at tick 0
     * (any state but crop NONE, plantedAt -1 and moisture 0; plantedAt may be negative: planted before the run)
     * in row order, the shelf's items and the ledger's entries (null when the plot has none).
     */
    static String startJson(Plot plot, int x, int y) {
        StringBuilder out = new StringBuilder(96);
        out.append("{\"width\":").append(plot.width()).append(",\"height\":").append(plot.height()).append(",\"x\":").append(x).append(",\"y\":").append(y)
                .append(",\"d\":{");
        boolean first = true;
        for (int row = 0; row < plot.height(); row++) {
            for (int column = 0; column < plot.width(); column++) {
                Crop crop = plot.cropAt(column, row);
                int plantedAt = plot.plantedAt(column, row);
                int moisture = plot.moistureAt(column, row);
                if (crop != Crop.NONE || plantedAt != Plot.NOT_PLANTED || moisture != 0) {
                    out.append(first ? "" : ",");
                    tile(out, new TileState(column, row, crop, plantedAt, moisture));
                    first = false;
                }
            }
        }
        out.append("},\"shelf\":");
        ints(out, plot.hasShelf() ? plot.shelf() : null).append(",\"ledger\":");
        return ints(out, plot.hasLedger() ? plot.ledger() : null).append('}').toString();
    }

    private static StringBuilder head(Kind kind, int tick, int x, int y) {
        StringBuilder out = new StringBuilder(64);
        return out.append("{\"t\":").append(tick).append(",\"a\":\"").append(kind.wire()).append("\",\"x\":").append(x).append(",\"y\":").append(y);
    }

    /** Appends ,"d":{...},"w":{...} (without the closing brace). */
    private static StringBuilder tail(StringBuilder out, Collection<TileState> tiles, Map<String, String> watches) {
        out.append(",\"d\":{");
        boolean first = true;
        for (TileState tile : tiles) {
            out.append(first ? "" : ",");
            tile(out, tile);
            first = false;
        }
        out.append("},\"w\":{");
        first = true;
        for (Map.Entry<String, String> watch : watches.entrySet()) {
            out.append(first ? "" : ",");
            JsonOut.string(out, watch.getKey()).append(':').append(watch.getValue());
            first = false;
        }
        return out.append('}');
    }

    private static void tile(StringBuilder out, TileState tile) {
        out.append('"').append(tile.x()).append(',').append(tile.y()).append("\":{\"crop\":\"").append(tile.crop().name()).append("\",\"plantedAt\":")
                .append(tile.plantedAt()).append(",\"moisture\":").append(tile.moisture()).append('}');
    }

    /** Appends the values as a JSON array, or null. */
    private static StringBuilder ints(StringBuilder out, int[] values) {
        if (values == null) {
            return out.append("null");
        }
        out.append('[');
        for (int k = 0; k < values.length; k++) {
            out.append(k == 0 ? "" : ",").append(values[k]);
        }
        return out.append(']');
    }
}
