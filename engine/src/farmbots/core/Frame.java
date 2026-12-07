package farmbots.core;

import farmbots.api.Crop;
import java.util.Collection;
import java.util.Map;

/**
 * One replay frame of envelope v2: {@code {"t","a","x","y","d","w"}}. {@code t} is the world tick after
 * the action, {@code a} the action, {@code x}/{@code y} the drone's position after it. {@code d} maps
 * "x,y" to the new state of each tile that changed and {@code w} maps each watched name to its new
 * value; both are deltas against the previous frame, except in the final "end" frame (see FrameRecorder).
 */
public final class Frame {
    /** The action a frame records. */
    public enum Kind {
        MOVE("move"),
        PLANT("plant"),
        HARVEST("harvest"),
        SCAN("scan"),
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

    /** The frame's JSON text. watches maps names to JSON literals that are already encoded. */
    static String json(Kind kind, int tick, int x, int y, Collection<TileState> tiles, Map<String, String> watches) {
        StringBuilder out = new StringBuilder(64);
        out.append("{\"t\":").append(tick)
                .append(",\"a\":\"").append(kind.wire())
                .append("\",\"x\":").append(x)
                .append(",\"y\":").append(y)
                .append(",\"d\":{");
        boolean first = true;
        for (TileState tile : tiles) {
            out.append(first ? "" : ",").append('"').append(tile.x()).append(',').append(tile.y()).append("\":{\"crop\":\"")
                    .append(tile.crop().name()).append("\",\"plantedAt\":").append(tile.plantedAt())
                    .append(",\"moisture\":").append(tile.moisture()).append('}');
            first = false;
        }
        out.append("},\"w\":{");
        first = true;
        for (Map.Entry<String, String> watch : watches.entrySet()) {
            out.append(first ? "" : ",");
            JsonOut.string(out, watch.getKey()).append(':').append(watch.getValue());
            first = false;
        }
        return out.append("}}").toString();
    }
}
