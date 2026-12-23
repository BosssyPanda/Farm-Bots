package farmbots.core;

import farmbots.api.Crop;

/**
 * The farm part of a farm run's envelope, one JSON object (member "farm"):
 *
 * <pre>
 * {"field":{"tick","width","height","tiles":[{"crop":null|"WHEAT",...,"plantedAt","growth","number","moisture"}]},
 *  "harvests":[{"t","x","y","crop","bonus":null|"checkerboard"|"row"|"strip"|"unpaid"|"group","plus"}],
 *  "packs":[{"t","crops","packs"}],"deals":[{"t","what":"silo"|"board"|"stacker","count"}]}
 * </pre>
 *
 * field is the farm afterwards, in the shape of the save's farm group (an empty tile is
 * {crop: null, plantedAt: 0, growth: 0, moisture}): the browser keeps it when the run ended ok and drops it otherwise.
 * harvests holds one event per crop harvested, in order, t being the farm clock after the harvest; packs one per Packing
 * Press call that made packs. Coins are not counted here: the browser adds them up from the events.
 */
final class FarmResult {
    private FarmResult() {
    }

    static String json(FarmWorld world) {
        Living living = world.living();
        StringBuilder out = new StringBuilder(4096);
        out.append("{\"field\":{\"tick\":").append(world.currentTick()).append(",\"width\":").append(world.columns()).append(",\"height\":")
                .append(world.rows()).append(",\"tiles\":[");
        for (int y = 0; y < world.rows(); y++) {
            for (int x = 0; x < world.columns(); x++) {
                int i = y * world.columns() + x;
                Crop crop = world.cropAt(x, y);
                out.append(i == 0 ? "" : ",").append("{\"crop\":");
                if (crop == Crop.NONE) {
                    out.append("null,\"plantedAt\":0,\"growth\":0,\"number\":0");
                } else {
                    out.append('"').append(crop.name()).append("\",\"plantedAt\":").append(world.plantedAt(x, y)).append(",\"growth\":")
                            .append(living.growth(i)).append(",\"number\":").append(living.number(i));
                }
                out.append(",\"moisture\":").append(world.moistureAt(x, y)).append('}');
            }
        }
        out.append("]},\"harvests\":[");
        boolean first = true;
        for (Living.Harvest harvest : living.harvests()) {
            out.append(first ? "" : ",").append("{\"t\":").append(harvest.tick()).append(",\"x\":").append(harvest.x()).append(",\"y\":")
                    .append(harvest.y()).append(",\"crop\":\"").append(harvest.crop().name()).append("\",\"bonus\":");
            out.append(harvest.bonus() == null ? "null" : "\"" + harvest.bonus() + "\"").append(",\"plus\":").append(harvest.plus()).append('}');
            first = false;
        }
        out.append("],\"packs\":[");
        first = true;
        for (Living.Packed pack : living.packedEvents()) {
            out.append(first ? "" : ",").append("{\"t\":").append(pack.tick()).append(",\"crops\":").append(pack.crops()).append(",\"packs\":")
                    .append(pack.packs()).append('}');
            first = false;
        }
        out.append("],\"deals\":[");
        first = true;
        int kept = living.siloKept();
        if (kept > 0) {
            out.append("{\"t\":").append(world.currentTick()).append(",\"what\":\"silo\",\"count\":").append(kept).append('}');
            first = false;
        }
        if (living.cratesInTurn() > 0) {
            out.append(first ? "" : ",").append("{\"t\":").append(world.currentTick()).append(",\"what\":\"stacker\",\"count\":")
                    .append(living.cratesInTurn()).append('}');
            first = false;
        }
        for (Living.Deal deal : living.deals()) {
            out.append(first ? "" : ",").append("{\"t\":").append(deal.tick()).append(",\"what\":\"").append(deal.what()).append("\",\"count\":")
                    .append(deal.count()).append('}');
            first = false;
        }
        return out.append("]}").toString();
    }
}
